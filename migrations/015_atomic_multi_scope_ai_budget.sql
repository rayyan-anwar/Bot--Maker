-- Atomic reservations across global, user and model budget scopes.
-- Each scope independently holds and accounts for the same request cost.
CREATE TABLE IF NOT EXISTS ai_budget_reservation_allocations (
  reservation_id UUID NOT NULL REFERENCES ai_budget_reservations(id) ON DELETE RESTRICT,
  scope_id UUID NOT NULL REFERENCES ai_budget_scopes(id) ON DELETE RESTRICT,
  reserved_amount NUMERIC(20,8) NOT NULL CHECK (reserved_amount >= 0),
  PRIMARY KEY (reservation_id, scope_id)
);
CREATE INDEX IF NOT EXISTS ai_budget_allocations_scope_idx
  ON ai_budget_reservation_allocations(scope_id, reservation_id);

CREATE OR REPLACE FUNCTION botforge_reserve_ai_budget_scopes(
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
  v_scope_ids UUID[];
  v_scope ai_budget_scopes%ROWTYPE;
  v_existing ai_budget_reservations%ROWTYPE;
  v_existing_ids UUID[];
  v_id UUID;
  v_currency CHAR(3);
  v_count INTEGER := 0;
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
  IF p_scope_ids IS NULL OR cardinality(p_scope_ids)=0
     OR array_position(p_scope_ids,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'at least one valid budget scope is required';
  END IF;
  SELECT array_agg(scope_id ORDER BY scope_id) INTO v_scope_ids
    FROM (SELECT DISTINCT unnest(p_scope_ids) AS scope_id) requested;
  IF cardinality(v_scope_ids)<>cardinality(p_scope_ids) THEN
    RAISE EXCEPTION 'duplicate budget scope ids are not allowed';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(p_request_key,0));
  SELECT * INTO v_existing FROM ai_budget_reservations WHERE request_key=p_request_key;
  IF FOUND THEN
    SELECT array_agg(scope_id ORDER BY scope_id) INTO v_existing_ids
      FROM ai_budget_reservation_allocations WHERE reservation_id=v_existing.id;
    IF v_existing_ids IS NULL AND v_existing.scope_id IS NOT NULL THEN
      v_existing_ids := ARRAY[v_existing.scope_id];
    END IF;
    IF v_existing_ids IS DISTINCT FROM v_scope_ids
       OR v_existing.reserved_amount IS DISTINCT FROM p_amount
       OR v_existing.model_id IS DISTINCT FROM p_model_id
       OR v_existing.pricing_version IS DISTINCT FROM p_pricing_version
       OR v_existing.input_token_cap IS DISTINCT FROM p_input_token_cap
       OR v_existing.output_token_cap IS DISTINCT FROM p_output_token_cap
       OR v_existing.expires_at IS DISTINCT FROM p_expires_at THEN
      RAISE EXCEPTION 'idempotency key reused with different reservation parameters';
    END IF;
    RETURN v_existing.id;
  END IF;

  SELECT emergency_stop INTO v_emergency_stop FROM ai_budget_controls WHERE id=1 FOR SHARE;
  IF COALESCE(v_emergency_stop,FALSE) THEN RAISE EXCEPTION 'AI emergency stop is enabled'; END IF;

  -- Every caller locks scope rows in UUID order, preventing cross-scope deadlocks.
  FOR v_scope IN
    SELECT * FROM ai_budget_scopes WHERE id=ANY(v_scope_ids) ORDER BY id FOR UPDATE
  LOOP
    v_count := v_count+1;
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
  END LOOP;
  IF v_count<>cardinality(v_scope_ids) THEN RAISE EXCEPTION 'one or more budget scopes do not exist'; END IF;

  INSERT INTO ai_budget_reservations(
    request_key,scope_id,model_id,pricing_version,input_token_cap,output_token_cap,
    reserved_amount,state,expires_at
  ) VALUES (
    p_request_key,v_scope_ids[1],p_model_id,p_pricing_version,p_input_token_cap,
    p_output_token_cap,p_amount,'reserved',p_expires_at
  ) RETURNING id INTO v_id;

  FOR v_scope IN SELECT * FROM ai_budget_scopes WHERE id=ANY(v_scope_ids) ORDER BY id
  LOOP
    INSERT INTO ai_budget_reservation_allocations(reservation_id,scope_id,reserved_amount)
      VALUES(v_id,v_scope.id,p_amount);
    UPDATE ai_budget_scopes SET reserved_amount=reserved_amount+p_amount,updated_at=NOW()
      WHERE id=v_scope.id;
    INSERT INTO ai_budget_ledger_entries(
      reservation_id,scope_id,event_type,amount_delta,currency,request_key
    ) VALUES(v_id,v_scope.id,'reserve',p_amount,v_scope.currency,p_request_key);
  END LOOP;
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
  v_scope_ids UUID[];
BEGIN
  IF p_actual_amount IS NULL OR p_actual_amount<0 THEN RAISE EXCEPTION 'actual amount must be non-negative'; END IF;
  SELECT array_agg(scope_id ORDER BY scope_id) INTO v_scope_ids
    FROM ai_budget_reservation_allocations WHERE reservation_id=p_reservation_id;
  IF v_scope_ids IS NULL THEN
    SELECT s.* INTO v_scope FROM ai_budget_scopes s
      JOIN ai_budget_reservations r ON r.scope_id=s.id WHERE r.id=p_reservation_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'reservation not found'; END IF;
    PERFORM 1 FROM ai_budget_scopes WHERE id=v_scope.id FOR UPDATE;
  ELSE
    PERFORM 1 FROM ai_budget_scopes WHERE id=ANY(v_scope_ids) ORDER BY id FOR UPDATE;
  END IF;
  SELECT * INTO v_res FROM ai_budget_reservations WHERE id=p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'reservation not found'; END IF;
  IF v_res.state='settled' THEN
    IF v_res.actual_amount=p_actual_amount
       AND (p_provider_request_id IS NULL OR v_res.provider_request_id=p_provider_request_id) THEN RETURN 'settled'; END IF;
    RAISE EXCEPTION 'reservation already settled with conflicting amount or provider request id';
  END IF;
  IF v_res.state<>'reserved' THEN RAISE EXCEPTION 'only reserved items can be settled'; END IF;
  IF p_actual_amount>v_res.reserved_amount THEN RAISE EXCEPTION 'actual amount exceeds reservation; reconciliation required'; END IF;

  UPDATE ai_budget_reservations SET state='settled',actual_amount=p_actual_amount,
    provider_request_id=COALESCE(p_provider_request_id,provider_request_id),settled_at=NOW()
    WHERE id=p_reservation_id;

  IF v_scope_ids IS NULL THEN
    UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_res.reserved_amount,
      spent_amount=spent_amount+p_actual_amount,updated_at=NOW() WHERE id=v_res.scope_id
      RETURNING * INTO v_scope;
    INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
      VALUES(v_res.id,v_res.scope_id,'settle',p_actual_amount,v_scope.currency,v_res.request_key);
  ELSE
    FOR v_alloc IN SELECT a.scope_id,a.reserved_amount,s.currency
      FROM ai_budget_reservation_allocations a JOIN ai_budget_scopes s ON s.id=a.scope_id
      WHERE a.reservation_id=p_reservation_id ORDER BY a.scope_id
    LOOP
      UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_alloc.reserved_amount,
        spent_amount=spent_amount+p_actual_amount,updated_at=NOW() WHERE id=v_alloc.scope_id;
      INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
        VALUES(v_res.id,v_alloc.scope_id,'settle',p_actual_amount,v_alloc.currency,v_res.request_key);
    END LOOP;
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
  v_scope_ids UUID[];
  v_event TEXT;
BEGIN
  SELECT array_agg(scope_id ORDER BY scope_id) INTO v_scope_ids
    FROM ai_budget_reservation_allocations WHERE reservation_id=p_reservation_id;
  IF v_scope_ids IS NULL THEN
    SELECT s.* INTO v_scope FROM ai_budget_scopes s
      JOIN ai_budget_reservations r ON r.scope_id=s.id WHERE r.id=p_reservation_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'reservation not found'; END IF;
    PERFORM 1 FROM ai_budget_scopes WHERE id=v_scope.id FOR UPDATE;
  ELSE
    PERFORM 1 FROM ai_budget_scopes WHERE id=ANY(v_scope_ids) ORDER BY id FOR UPDATE;
  END IF;
  SELECT * INTO v_res FROM ai_budget_reservations WHERE id=p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'reservation not found'; END IF;
  IF v_res.state IN ('released','expired') THEN
    IF (v_res.state='expired')=p_expired THEN RETURN v_res.state; END IF;
    RAISE EXCEPTION 'reservation already closed with a different terminal state';
  END IF;
  IF v_res.state<>'reserved' THEN RAISE EXCEPTION 'only reserved items can be released'; END IF;
  IF p_expired AND (v_res.expires_at IS NULL OR v_res.expires_at>NOW()) THEN
    RAISE EXCEPTION 'reservation is not expired';
  END IF;
  v_event:=CASE WHEN p_expired THEN 'expire' ELSE 'release' END;
  UPDATE ai_budget_reservations SET state=CASE WHEN p_expired THEN 'expired' ELSE 'released' END,
    released_at=NOW() WHERE id=p_reservation_id;

  IF v_scope_ids IS NULL THEN
    UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_res.reserved_amount,updated_at=NOW()
      WHERE id=v_res.scope_id RETURNING * INTO v_scope;
    INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
      VALUES(v_res.id,v_res.scope_id,v_event,-v_res.reserved_amount,v_scope.currency,v_res.request_key);
  ELSE
    FOR v_alloc IN SELECT a.scope_id,a.reserved_amount,s.currency
      FROM ai_budget_reservation_allocations a JOIN ai_budget_scopes s ON s.id=a.scope_id
      WHERE a.reservation_id=p_reservation_id ORDER BY a.scope_id
    LOOP
      UPDATE ai_budget_scopes SET reserved_amount=reserved_amount-v_alloc.reserved_amount,updated_at=NOW()
        WHERE id=v_alloc.scope_id;
      INSERT INTO ai_budget_ledger_entries(reservation_id,scope_id,event_type,amount_delta,currency,request_key)
        VALUES(v_res.id,v_alloc.scope_id,v_event,-v_alloc.reserved_amount,v_alloc.currency,v_res.request_key);
    END LOOP;
  END IF;
  RETURN CASE WHEN p_expired THEN 'expired' ELSE 'released' END;
END;
$$;
