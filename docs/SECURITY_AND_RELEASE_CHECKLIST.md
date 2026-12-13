# BotForge Security and Release Checklist

This checklist is a launch gate. A checked item means evidence exists, not merely that someone intends to implement it.

## Identity and sessions
- [ ] Login/signup throttling and account lockout strategy tested.
- [ ] Password hashing parameters reviewed; async hashing used.
- [ ] Email verification and password reset implemented.
- [x] Session revocation implemented through session-version invalidation on logout and password reset; lockout and reset/logout invalidation are covered by `tests/admin-auth.test.js`. Full session-lifecycle review remains open.
- [x] Strict same-origin validation for cookie-authenticated state-changing requests; production rejects missing, opaque, cross-origin, non-canonical and insecure origins. Covered by `tests/admin-auth.test.js`. This is Origin-based CSRF protection, not a synchronizer-token implementation.
- [x] Session cookies are HttpOnly, SameSite=Strict and Secure in production; attributes and production-mode behavior are covered by `tests/admin-auth.test.js`. Actual browser behavior through the deployed reverse proxy remains a staging release gate (see issue #3).

## API and tenant isolation
- [ ] Schema validation on every write endpoint.
- [ ] JSON body and chat message limits enforced.
- [ ] Rate limits by IP, user, workspace and endpoint.
- [ ] Tenant-isolation tests cover every bot, document, message, usage and billing route.
- [ ] Public bot response does not disclose private prompts or owner settings.
- [ ] Idempotency keys on retryable/billing-sensitive operations.

## AI and data
- [ ] Server-side quota, token and spend ceilings enforced before provider call.
- [ ] Provider secrets encrypted and never sent to the client.
- [ ] Provider timeout, retry, circuit-breaker and safe error mapping.
- [ ] Prompt injection and tool execution threat model reviewed.
- [ ] RAG source citations, retrieval evaluations and untrusted-context handling tested.
- [ ] User memory can be inspected, disabled and deleted.
- [ ] Retention, export and deletion workflows tested.

## File ingestion
- [x] PDF signature, UTF-8, content/extension mismatch and control-character validation; ClamAV scanning fails closed in production; upload and extracted-text/page limits are enforced. ClamAV staging runtime still requires operator verification.
- [x] PDF parser runs in a resource-limited worker thread with timeout, page and extracted-text caps. OS/container-level parser sandboxing remains pending.
- [ ] Uploads stored privately; public URLs are short-lived if used.
- [x] Fortisni vision image uploads are scanned by ClamAV before provider handoff; scanner-unavailable behavior is fail-closed and covered by an authenticated endpoint regression test. Live daemon/signature readiness remains a staging check.
- [ ] Async ingestion, retries and dead-letter handling.
- [ ] File deletion removes source objects, extracted text and vector records.

## Operations
- [x] Main-branch CI tests, production dependency audit, syntax checks and heuristic security scan pass on the verified 2026-12-13 commit. A dedicated lint command is not configured; do not interpret this as lint evidence.
- [ ] Staging smoke tests pass.
- [ ] Production database backups enabled and restore drill completed.
- [ ] Logs redact secrets and sensitive content.
- [ ] Metrics and alerts for errors, latency, provider spend and queue backlog.
- [ ] Rollback and incident response runbooks exist.
- [ ] Privacy policy, terms, refund policy and provider data disclosures reviewed by qualified counsel.
