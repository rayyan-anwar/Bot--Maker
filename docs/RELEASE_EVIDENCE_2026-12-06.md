# Release evidence checkpoint — 2027-01-01 (PR #218 and #219)

## Latest verified main

- Repository: `rayyan-anwar/Bot--Maker`.
- Exact main commit: `a22bc5c4842473390af49a32e1b46db3cc4a09fd`.
- Post-merge CI: **10/10 checks passed**:
  - BotForge CI: `53172642427` (Node.js 18/20/22, PostgreSQL 16, Docker build, ClamAV clean/EICAR).
  - Dependency lockfile generation: `53172642434`.
  - Full Chat browser E2E: `53172642433`.
  - AI Engineer Admin browser E2E: `53172642421`.
  - Fortisni Chromium E2E: `53172642527`.
- PR #218 merged as `0e7f1f151528ba38813c3c1a744c9f14cf05beb4`: persisted Agent Lab plan wall-clock budget, 15-minute default, configurable from 1 to 60 minutes, enforced across retries. PR checks passed 8/8 including the ephemeral PostgreSQL/ClamAV/HTTPS staging rehearsal.
- PR #219 merged as `a22bc5c4842473390af49a32e1b46db3cc4a09fd`: local Docker syntax validation now refuses production mode, preventing the production web process from invoking a host Docker daemon. The release checklist records AI Engineer default-off behavior and this production guard. PR checks passed 8/8 including the ephemeral HTTPS proxy, isolated PDF parser and ClamAV rehearsal.
- The exact release checklist contains 39 criteria: 11 checked and 28 unchecked (28.21% checklist completion). This is not a percentage of all product code or proof of production readiness.
- Open PRs: 0. Open external release issues: #2 and #3.

## Still outstanding

Target-host deployment and proxy validation; managed PostgreSQL backups/PITR and operator restore drill; real AI/payment/OAuth/email credentials and sandbox tests; monitoring and alert routing; independent penetration/load/accessibility review; legal/privacy/retention review; account-deletion lifecycle and remote OAuth grant revocation; and representative physical-device QA. The ephemeral Compose rehearsal does not substitute for these operator-controlled checks.

No paid resources, production secrets or live customer data were provisioned. The current budget constraint remains ₹0. This checkpoint is not production certification.

---

