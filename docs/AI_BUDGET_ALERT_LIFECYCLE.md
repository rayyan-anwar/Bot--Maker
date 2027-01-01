# AI Budget Alert Lifecycle

The alert lifecycle reducer in this module defines deterministic transitions for budget-scope alert snapshots. It is a pure helper, not the entire alert delivery system.

## State transitions

- Same state: no event (deduplication at the reducer level).
- Normal to warning/critical/exhausted: escalation.
- Threshold increase: escalation.
- Threshold decrease: downgrade.
- Any known alert to normal: recovery.
- Evaluation unavailable: explicit `evaluation_unavailable`; it must not be treated as normal.
- Unknown to a known threshold: `threshold_reached`.

## Implemented persistence and delivery

- PostgreSQL migrations 012–014 persist alert snapshots, threshold transitions and an outbox with lease-based delivery claims.
- The budget alert worker evaluates configured scope thresholds, records transitions and processes outbox events with retry behavior.
- The optional Resend email adapter sends plain-text notifications when explicitly configured. Delivery remains disabled without provider configuration.
- Admin outbox status reports whether delivery is configured and exposes bounded operational state.
- Budget alerts notify operators; they do not replace the separate transactional AI budget reservation/settlement controls.

## Remaining delivery limitations

- SMS, push and generic webhook delivery adapters are not implemented.
- Email provider credentials, sender verification, real delivery/retry behavior and operational alert routing require target-environment configuration and staging evidence.
- Delivery is at-least-once. A worker may crash after provider acceptance but before recording completion; use the stable outbox/event identifier as provider idempotency key where supported.
- Alert and audit records must not include provider secrets, prompts or generated content.
