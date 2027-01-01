# Release evidence checkpoint — 2027-01-01

## Latest verified main-branch result

- Repository: `rayyan-anwar/Bot--Maker`.
- Exact verified main commit: `36a90f0e56351786a41505be8b5f0ab02981a21b` (PR #216 documentation-only reconciliation).
- The preceding implementation commit `a19abc2b5ed01b677a1f957a94886e9d22802706` passed **10/10 checks**:
  - BotForge CI run `52743269717`.
  - Dependency lockfile generation run `52743269774`.
  - Full Chat browser E2E run `52743269660`.
  - Fortisni Chromium E2E run `52743269762`.
  - AI Engineer Admin browser E2E run `52743269680`.
- The exact check-runs response for `a19abc2b5ed01b677a1f957a94886e9d22802706` contained 10 completed checks, all successful: Node.js 18/20/22, PostgreSQL 16, ClamAV clean/EICAR, lockfile generation, Docker image build, Chromium, Admin control flow and Full Chat.
- PR #214 introduced the authenticated isolated PDF parser sidecar and real extraction test in the ephemeral HTTPS Compose rehearsal. Its post-merge main CI passed 10/10 checks.
- PR #216 corrected the stale README PDF-isolation statement and repaired the release checklist's literal escaped newline. It is documentation-only.
- Open pull requests after PR #216 merge: 0. Open external release issues: #2 and #3.

## Remaining release gates

- Hosted target DNS/TLS/firewall/proxy and container-network/security restriction verification.
- Managed PostgreSQL backup/PITR configuration and an operator restore drill with documented RPO/RTO.
- Real AI provider, payment, OAuth and email sandbox credentials and end-to-end tests.
- Monitoring, alert routing, incident response and rollback drills.
- Independent security/penetration/load/accessibility review.
- Legal/privacy/retention/billing review and a safe account-deletion lifecycle, including provider grant handling.
- Representative physical-device QA.

The ephemeral Compose rehearsal and CI evidence do not substitute for a hosted target-environment rehearsal or production certification. No paid infrastructure, production secrets or live customer data were provisioned.

---

# Release evidence checkpoint — 2026-12-09

## Verified main-branch result

- Exact main commit: `74ac0973c9634609bdd3400a752ff23ec7c2c550`.
- All **10/10** GitHub Actions checks completed successfully:
  - Node.js 18, 20 and 22 verification (including `npm audit --omit=dev --audit-level=high`, tests, syntax scan, heuristic security scan and shell syntax).
  - PostgreSQL 16 integration, including migrations, concurrency/rate-limit coverage and disposable-database backup/restore rehearsal.
  - Docker image build and `/readyz` startup smoke test.
  - ClamAV service-container clean-file acceptance and EICAR test-signature detection.
  - Full Chat browser flow, Fortisni Chromium flow and Admin control flow.
  - Workflow generation.
- GitHub Actions run IDs: CI `47717150597`; generation `47717150640`; Full Chat `47717150673`; Chromium `47717150569`; Admin `47717150554`.
- This verifies the recorded source commit in CI only. It does not establish hosted staging, real customer traffic, production secrets or production certification.

## Ponytail execution boundary

- Repository-verifiable release checklist items are marked complete only where the CI evidence above directly supports them.
- External staging, live reverse-proxy/cookie/Origin checks, live provider and payment credentials, hosted ClamAV, operational monitoring, load testing, independent security review and legal review remain open.
- Operating budget remains ₹0. No paid services, hosting resources, domains, provider usage or secrets were created.

---

# Historical release evidence checkpoint — 2026-12-07

## Latest repository verification

- PR #188 merged the release-evidence reconciliation into `main`.
- PR #189 merged as `02ae64d3a49c40d53f752bd23d7e4834480f25c7`.
- PR #189 adds a dedicated GitHub Actions ClamAV service-container integration test. The workflow runs the existing `npm run clamav:smoke` against a real ClamAV daemon and requires both clean-file acceptance and EICAR test-signature detection.
- Exact PR head `43ed90dcb8cd820b28d2df7cd6201135120a827e` passed **6/6 checks**: Node.js 18, 20 and 22; PostgreSQL 16 integration; Docker image build; and ClamAV clean/EICAR integration.
- This is automated CI evidence. It does not establish that a hosted BotForge environment or its private scanner has been provisioned.

## Zero-cost constraint

- The operating budget is ₹0. No paid hosting, managed database, scanner service, domain, email, provider usage or other billable resource is authorized.
- Continue repository changes and local/mock-mode verification without paid infrastructure.
- The documented local mock-provider path can exercise application flows without AI API keys or provider charges.
- Free hosting/database tiers are optional experiments only after checking their current limitations; do not treat them as production persistence, backups or secure private scanner networking.

## Hosting state

- Render Blueprint `botforge-staging` exists but has not been synced/provisioned.
- No BotForge Render service or PostgreSQL instance was created.
- Do not approve the existing Blueprint for secure upload validation: it does not provision a private ClamAV daemon.
- No paid resource or secret was created.

## Remaining external release gates

1. Hosted HTTPS and trusted reverse-proxy verification.
2. Persistent PostgreSQL setup, migration and restore rehearsal.
3. Private ClamAV service and hosted upload verification.
4. Provider credentials and live provider-failure/quota tests.
5. Monitoring, load testing, incident process and independent security review.
6. Privacy, terms, retention/deletion and billing/legal review.

These gates remain open under the ₹0 constraint. Do not label BotForge publicly deployed, production-ready or production-certified.

---

## Mainline verification

- Repository: `rayyan-anwar/Bot--Maker`
- Verified pre-PR-187 main commit: `c905928c8187fd8a33d199ca60b9124485af5037`
- PR #187 merged into `main` as `cc16b646f83395428511c7371d97c26786b25673`.
- GitHub Actions checks: **9/9 passed**.
- Passed coverage: Node.js 18, 20 and 22; PostgreSQL 16 integration; Docker image build; dependency lockfile generation; Fortisni Chromium E2E; Full Chat browser E2E; AI Engineer Admin browser E2E.
- PR #185, PR #186 and PR #187 are merged.
- PR #187 records the release blockers and the evidence checkpoint.
- Post-merge verification on `cc16b646f83395428511c7371d97c26786b25673`: **9/9 checks passed** (PostgreSQL 16 integration, Node.js 18/20/22, Docker image build, Admin browser flow, Full Chat browser flow, workflow generation and Chromium).
- PR #186 adds `npm run clamav:smoke`. It must be run against the actual configured ClamAV daemon before upload testing. The smoke test requires both clean sample acceptance and EICAR test-signature detection.

## Hosting state verified

- Render Blueprint `botforge-staging` exists at `exs-dc92covlot8c73f4nf80`, with first sync not approved.
- No BotForge Render service exists.
- No Render PostgreSQL instance exists in the connected workspace.
- The current `render.yaml` requests a free web service and free PostgreSQL, but requires manual ClamAV endpoint configuration and does not provision a private ClamAV daemon.
- The Blueprint must not be approved as-is for secure upload validation.
- No paid resource, live database, deployment, or secret was created during this checkpoint.

## Remaining P0 release gates

1. Approve a monthly infrastructure budget and review a corrected hosting plan that includes a private ClamAV service.
2. Provision private ClamAV and managed PostgreSQL; keep scanner networking private.
3. Configure administrator and provider credentials in the Render secret manager, never in Git or chat.
4. Run ordered migrations and create the single administrator.
5. Pass live readiness, auth/admin, real provider, upload scan, persistence, proxy, rate-limit and deletion smoke tests.
6. Complete managed database backup and restore rehearsal, rollback, monitoring, load testing and independent security review.
7. Keep GitHub issues #2 and #3 open until their external evidence is recorded.

## Release decision

Repository CI is green, but this is not a staging deployment or production certification. Do not enable public registration or public traffic until the external release gates pass.


---

# Main-branch release evidence checkpoint — 2026-12-13

## Exact mainline verification

- Repository: `rayyan-anwar/Bot--Maker`
- Main commit: `7623478501f7a800e08cc48d8f2aeefb550b0927` (PR #195 merge).
- All five main-branch workflow runs for this exact commit completed successfully:
  - BotForge CI: 6/6 jobs passed (Node.js 18, 20 and 22 verification; PostgreSQL 16 integration including disposable-database backup/restore rehearsal; ClamAV clean/EICAR integration; Docker image build/startup).
  - Full Chat Browser E2E: passed.
  - Fortisni Browser E2E: passed.
  - AI Engineer Admin Browser E2E: passed.
  - Dependency lockfile generation: passed.
- Workflow run IDs: BotForge CI `49104837505`; Full Chat `49104837458`; Fortisni `49104837508`; Admin `49104837502`; lockfile `49104837509`.
- PR #195 is merged. No open pull requests were present at verification.

## What this evidence closes

- The main-branch automated test, production dependency audit, syntax-check and heuristic security-scan gate is green.
- PostgreSQL integration and backup/restore scripts were exercised against disposable CI databases.
- ClamAV integration verified clean-file acceptance and EICAR test-signature detection in CI.
- Docker image build and container readiness smoke test passed.
- Browser regression suites passed for chat, Fortisni and administrator controls.

## What this evidence does not close

- No BotForge staging or production service/database has been provisioned in the connected hosting account.
- No hosted ClamAV endpoint, real AI provider key, payment/email credential, or production secret manager configuration is available.
- No managed production backup/restore, live reverse-proxy rehearsal, live provider/payment test, monitoring/alert drill, load test, independent penetration test, or legal review has been evidenced.
- The CI backup/restore rehearsal is not a production backup drill. CI ClamAV is not proof of a hosted private scanner. Browser tests are not proof of live OAuth or billing provider credentials.
- Dedicated lint is not configured as a CI job; syntax and security scans must not be described as lint.

## Release decision

Repository CI is green, but BotForge is not verified production-ready. Keep issues #2 and #3 open and keep public launch blocked until the operator-controlled staging and security gates are completed. No infrastructure, paid services, secrets or deployments were created during this checkpoint.
