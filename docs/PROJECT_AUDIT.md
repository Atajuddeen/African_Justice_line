# JusticeLine Africa — Technical Audit (UNICEF Venture Fund Readiness Upgrade)

**Product Name:** JusticeLine Africa — AI-Powered Access to Justice, Child Protection and Legal Assistance Across Africa  
**Proposed Legal Applicant:** RushPoint Logistics (Nigerian private limited company; exact RC/registration number to be inserted from corporate registry documents — not invented here)  
**Project Root:** `C:\Users\HP\Videos\Africa_Justiceline`  
**Git Branch:** `upgrade/unicef-venture-fund-readiness`  
**Pre-Upgrade Backup:** `backups/justiceline_snapshot_2026-12-28T02-04-05-431Z.json` (182,924 bytes)

---

## 14-Point Technical Audit (A–N)

| Area | Current State Before Upgrade | Key Gaps Identified |
|---|---|---|
| **A. Existing Architecture** | Modular monolith (`apps/api` NestJS 11, `apps/web` Next.js 15 + Tailwind, `apps/worker` BullMQ, `packages/config`, `packages/contracts`, `database/prisma` 56 tables). | Retain completely; extend additively for Child Protection, Organisations, Impact M&E, and Country Onboarding. |
| **B. Completed Workflows** | Auth + TOTP MFA, 24 roles, 43 permissions, Country→State→LGA→City hierarchy, 13-stage legal source verification + dual approval, Groq AI grounding + translation, Rights/FRSC analyser, Cases + AES-256-GCM S3/local storage, Lawyer network/referrals/complaints, Twilio voice + simulator, Master Admin APIs & 24 settings. | Add Service B (Child Protection & Safe Referral), Verified Organisation Directory, Country Onboarding Gate, and Public Impact Dashboard. |
| **C. Incomplete Features** | General `safeguarding_records` existed on `ClientCase`, but no dedicated Child Protection & Safe Referral module, no Verified Organisation Directory, no Public Impact Dashboard with child-privacy suppression, no formal Country Onboarding verification gate. | Implement all four additively in this upgrade. |
| **D. Broken Integrations** | None broken; Groq, Twilio, S3, SMTP, and SMS await user/production credentials and disclose unconfigured state honestly. | Preserve honest unconfigured disclosure; add test-connection and live DB config lookup across all modules. |
| **E. Security Vulnerabilities** | Strong baseline (scrypt, JWT, TOTP MFA, Helmet, CORS, Throttler, AES-256-GCM, 24/24 security tests passing). | Add explicit 4-tier Data Classification (`PUBLIC`, `INTERNAL_ADMIN`, `CONFIDENTIAL_USER`, `HIGHLY_SENSITIVE_SAFEGUARDING`) and stricter Child Safeguarding ACL (blocking even `COUNTRY_ADMIN` from reading child-protection cases). |
| **F. AI Accuracy & Reliability** | RAG retrieval from `legal_sources` + structured output + urgency detection + unconfigured disclosure. | Enforce explicit source metadata (title, issuing authority, section, effective/verification date) and hard child-safeguarding AI guardrails (never investigate, determine guilt, or confront perpetrators). |
| **G. Database & Data Integrity** | 56 normalized PostgreSQL 16 tables with foreign keys, unique constraints, and indexes. | Add 6 backward-compatible tables (`child_protection_cases`, `child_safeguarding_events`, `child_safeguarding_access_logs`, `referral_organisations`, `country_onboarding_checklists`, `user_feedback_surveys`) without dropping or altering existing data. |
| **H. UX & Accessibility** | Responsive role-based sidebar dashboard + public pages. | Add dedicated `/child-protection`, `/organisations`, and `/impact` public pages + sidebar modules for Safeguarding Officers, Organisation Verification, and M&E. |
| **I. Mobile Responsiveness** | Tailwind mobile-first layouts + slide-over mobile sidebar drawer. | Maintain low-bandwidth, accessible contrast, and clear plain-language notices across all new pages. |
| **J. Performance & Scalability** | Indexed Prisma queries, stateless JWT, Redis/BullMQ worker, concurrency caps. | Keep lightweight static prerendering for public shells and aggregated SQL counts for `/impact`. |
| **K. Deployment Readiness** | Production Dockerfiles, Compose, Nginx TLS template, backup/restore scripts. | Add `docs/LOCAL_SETUP.md`, `docs/DEPLOYMENT_GUIDE.md`, `docs/BACKUP_AND_RECOVERY.md`, `docs/ENVIRONMENT_CONFIGURATION.md`. |
| **L. Open-Source Readiness** | No root `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, or third-party licence audit yet. | Create Apache-2.0 `LICENSE`, governance docs, `docs/OPEN_SOURCE_STRATEGY.md`, and `docs/THIRD_PARTY_LICENCES.md`. |
| **M. Child-Safeguarding Readiness** | Basic safeguarding flags existed on general cases only. | Build full **JusticeLine Child Protection & Safe Referral System** + 4 formal safeguarding policy documents. |
| **N. Monitoring & Impact Measurement** | Internal operational dashboards only; no public privacy-preserving impact dashboard or user feedback capture. | Build `/api/v1/impact/*` + `/impact` public dashboard with k-anonymity (`<5` suppression) for child metrics, methodology, live timestamps, and CSV export. |
