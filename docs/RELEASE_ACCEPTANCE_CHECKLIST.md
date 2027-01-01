# BotForge release acceptance checklist

This checklist separates automated repository checks from evidence that must be collected in a real staging environment. A green CI run is necessary, but it is not production certification.

## 1. Build and automated checks
- [x] All 10/10 required GitHub Actions checks pass on verified main commit `33b528497a86f518545d561160b8c2ccbe81ad63` (BotForge CI run `53173467562`; lockfile generation `53173467353`; Full Chat `53173467337`; Fortisni Chromium `53173467324`; Admin browser E2E `53173467323`). Re-run on the exact release commit before tagging.
- [x] Node.js 18, 20, and 22 test jobs pass on the verified main commit.
- [x] CI `npm audit --omit=dev --audit-level=high` passes on Node.js 18/20/22; review any newly reported findings for each release.
- [x] CI syntax and heuristic repository security scans pass; these are not a penetration test.
- [x] PostgreSQL 16 migration/integration/concurrency and disposable-database backup/restore CI rehearsal pass; live staging restore remains required.
- [x] Docker image builds and `/readyz` smoke test responds successfully in CI.
- [x] Full Chat, Fortisni Chromium and Admin browser E2E workflows pass on the verified main commit.
- [x] Verified commit SHA and GitHub Actions run IDs are recorded in `docs/RELEASE_EVIDENCE_2026-12-06.md`.

## 2. Staging environment prerequisites
- [ ] Deploy an isolated staging environment using the intended production topology.
- [ ] Use managed PostgreSQL with TLS, least-privilege credentials, and automated backups.
- [ ] Configure a unique strong JWT secret and admin identity; never reuse CI or development credentials.
- [ ] Configure HTTPS, trusted proxy settings, secure cookies, host/origin validation, and restrictive security headers.
- [ ] Confirm secrets are injected through the hosting secret manager and are absent from logs, images, browser bundles, and diagnostic responses.
- [x] Keep AI Engineer paused until its complete staging workflow has been tested. The control defaults to disabled unless explicitly enabled; tests verify the default-off state. Do not enable in the target environment until the staging workflow is evidenced.
- [x] Do not mount a production Docker socket into the web application. The local Docker syntax validator now refuses to run when `NODE_ENV=production`; a separate disposable worker with no production secrets or database access is required before any production patch validation is enabled.

## 3. Authentication and tenant isolation
- [ ] Verify signup, login, logout, password reset, session revocation, and account lockout over HTTPS.
- [ ] Verify administrator access is limited to the configured administrator identity.
- [ ] Verify one tenant cannot read, update, delete, or infer another tenant's bots, chats, documents, memory, or usage.
- [ ] Verify public bot views never expose private instructions, secrets, or private knowledge.
- [ ] Verify cookie-authenticated mutations reject missing, foreign-host, and malformed Origin headers.
- [ ] Verify rate limits are shared across at least two application instances when PostgreSQL is configured.

## 4. AI Engineer safety validation
- [ ] Verify pause/resume state persists across application restarts and database reconnects.
- [ ] Verify provider and GitHub credentials have minimum required scopes and are kept separate for read and write operations.
- [ ] Verify CI diagnosis uses only approved metadata and clearly reports unavailable or incomplete evidence.
- [ ] Verify prompt-injection attempts in repository metadata and source content cannot override fixed policy or expand file access.
- [ ] Verify path traversal, encoded paths, unsupported extensions, oversized patches, stale base SHAs, expired approvals, approval replay, and concurrent approval claims are rejected or safely recovered.
- [ ] Verify generated code is never executed by the web application or syntax validator.
- [ ] Verify draft PR creation is the maximum automated write action; no autonomous merge, release, or deployment is enabled.
- [x] Isolated PDF parser sidecar has authenticated extraction, private-only networking, read-only root filesystem, dropped capabilities, no-new-privileges, CPU/memory/PID limits, and real PDF extraction tests in the ephemeral Compose staging workflow.
- [ ] Verify the target hosting provider preserves the same parser-container network, filesystem, capability and resource restrictions.
- [ ] Verify failure recovery for GitHub API timeouts, rate limits, permission errors, duplicate requests, and worker termination.
- [ ] Set and enforce per-user, per-task, and global token/cost/time budgets before enabling provider-backed workflows.

## 5. Files, billing, and operational controls
- [ ] Verify upload size/type limits, malware scanning, archive/decompression limits, and storage isolation.
- [ ] Verify billing provider sandbox checkout, webhook signatures, idempotency, cancellation, refunds, and entitlement revocation.
- [ ] Verify usage limits and counters remain correct across restarts and multiple instances.
- [ ] Verify backup restore into a clean staging database and document recovery time and recovery point.
- [ ] Verify logs and audit events redact prompts, uploaded content, credentials, provider responses, and personal data.
- [ ] Verify account export, deletion, retention, and privacy disclosures against implemented behavior.
- [ ] Verify monitoring, alerting, health/readiness probes, and an operator rollback procedure.

## 6. Release decision
A release may be considered for a limited production pilot only after the above checks have named owners, dated evidence, and explicit risk acceptance for remaining gaps. An independent security review and load test should precede broad public launch.

Record for each release:
- Release commit SHA:
- Staging URL/environment:
- Test date and operator:
- CI run URL:
- Browser E2E run URL:
- PostgreSQL backup/restore evidence:
- Sandbox worker validation evidence:
- Payment sandbox evidence:
- Open security findings and accepted risks:
- Rollback procedure and decision owner:

**Status rule:** Mark an item complete only when evidence exists for the target deployment. Source-code tests and mocked CI checks do not prove live infrastructure behavior.