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
- [x] Production PDF parsing runs in a dedicated container sidecar with a private authenticated endpoint, no outbound network, read-only root filesystem, dropped capabilities, no-new-privileges, CPU/memory/PID limits, bounded worker memory/time, page/text limits and bounded concurrency. CI exercises authenticated extraction, invalid input, oversize rejection and the full Compose staging path. The actual hosting provider's container runtime policy still requires staging verification.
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


## Ephemeral HTTPS staging CI evidence (not hosted acceptance)

- PR #209's disposable Compose run starts BotForge, PostgreSQL 16, ClamAV and Nginx together; PostgreSQL readiness, required security headers, clean-file scanning and EICAR detection pass.
- PR #210 adds HTTPS redirect, production Origin rejection, admin-only authentication, Secure/HttpOnly/SameSite=Strict cookie checks, logout invalidation and auth rate-limit verification through the Nginx proxy.
- PR #212 verifies the global API rate limiter through the same proxy while spoofing different `X-Forwarded-For` values; the client is still rate-limited.
- These CI runs use disposable credentials, a self-signed test certificate and ephemeral volumes that are removed after the run. They are not evidence of the real target host's DNS, public firewall, TLS certificate chain, provider credentials, managed backup/restore, monitoring, incident response or legal approval.
- Keep the hosted staging and production release checkboxes above unchecked until those operator-controlled checks have been completed and recorded.

