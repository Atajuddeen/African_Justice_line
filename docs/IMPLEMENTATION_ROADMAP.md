# JusticeLine Africa — Implementation Roadmap

This roadmap follows the exact 12-phase local-first development and deployment sequence specified in the Master Instruction.

| Phase | Scope | Target Outcome |
|---|---|---|
| **Phase 0** | Project Audit | Complete local environment & workspace audit (`docs/PROJECT_AUDIT.md`, `LOCAL_ENVIRONMENT_REPORT.md`, etc.) |
| **Phase 1** | Local Development Foundation | Monorepo (`apps/api`, `apps/web`, `apps/worker`, `packages/contracts`, `packages/config`, `database/`, `infrastructure/`, `scripts/`), NestJS + Swagger, Next.js, Prisma + PostgreSQL, Redis + BullMQ, Docker Compose, env validation, health checks |
| **Phase 2** | Auth & Administrative Hierarchy | JWT auth, password hashing (scrypt/bcrypt), TOTP MFA for privileged roles, 24 configurable roles, RBAC + Territory-Based Access Control (Country → State/Province → LGA/District → City), Case-level ACL, immutable audit logs |
| **Phase 3** | Legal Database & Verification | Legal source registry, versions, exact sections, amendments, repeals, court cases, citations, 13-stage verification/dual-approval workflow, PostgreSQL full-text search |
| **Phase 4** | AI & Legal Research | Groq API provider adapter (with explicit unconfigured/test-mode disclosure), structured legal response orchestration, source verification guardrails, Rights & Government Powers engine, FRSC/Traffic module, Legal Research workbench |
| **Phase 5** | Citizen Application | Public website (18 pages), registration, citizen dashboard, legal intake, unique case references (`JL-NG-2026-XXXXXX`), secure case recovery, consent capture, local encrypted document uploads, human support escalation |
| **Phase 6** | Lawyer Network | Lawyer applications, qualification/licence verification, `JL-LAW-XXXXXX` IDs, hierarchical matching (Local → State → Country → International), referrals & acceptance workflow, post-service reviews & independent complaint review |
| **Phase 7** | Communications & Telephone | Protected case messaging, Twilio Programmable Voice webhook + signature verification + isolated call sessions + local call simulator, English-centred translation pipeline, safeguarding & human escalation |
| **Phase 8** | Dashboards & Reports | Real database-driven dashboards for Global Admin, Country Admin, State Admin, LGA/Local Admin, Legal Operations, Lawyer Verification, Support, plus filtered/paginated reports |
| **Phase 9** | Full Testing & Security | Unit, integration, role/territory boundary, security, workflow, and backup/restore tests; documented in `docs/TEST_RESULTS.md` |
| **Phase 10** | Local Acceptance | Complete running local system, development accounts, testing guide, final local test report |
| **Phase 11** | Hosting Preparation | Production Dockerfiles, Compose, Nginx reverse proxy, HTTPS guide, backup/restore scripts, hosting compatibility report — **NO deployment** |
| **Phase 12** | Deployment (Gated) | **STOPPED** awaiting explicit user approval after local acceptance |
