# Agent Lab tool catalog and controlled execution

Authenticated `GET /api/agents/tools` returns the tool catalog. Every run is user-owned and checked before tool requests.

## Implemented local tools
- `text.analyze`: bounded text statistics (characters, words, lines, sentence count, short preview). Maximum input 12,000 characters.
- `draft.create`: validates a title and content, returning a draft preview for user review. This does not save or publish the draft.
Both tools are disabled until a run is approved and each tool ID is explicitly approved on that run. Draft creation additionally requires explicit write permission.

## Implemented owner-scoped tools
- `knowledge.search`: bounded hybrid search over knowledge documents attached to a bot owned by the current user.
- `bot.read`: bounded allowlisted configuration read for a bot owned by the current user; secrets and account data are excluded.

## Not implemented
- `web.search`: external web access remains disabled pending an approved provider, privacy/cost controls and external-permission review.

## Dashboard controls
The dashboard lets users select local tools when approving a plan. Draft preview selection automatically requests explicit write permission. Approved runs show a tool picker, bounded JSON argument input, run button, and safely rendered JSON result. Web and other external tools are not selectable.

## Execution API
`POST /api/agents/:runId/approve` accepts optional `toolIds` (up to five known IDs), `writePermission`, and `externalPermission`. Omitting these values keeps approval plan-only. Requested write or external tools require their matching explicit permission. Approval is owner-only and only transitions a planned run.

`POST /api/agents/:runId/tools/:toolId` executes a registered tool only when the run is owned by the caller, approved, the tool is explicitly listed in `approvedToolIds`, permissions are present, and bounded arguments pass validation.

## Safety boundary
No shell, arbitrary code, general file-system access, web browsing or external action tool is implemented. Local tools run synchronously in-process and are limited to bounded text processing or owner-scoped reads. Draft results are preview-only, not persisted or published. Future tools need isolation, cancellation/timeouts, audit logs, abuse limits, budget checks, and concurrency tests before enabling external actions.

## Execution history
Successful local-tool executions append a bounded per-run history (maximum 50 entries). Entries include tool ID, status, timestamp, and small metadata summaries; input text and draft bodies are intentionally not copied into history. The dashboard shows the latest ten history entries. Execution requests are rate-limited to 20 per minute per application rate-limit key (higher test limit). The current history update uses the record update abstraction; multi-request atomic execution claims are not made.
