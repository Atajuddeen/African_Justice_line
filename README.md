# JusticeLine Africa

**AI-Powered Access to Justice, Child Protection & Legal Assistance Across Africa**

[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-emerald.svg)](./LICENSE)
[![Security & Workflow Tests](https://img.shields.io/badge/Automated_Tests-43%2F43_Passed-brightgreen.svg)](./docs/SECURITY_TEST_REPORT.md)
[![Verified Statutes](https://img.shields.io/badge/Verified_Statutes-14_Federal_%26_State_Acts-blue.svg)](./scripts/ingest-nigeria-official-statutes.mjs)
[![DPG Aligned](https://img.shields.io/badge/Open_Source-DPG_%26_UNICEF_Ready-0f766e.svg)](./docs/DPG_STANDARD_CHECKLIST.md)

> **Product Name:** **JusticeLine Africa**  
> **Legal Applicant:** **RUSHPOINT LOGISTICS LTD** (Private Company Limited by Shares — CAC Registration No. **RC 9722702**, incorporated under CAMA 2020, Federal Republic of Nigeria, 29 July 2026)  
> **Open-Source Licence:** [Apache License 2.0](./LICENSE)  
> **Live Production Platform:** https://justiceline-africa.vercel.app  
> **Live API & Swagger Docs:** https://justiceline-africa-api.vercel.app/api/docs  
> **Live Nigeria Voice Helpline (Voicebip +234):** `+234 201 350 2001` (Child Protection First · English, Hausa, Yorùbá, Igbo, Fulfulde & Nigerian Pidgin)  
> **Repository:** https://github.com/Atajuddeen/African_Justice_line

---

## Executive Summary

**JusticeLine Africa** is an open-source, offline-accessible, AI-powered **Access to Justice, Child Protection, and Legal Assistance platform** built initially for **Nigeria** (Federal & State jurisdictions) and architected for controlled, verified expansion across **Africa**.

Millions of citizens, parents, women, and children across Africa face unlawful detention, roadside extortion, domestic or sexual violence, and child abuse without knowing their legal rights, without internet access, and without affordable lawyers. JusticeLine Africa bridges this gap through **two connected service pillars** backed by **dual-approved official statutes**, **zero-internet voice/USSD/SMS access**, **privacy-preserving AI**, and **strict child-safeguarding controls**.

---

## Two Connected Service Pillars

### Service A — General Access to Justice
- **Verified Statutory Legal Information & Penalties:** Grounded in dual-approved Federal and State statutes (never AI guesswork), with traceable citations, issuing authorities, and statutory penalties/remedies.
- **Citizen Rights & Government Powers Engine (`/rights`):** Explains lawful mandates, statutory limits, and peaceful complaint/redress procedures for the Police, FRSC, courts, ministries, and regulators.
- **Structured Case Management (`JL-NG-2026-XXXXXX`):** End-to-end citizen case intake, AES-256-GCM encrypted evidence vault, consent-gated referrals, protected messaging, and phone-only recovery PINs.
- **Verified Lawyer & Organisation Directories (`/lawyers`, `/organisations`):** Hierarchical matching (`LGA/City → State → Country → International Specialist`) connecting citizens to verified pro bono, legal-aid, human-rights, and private lawyers.
- **Legal Research Workspace (`/legal-research`):** Full-text statutory and court-decision search for law students, lawyers, academics, and judicial researchers.

### Service B — Child Protection & Safe Referral System (`/child-protection`)
- **4-Tier Safeguarding Triage:** Distinguishes `GENERAL_INFO`, `NON_URGENT_CONCERN`, `SERIOUS_SAFEGUARDING`, and `IMMEDIATE_DANGER` (with automatic `humanEscalatedAt` timestamping).
- **Strict Safeguarding-Only Access Control:** Dedicated `Safeguarding Officer` permissions — even Country Administrators, other citizens, and unassigned lawyers receive a hard `403 Forbidden` on child-protection cases. Every authorised view is logged in `child_safeguarding_access_logs`.
- **Survivor-Safe Pathways:** Urgent guidance for child sexual assault (72-hour medical/PEP preservation + emergency `112`), vulnerable women & mental-health abuse protection, and anti-suppression escalation where perpetrators hold institutional, wealth, or community power.
- **AI Safety Boundaries:** The AI never investigates allegations, determines guilt, confronts perpetrators, or closes serious safeguarding cases without human officer review.

---

## Zero-Internet & Offline-First African Reach

JusticeLine Africa is engineered so **no child, parent, or rural citizen needs a smartphone or mobile data**:

| Channel | How Citizens Use It | Key Capabilities |
|---|---|---|
| **Offline Phone Helpline (Voice IVR + AI)** | Dial a local number from any MTN/Airtel/Glo/9mobile SIM | **6 optional voice providers** (**Voicebip, Africa's Talking, 9bits Technologies, Infobip, Vonage, Twilio**) — any 1 live provider serves the entire system; **1,500+ concurrent isolated call sessions**; cross-provider session handover; Nigerian phone normalization (`0806...` ↔ `+234806...`); unified Caller ID (`JL-CLR-...`); encrypted Call Record Files; same-area Lawyer & Human-Rights connection. |
| **Zero-Data USSD Helpline (`*384*123#`)** | Dial `*384*123#` on any basic feature phone (no internet) | Instant menus for Child Rape / Emergency, Vulnerable Women & Abuse, Police Arrest / Bail Rights, FRSC Penalties, and Same-Area Lawyer / Human-Rights matching. |
| **Two-Way SMS Helpline** | Send SMS from any phone | Logs urgent community alerts, creates traceable case references, and replies with safe guidance & recovery PINs. |
| **Audio-First Multilingual PWA (`/learn`)** | Low-bandwidth web & offline Service Worker | Voice microphone input, Read-Aloud TTS, **English, Hausa, Yoruba, Igbo & French** switcher, and offline caching. |

---

## Verified Legal Database (14 Dual-Approved Nigerian Federal & State Statutes)

The approved PostgreSQL legal registry is the **single source of truth** — uploading a document never auto-publishes it. Every high-impact statute passes a **13-stage verification workflow** (Legal Research Officer → Independent Legal Review Officer → 2nd Dual Approver).

Pre-packaged via [`scripts/ingest-nigeria-official-statutes.mjs`](./scripts/ingest-nigeria-official-statutes.mjs) (**`100% VERIFIED_GROUNDED`**):
1. **1999 Constitution of the Federal Republic of Nigeria (as amended) — Chapter IV** (Sections 33–46, including s.35(6) unlawful detention compensation & s.46 High Court redress)
2. **Nigeria Police Act, 2020 (Latest)** (s.32(2) ban on civil-debt arrest, s.34 handcuff limits, s.35 arrest rights & free next-of-kin notice, s.36 ban on arrest in lieu, s.37 humane treatment, s.38 warrantless arrest limits, s.62 24-hour free bail, ss.131–133 Complaints Response Unit)
3. **FRSC (Establishment) Act, 2007 & Second Schedule / NRTR Penalties** (s.10(9)/(11) penalties + complete official offence codes, penalty points, NGN fines, Remita-only payment & Mobile Court trial right)
4. **Child's Rights Act, 2003 (Cap C50)** (s.1 best interest, s.11 dignity, ss.21–23 child marriage penalties, ss.28–30 child labour/trafficking penalties, s.31 child rape life imprisonment)
5. **Katsina State Child Protection Law, 2020** (State Law)
6. **Lagos State Child's Rights Law (Cap C7)** (State Law & Family Courts)
7. **Violence Against Persons (Prohibition) Act, 2015 (VAPP Act)** (s.1 rape penalties & victim compensation, s.2 physical injury, s.19 spousal battery, ss.28–30 Protection Orders)
8. **Anti-Torture Act, 2017** (s.2 absolute ban, ss.7–8 command liability, s.9 up to 25 years imprisonment / murder if death results)
9. **Administration of Criminal Justice Act, 2015 (ACJA)** (s.7 no arrest in lieu, s.8 no civil-debt arrest, s.15 arrest/confession recording, ss.30–34 bail & monthly Chief Magistrate police-station inspections)
10. **Fundamental Rights (Enforcement Procedure) Rules, 2009 (FREP Rules)** (direct High Court access without leave, no limitation period, damages & apology remedies)
11. **Legal Aid Act, 2011** (ss.8 & 10 free legal representation for indigent citizens via LACON)
12. **Cybercrimes (Prohibition, Prevention, etc.) Act 2015 (as amended 2024)** (s.23 CSAM/child online exploitation penalties up to 10 yrs / NGN 20M; s.24 narrowed 2024 cyberstalking protecting truthful speech)
13. **Nigeria Data Protection Act, 2023 (NDPA)** (data subject rights, child consent, NDPC enforcement)
14. **National Human Rights Commission (NHRC) Act** (free citizen rights complaints & enforceable remedies)

---

## Privacy-Preserving Multi-AI Architecture & Governance

- **4 Optional AI Providers with Automatic Failover:** **Groq** (primary), **Google Gemini**, **OpenAI**, and **Anthropic** — configurable dynamically from the **Master Admin Control Center** (encrypted at rest in PostgreSQL).
- **Outbound PII & Child-Identity Redaction (`apps/api/src/common/privacy-redactor.util.ts`):** Automatically strips phone numbers, emails, NINs, names, and child identifiers before any prompt leaves the server.
- **Citation Grounding Verification:** Scores every AI response (`0–100%`) against verified database statutes and explicitly discloses when an AI provider is unconfigured (never fabricates laws or citations).
- **Multi-Country Administrative Hierarchy:** Configurable `Country → State/Province → LGA/District → City` governance (Nigeria & Ghana seeded), Country Onboarding Verification Gate, **24 roles**, **43 permissions**, deny-by-default RBAC, Territory-Based Access Control, TOTP MFA, and immutable audit logs.
- **Public Impact Dashboard (`/impact`):** Real PostgreSQL telemetry with `<5` k-anonymity child-privacy suppression, CSV export, and user understanding/satisfaction surveys.

---

## System Architecture

```text
African_Justice_line/
├── apps/
│   ├── api/            # NestJS 11 REST API, Swagger (/api/docs), Vercel serverless adapter
│   ├── web/            # Next.js 15 App Router, Tailwind CSS, Offline PWA, Role Dashboards
│   └── worker/         # BullMQ + Redis background processor (with local dev fallback)
├── packages/
│   ├── config/         # Validated environment & provider configuration
│   └── contracts/      # Shared RBAC roles, permissions, enums & DTO contracts
├── database/
│   ├── prisma/         # PostgreSQL 16 schema (62 normalized tables)
│   └── seeds/          # Roles, permissions, Nigeria/Ghana hierarchy & dev seed
├── scripts/            # Official statute ingestion, local PG bootstrap, backup/restore
├── tests/              # 43-check automated security, RBAC, safeguarding, AI, voice & USSD suite
├── docs/               # 12 UNICEF Venture Fund docs, DPG checklist, security & deployment guides
├── render.yaml         # Render Blueprint (API + Managed PostgreSQL)
└── docker-compose.yml  # Local Docker services (PostgreSQL, Redis, MinIO)
```

---

## Quick Start (Local Development — Windows PowerShell)

```powershell
# 1. Install dependencies
npm.cmd install

# 2. Copy environment template (never commit .env)
Copy-Item .env.example .env

# 3. Start PostgreSQL (Docker OR built-in lightweight local PostgreSQL 16)
docker compose up -d
# OR without Docker:
npm.cmd run db:local:start

# 4. Generate Prisma client, push schema, seed & import 14 verified Nigerian statutes
npm.cmd run db:generate
npm.cmd run db:push
npm.cmd run db:seed
npm.cmd run build:packages
npm.cmd run dev
# In a second terminal once API is running:
npm.cmd run db:ingest:ng

# 5. Run the 43-check security, RBAC, safeguarding, AI & offline helpline test suite
npm.cmd run test:security
```

---

## Cloud Deployment Guides
- **100% Vercel-Only Deployment (Frontend + NestJS API + Free Neon Postgres):** [`docs/VERCEL_ONLY_DEPLOYMENT.md`](./docs/VERCEL_ONLY_DEPLOYMENT.md)
- **GitHub + Render + Vercel Deployment:** [`docs/GITHUB_VERCEL_RENDER_DEPLOYMENT.md`](./docs/GITHUB_VERCEL_RENDER_DEPLOYMENT.md)
- **Production Security Checklist & Backup/Restore:** [`docs/PRODUCTION_SECURITY_CHECKLIST.md`](./docs/PRODUCTION_SECURITY_CHECKLIST.md) · [`docs/BACKUP_AND_RECOVERY.md`](./docs/BACKUP_AND_RECOVERY.md)

---

## Honest Implementation Status & Evidence

| Area | Status | Evidence |
|---|---|---|
| Core Platform, 62-Table PostgreSQL Schema, RBAC, Territory & Case ACL | **IMPLEMENTED & TESTED** | `43/43 PASSED` (`tests/security/run-security-tests.mjs`) |
| 14 Official Nigerian Federal & State Statutes + Penalties (`PUBLISHED_VERIFIED`) | **IMPLEMENTED & TESTED** | `scripts/ingest-nigeria-official-statutes.mjs` (`100% VERIFIED_GROUNDED`) |
| Child Protection & Safe Referral Module (`/child-protection`) + `<5` Impact Privacy | **IMPLEMENTED & TESTED** | Hard `403` ACL verified; `humanEscalatedAt` verified |
| Multi-AI Failover (4 Providers) + Outbound PII Redaction | **IMPLEMENTED & TESTED** | Requires live API key in Master Admin for live inference |
| Offline Voice (6 Providers), Zero-Data USSD (`*384*123#`), SMS & Audio PWA | **IMPLEMENTED & TESTED** | Webhook & simulator verified; requires telecom shortcode/DID for public dial-in |
| Real Pilot Deployment, Partner MOUs & External Legal Endorsements | **PLANNED / HUMAN VALIDATION** | Explicitly separated in [`docs/UNICEF_PILOT_AND_EVIDENCE.md`](./docs/UNICEF_PILOT_AND_EVIDENCE.md) — zero fabricated metrics |

---

## UNICEF Venture Fund & Governance Documentation

| Category | Documents |
|---|---|
| **UNICEF Venture Fund Package** | [Project Overview](./docs/UNICEF_PROJECT_OVERVIEW.md) · [Executive Summary](./docs/UNICEF_EXECUTIVE_SUMMARY.md) · [Problem & Solution](./docs/UNICEF_PROBLEM_AND_SOLUTION.md) · [Technical Innovation](./docs/UNICEF_TECHNICAL_INNOVATION.md) · [Child Impact](./docs/UNICEF_CHILD_IMPACT.md) · [Open-Source Commitment](./docs/UNICEF_OPEN_SOURCE_COMMITMENT.md) · [Pilot & Evidence](./docs/UNICEF_PILOT_AND_EVIDENCE.md) · [Monitoring & Evaluation](./docs/UNICEF_MONITORING_AND_EVALUATION.md) · [Risk & Safeguarding](./docs/UNICEF_RISK_AND_SAFEGUARDING.md) · [Implementation Roadmap](./docs/UNICEF_IMPLEMENTATION_ROADMAP.md) · [Budget Justification](./docs/UNICEF_BUDGET_JUSTIFICATION.md) · [Application Readiness](./docs/UNICEF_APPLICATION_READINESS.md) |
| **Child Safeguarding & Privacy** | [Child Safeguarding Policy](./docs/CHILD_SAFEGUARDING_POLICY.md) · [Child Data Protection](./docs/CHILD_DATA_PROTECTION.md) · [Safe Referral Workflow](./docs/SAFE_REFERRAL_WORKFLOW.md) · [Human Escalation Policy](./docs/HUMAN_ESCALATION_POLICY.md) · [Impact Measurement Framework](./docs/IMPACT_MEASUREMENT_FRAMEWORK.md) |
| **Security & Open-Source Governance** | [Security Architecture](./docs/SECURITY_ARCHITECTURE.md) · [Security Test Report](./docs/SECURITY_TEST_REPORT.md) · [DPG Standard Checklist](./docs/DPG_STANDARD_CHECKLIST.md) · [Open-Source Strategy](./docs/OPEN_SOURCE_STRATEGY.md) · [Third-Party Licences](./docs/THIRD_PARTY_LICENCES.md) · [SECURITY.md](./SECURITY.md) · [CONTRIBUTING.md](./CONTRIBUTING.md) · [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) |

---

## Safety & Legal Disclaimer

JusticeLine Africa provides verified legal information and safe referral pathways — it is **not a licensed law firm** and **not a substitute for local emergency services**. In immediate physical danger in Nigeria, dial **112** or contact local emergency responders immediately.
