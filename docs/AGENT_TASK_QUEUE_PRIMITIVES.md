# Agent Lab task queue primitives (legacy prototype)

The `AgentTaskQueue` module is a dependency-free, bounded in-memory queue prototype retained for isolated primitive tests. It is not the runtime queue used by Agent Lab.

Implemented behaviors:
- queue capacity and JSON payload/result size bounds
- owner-scoped idempotency keys
- FIFO claim for ready tasks
- worker lease and heartbeat
- lease-owner-gated completion/failure
- bounded retries with delay
- expired lease recovery
- owner-scoped cancellation
- isolated task snapshots

**Runtime implementation:** Agent Lab uses `server/agent-task-service.js` and `server/agent-task-worker.js`. PostgreSQL deployments use durable records, atomic `SKIP LOCKED` claims, leases, heartbeats, retries, cancellation, expired-lease recovery, idempotency and durable checkpoints. The JSON adapter is for local development/single-process use and is not a multi-process production queue. The legacy in-memory `AgentTaskQueue` remains a prototype and must not be mistaken for the production service.

Run tests with `npm test`.
