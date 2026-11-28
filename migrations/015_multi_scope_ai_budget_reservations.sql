-- Atomic reservations across global, user and model budget scopes.
-- Existing single-scope reservations remain supported without data backfill.
CREATE TABLE IF NOT EXISTS ai_budget_reservation_allocations (
  reservation_id UUID NOT NULL REFERENCES ai_budget_reservations(id) ON DELETE RESTRICT,
  scope_id UUID NOT NULL REFERENCES ai_budget_scopes(id) ON DELETE RESTRICT,
  reserved_amount NUMERIC(20,8) NOT NULL CHECK (reserved_amount >= 0),
  currency CHAR(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  PRIMARY KEY (reservation_id, scope_id)
);
CREATE INDEX IF NOT EXISTS ai_budget_allocations_scope_idx
  ON ai_budget_reservation_allocations(scope_id, reservation_id);

CREATE OR REPLACE FUNCTION botforge_reserve_ai_budget_multi(
  p_request_key TEXT,
  p_scope_ids UUID[],
  p_model_id TEXT,
  p_pricing_version TEXT,
  p_input_token_cap BIGINT,
  p_output_token_cap BIGINT,
  p_amount NUMERIC(20,8),
  p_expires_at TIMESTAMPTZ DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
AS $$
DECLARE
  v_scope ai_budget_scopes%ROWTYPE;
  v_existing ai_budget_reservations%ROWTYPE;
  v_id UUID;
  v_primary UUID;
  v_currency CHAR(3);
  v_count INTEGER;
  v_emergency_stop BOOLEAN;
BEGIN
  IF p_request_key IS NULL OR length(trim(p_request_key))=0
     OR p_model_id IS NULL OR length(trim(p_model_id))=0
     OR p_pricing_version IS NULL OR length(trim(p_pricing_version))=0 THEN
    RAISE EXCEPTION 'request key, model and pricing version are required';
  END IF;
  IF p_amount IS NULL OR p_amount<0 OR p_input_token_cap IS NULL OR p_input_token_cap<0
     OR p_output_token_cap IS NULL OR p_output_token_cap<0 THEN
    RAISE EXCEPTION 'reservation amount and token caps must be non-negative';
  END IF;
  IF p_scope_ids IS NULL OR cardinality(p_scope_ids)<1
     OR array_position(p_scope_ids,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'at least one valid budget scope is required';
  END IF;
  SELECT count(DISTINCT id) INTO v_count FROM unnest(p_scope_ids) AS requested(id);
  IF v_count<>cardinality(p_scope_ids) THEN
    RAISE EXCEPTION 'budget scope ids must be unique';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_key,0));
  SELECT * INTO v_existing FROM ai_budget_reservations WHERE request_key=p_request_key;
  IF FOUND THEN
    IF v_existing.model_id IS DISTINCT FROM p_model_id
       OR v_existing.pricing_version IS DISTINCT FROM p_pricing_version
       OR v_existing.input_token_cap IS DISTINCT FROM p_input_token_cap
       OR v_existing.output_token_cap IS DISTINCT FROM p_output_token_cap
       OR v_existing.reserved_amount IS DISTINCT FROM p_amount
       OR v_existing.expires_at IS DISTINCT FROM p_expires_at
       OR NOT EXISTS (
         SELECT 1 FROM ai_budget_reservation_allocations a
         WHERE a.reservation_id=v_existing.id
         HAVING array_agg(a.scope_id ORDER BY a.scope_id)=
           (SELECT array_agg(id ORDER BY id) FROM unnest(p_scope_ids) AS requested(id))
       ) THEN
      RAISE EXCEPTION 'idempotency key reused with different reservation parameters';
    END IF;
    RETURN v_existing.id;
  END IF;

  SELECT emergency_stop INTO v_emergency_stop
    FROM ai_budget_controls WHERE id=1 FOR SHARE;
  IF COALESCE(v_emergency_stop,FALSE) THEN
    RAISE EXCEPTION 'AI emergency stop is enabled';
  END IF;

  -- Every transaction acquires scope locks in UUID order to avoid deadlocks.
  FOR v_scope IN
    SELECT s.* FROM ai_budget_scopes s
    WHERE s.id=ANY(p_scope_ids)
    ORDER BY s.id
    FOR UPDATE
  LOOP
    IF NOW()<v_scope.window_start OR NOW()>=v_scope.window_end THEN
      RAISE EXCEPTION 'budget scope window is not active';
    END IF;
    IF v_currency IS NULL THEN v_currency:=v_scope.currency;
    ELSIF v_currency<>v_scope.currency THEN
      RAISE EXCEPTION 'all budget scopes must use the same currency';
    END IF;
    IF v_scope.reserved_amount+v_scope.spent_amount+p_amount>v_scope.limit_amount THEN
      RAISE EXCEPTION 'AI budget limit exceeded for scope %',v_scope.id;
    END IF;
    IF v_primary IS NULL THEN v_primary:=v_scope.id; END IF;
  END LOOP;
  IF (SELECT count(*) FROM ai_budget_scopes WHERE id=ANY(p_scope_ids))<>cardinality(p_scope_ids) THEN
    RAISE EXCEPTION 'one or more budget scopes were not found';
  END IF;

  INSERT INTO ai_budget_reservations(
    request_key,scope_id,model_id,pricing_version,input_token_cap,output_token_cap,
    reserved_amount,state,expires_at
  ) VALUES(
    p_request_key,v_primary,p_model_id,p_pricing_version,p_input_token_cap,
    p_output_token_cap,p_amount,'reserved',p_expires_at
  ) RETURNING id INTO v_id;

  INSERT INTO ai_budget_reservation_allocations(reservation_id,scope_id,reserved_amount,currency)
    SELECT v_id,s.id,p_amount,s.currency FROM ai_budget_scopes s WHERE s.id=ANY(p_scope_ids);
  UPDATE ai_budget_scopes s
    SET reserved_amount=s.reserved_amount+p_amount,updated_at=NOW()
    WHERE s.id=ANY(p_scope_ids);
  INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
    SELECT v_id,s.id,'reserve',p_amount,s.currency,p_request_key
    FROM ai_budget_scopes s WHERE s.id=ANY(p_scope_ids);
  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION botforge_settle_ai_budget(
  p_reservation_id UUID,
  p_actual_amount NUMERIC(20,8),
  p_provider_request_id TEXT DEFAULT NULL
) RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_res ai_budget_reservations%ROWTYPE;
  v_scope ai_budget_scopes%ROWTYPE;
  v_alloc RECORD;
  v_has_allocations BOOLEAN;
BEGIN
  IF p_actual_amount IS NULL OR p_actual_amount<0 THEN
    RAISE EXCEPTION 'actual amount must be non-negative';
  END IF;
  SELECT * INTO v_res FROM ai_budget_reservations WHERE id=p_reservation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'reservation not found'; END IF;
  SELECT EXISTS(SELECT 1 FROM ai_budget_reservation_allocations WHERE reservation_id=p_reservation_id)
    INTO v_has_allocations;
  IF v_has_allocations THEN
    FOR v_scope IN
      SELECT s.* FROM ai_budget_scopes s
      JOIN ai_budget_reservation_allocations a ON a.scope_id=s.id
      WHERE a.reservation_id=p_reservation_id ORDER BY s.id FOR UPDATE OF s
    LOOP NULL; END LOOP;
  ELSE
    PERFORM 1 FROM ai_budget_scopes WHERE id=v_res.scope_id FOR UPDATE;
  END IF;
  SELECT * INTO v_res FROM ai_budget_reservations WHERE id=p_reservation_id FOR UPDATE;
  IF v_res.state='settled' THEN
    IF v_res.actual_amount=p_actual_amount
       AND (p_provider_request_id IS NULL OR v_res.provider_request_id=p_provider_request_id) THEN
      RETURN 'settled';
    END IF;
    RAISE EXCEPTION 'reservation already settled with conflicting amount or provider request id';
  END IF;
  IF v_res.state<>'reserved' THEN RAISE EXCEPTION 'only reserved items can be settled'; END IF;
  IF p_actual_amount>v_res.reserved_amount THEN
    RAISE EXCEPTION 'actual amount exceeds reservation; reconciliation required';
  END IF;

  UPDATE ai_budget_reservations
    SET state='settled',actual_amount=p_actual_amount,
        provider_request_id=COALESCE(p_provider_request_id,provider_request_id),settled_at=NOW()
    WHERE id=p_reservation_id;

  IF v_has_allocations THEN
    FOR v_alloc IN
      SELECT a.scope_id,a.reserved_amount,a.currency FROM ai_budget_reservation_allocations a
      WHERE a.reservation_id=p_reservation_id ORDER BY a.scope_id
    LOOP
      UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_alloc.reserved_amount,
        spent_amount=spent_amount+p_actual_amount,updated_at=NOW() WHERE id=v_alloc.scope_id;
      INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
      VALUES(v_res.id,v_alloc.scope_id,'settle',p_actual_amount,v_alloc.currency,v_res.request_key);
    END LOOP;
  ELSE
    SELECT * INTO v_scope FROM ai_budget_scopes WHERE id=v_res.scope_id;
    UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_res.reserved_amount,
      spent_amount=spent_amount+p_actual_amount,updated_at=NOW() WHERE id=v_res.scope_id;
    INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
    VALUES(v_res.id,v_res.scope_id,'settle',p_actual_amount,v_scope.currency,v_res.request_key);
  END IF;
  RETURN 'settled';
END;
$$;

CREATE OR REPLACE FUNCTION botforge_release_ai_budget(
  p_reservation_id UUID,
  p_expired BOOLEAN DEFAULT FALSE
) RETURNS TEXT
LANGUAGE plpgsql
AS $$
DECLARE
  v_res ai_budget_reservations%ROWTYPE;
  v_scope ai_budget_scopes%ROWTYPE;
  v_alloc RECORD;
  v_has_allocations BOOLEAN;
  v_event TEXT;
BEGIN
  SELECT * INTO v_res FROM ai_budget_reservations WHERE id=p_reservation_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'reservation not found'; END IF;
  SELECT EXISTS(SELECT 1 FROM ai_budget_reservation_allocations WHERE reservation_id=p_reservation_id)
    INTO v_has_allocations;
  IF v_has_allocations THEN
    FOR v_scope IN
      SELECT s.* FROM ai_budget_scopes s
      JOIN ai_budget_reservation_allocations a ON a.scope_id=s.id
      WHERE a.reservation_id=p_reservation_id ORDER BY s.id FOR UPDATE OF s
    LOOP NULL; END LOOP;
  ELSE
    PERFORM 1 FROM ai_budget_scopes WHERE id=v_res.scope_id FOR UPDATE;
  END IF;
  SELECT * INTO v_res FROM ai_budget_reservations WHERE id=p_reservation_id FOR UPDATE;
  IF v_res.state IN ('released','expired') THEN
    IF (v_res.state='expired')=p_expired THEN RETURN v_res.state; END IF;
    RAISE EXCEPTION 'reservation already closed with a different terminal state';
  END IF;
  IF v_res.state<>'reserved' THEN RAISE EXCEPTION 'only reserved items can be released'; END IF;
  IF p_expired AND (v_res.expires_at IS NULL OR v_res.expires_at>NOW()) THEN
    RAISE EXCEPTION 'reservation is not expired';
  END IF;
  v_event:=CASE WHEN p_expired THEN 'expire' ELSE 'release' END;
  UPDATE ai_budget_reservations
    SET state=CASE WHEN p_expired THEN 'expired' ELSE 'released' END,released_at=NOW()
    WHERE id=p_reservation_id;
  IF v_has_allocations THEN
    FOR v_alloc IN
      SELECT a.scope_id,a.reserved_amount,a.currency FROM ai_budget_reservation_allocations a
      WHERE a.reservation_id=p_reservation_id ORDER BY a.scope_id
    LOOP
      UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_alloc.reserved_amount,updated_at=NOW()
        WHERE id=v_alloc.scope_id;
      INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
      VALUES(v_res.id,v_alloc.scope_id,v_event,-v_alloc.reserved_amount,v_alloc.currency,v_res.request_key);
    END LOOP;
  ELSE
    SELECT * INTO v_scope FROM ai_budget_scopes WHERE id=v_res.scope_id;
    UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_res.reserved_amount,updated_at=NOW()
      WHERE id=v_res.scope_id;
    INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
    VALUES(v_res.id,v_res.scope_id,v_event,-v_res.reserved_amount,v_scope.currency,v_res.request_key);
  END IF;
  RETURN CASE WHEN p_expired THEN 'expired' ELSE 'released' END;
END;
$$;
