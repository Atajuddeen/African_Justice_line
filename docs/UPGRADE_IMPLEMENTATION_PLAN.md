# JusticeLine Africa — Upgrade Implementation Plan

1. **Stage 1 (Done):** Git baseline + `upgrade/unicef-venture-fund-readiness` branch + pre-upgrade PostgreSQL snapshot backup.
2. **Stage 2 (Done):** Technical audit, existing features inventory, missing requirements, upgrade plan, and UNICEF requirements matrix.
3. **Stage 3 (Additive Database Schema):** Add `ChildProtectionCase`, `ChildSafeguardingEvent`, `ChildSafeguardingAccessLog`, `ReferralOrganisation`, `CountryOnboardingChecklist`, `UserFeedbackSurvey`, and `ClientCase.dataClassification` via backward-compatible `prisma db push` + additive dev seed data (never dropping/truncating existing tables).
4. **Stage 4 (Backend Modules):**
   - `ChildProtectionModule` (`/api/v1/child-protection/*`) with strict Safeguarding ACL, 4-tier triage, AI safety guardrails, human escalation timestamps, verified organisation referral, and follow-up tracking.
   - `OrganisationsModule` (`/api/v1/organisations/*`) with registration (`PENDING_VERIFICATION` by default), verification/re-verification workflow, and public filtered directory.
   - `ImpactModule` (`/api/v1/impact/*`) with live DB queries, `<5` child-privacy suppression, methodology, timestamp, CSV/JSON internal export, and user feedback survey.
   - Country Onboarding Verification Gate in `TerritoryModule` (`/api/v1/territory/countries/:id/onboarding`).
   - Enhanced AI RAG source traceability (issuing authority, verification date, child-safeguarding non-investigation guardrails).
5. **Stage 5 (Frontend UI):**
   - Public pages: `/child-protection`, `/organisations`, `/impact`, linked in `Navbar` and `Footer`.
   - Sidebar dashboard tabs: **Child Protection & Safeguarding**, **Verified Organisations**, and **Impact & M&E**.
6. **Stage 6 (Open-Source, Safeguarding, Security & UNICEF Docs):** Root OSS files (`LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`) + all required policy, operations, and 12 UNICEF evidence documents.
7. **Stage 7 (Testing & QA):** Extend automated security & workflow suite with positive and negative tests for Child Protection ACL, Organisations verification, Impact privacy threshold, and Country Onboarding gate; rebuild, restart locally, and record real execution results.
