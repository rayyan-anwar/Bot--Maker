# Release evidence checkpoint — 2026-12-06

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
