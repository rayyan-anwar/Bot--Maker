# Release evidence checkpoint — 2027-01-01 (PR #222)

## Latest verified main

- Exact main commit: `33b528497a86f518545d561160b8c2ccbe81ad63`.
- Post-merge CI: **10/10 checks passed**:
  - BotForge CI: `53173467562` (Node.js 18/20/22, PostgreSQL 16, Docker image, ClamAV clean/EICAR).
  - Dependency lockfile generation: `53173467353`.
  - Full Chat browser E2E: `53173467337`.
  - AI Engineer Admin browser E2E: `53173467323`.
  - Fortisni Chromium E2E: `53173467324`.
- PR #218 merged as `0e7f1f151528ba38813c3c1a744c9f14cf05beb4`: persisted Agent Lab wall-clock budget, default 15 minutes, configurable from 1–60 minutes and enforced across retries.
- PR #219 merged as `a22bc5c4842473390af49a32e1b46db3cc4a09fd`: local Docker syntax validator refuses production mode; no host Docker daemon can be invoked through this adapter by the production web process.
- PR #220 merged as `3dec80175105dd92822d0bd200c88954e6679390`: reconciled Agent Lab tool catalog, alert lifecycle and durable task queue documentation.
- PR #222 merged as `33b528497a86f518545d561160b8c2ccbe81ad63`: adds Ed25519 runner result signature verification, deterministic job/result signing payload and nonce binding. PR CI passed 8/8. This is a verification primitive only; no dedicated production runner or trusted-key lifecycle is deployed.
- Open pull requests: 0. Open release issues: #2 and #3.
- Release checklist: 11 of 39 criteria checked (28.21%). This ratio is not a code-completion or production-readiness percentage.

## Outstanding operator-controlled release gates

Target-host DNS/TLS/firewall/proxy verification; managed PostgreSQL backups/PITR and operator restore drill; real AI/payment/OAuth/email credentials and sandbox tests; monitoring and alert routing; independent penetration/load/accessibility review; legal/privacy/retention review; account-deletion lifecycle and remote OAuth grant revocation; dedicated isolated production patch runner and trusted-key lifecycle; representative physical-device QA.

No paid infrastructure, production secrets or live customer data were provisioned. Budget remains ₹0. This checkpoint is not production certification.

---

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

