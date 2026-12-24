# Agent Lab tool catalog and controlled execution

Authenticated `GET /api/agents/tools` returns the allowlisted tool catalog. Every run is user-owned and checked before tool requests.

## Implemented local tools
- `text.analyze`: bounded text statistics (characters, words, lines, sentence count, short preview). Maximum input 12,000 characters.
- `draft.create`: validates a title and content, returning a draft preview for user review. This does not save or publish the draft.
- `knowledge.search`: searches the selected bot's attached knowledge documents using the existing hybrid retrieval pipeline. It returns bounded source excerpts and requires ownership of the bot.
- `bot.read`: returns a bounded configuration view for a bot owned by the current user. It does not return credentials, provider secrets, sessions or account data.

Every tool requires approval of the plan and explicit per-run tool selection. Draft creation additionally requires explicit write permission. The knowledge and bot tools are read-only and do not require external access permission.

## Not implemented
- `web.search`: external web access remains disabled. It requires a separately approved search provider, privacy/cost controls and external-permission review.

## Dashboard controls
The dashboard loads the catalog and lets users select available tools when approving a plan. Draft preview selection requests explicit write permission. Approved runs show a tool picker, bounded JSON argument input, run button and safely rendered JSON result. External web search is not selectable.

## Execution API
`POST /api/agents/:runId/approve` accepts optional `toolIds` (up to five known IDs), `writePermission` and `externalPermission`. Omitting these values keeps approval plan-only. Requested write or external tools require their matching explicit permission. Approval is owner-only and only transitions a planned run.

`POST /api/agents/:runId/tools/:toolId` executes a registered tool only when the run is owned by the caller, approved, the tool is explicitly listed in `approvedToolIds`, permissions are present and bounded arguments pass validation.

## Safety boundary
No shell, arbitrary code or external action tool is implemented. Local tools run synchronously in-process and are limited to bounded text processing or owner-scoped reads. Draft results are preview-only, not persisted or published. Future external tools need isolation, cancellation/timeouts, audit logs, abuse limits, budget checks and concurrency tests before enabling external actions.
