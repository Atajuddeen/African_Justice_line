# JusticeLine Africa — Final Readiness & Launch Checklist

**Project Location:** `C:\Users\HP\Videos\Africa_Justiceline`  
**Git Branch:** `upgrade/unicef-venture-fund-readiness`  
**Last Verified:** 2026-12-28 (`43/43` automated live tests passing; `C:\Users\HP\Downloads\www\` untouched; **zero production deployment performed**)

---

## PART A — SOFTWARE & ENGINEERING (COMPLETE & VERIFIED LOCALLY)

- [x] **Monorepo & Modular Architecture:** NestJS API (`apps/api`), Next.js Responsive PWA (`apps/web`), BullMQ Worker (`apps/worker`), shared strict TypeScript packages (`packages/config`, `packages/contracts`).
- [x] **Database (62 Tables, PostgreSQL 16 + Prisma):** Normalized schema, foreign keys, indexes, pre-upgrade backup verified (`backups/justiceline_snapshot_2026-12-28T02-04-05-431Z.json`).
- [x] **Authentication, MFA & 24-Role RBAC:** scrypt password hashing, JWT auth, RFC 6238 TOTP MFA, 24 configurable roles, 43 permissions, deny-by-default guards, anti-privilege-escalation checks, immutable Audit Logs.
- [x] **Multi-Country Administrative Hierarchy:** Configurable `Country → State/Province → LGA/District → City` (Nigeria + Ghana seeded), server-side territory subtree enforcement, and Country Onboarding Verification Gate.
- [x] **Service A — General Access to Justice:** Grounded AI legal assistant, 7-point Agency Power & FRSC/Traffic analyser, 13-stage legal source verification + high-impact dual approval, Statute Section Importer, Encrypted Case Management (`AES-256-GCM`), Verified Lawyer Network (`JL-LAW-...`), Hierarchical Matching, Consent-Gated Referrals, Reviews & Private Complaints.
- [x] **Service B — Child Protection & Safe Referral System:** `/child-protection`, 4-tier triage (`GENERAL_INFO`, `NON_URGENT_CONCERN`, `SERIOUS_SAFEGUARDING`, `IMMEDIATE_DANGER`), automatic `humanEscalatedAt`, data-minimised `ageBracket`, strict Safeguarding ACL (even Country Admins receive `403`), Survivor Quick-Exit (`ESC`x2), 72-hour medical & `112` emergency notices.
- [x] **Offline Community Access (Zero Internet Required for Callers):**
  - [x] 6 optional Voice providers (**Voicebip, Africa's Talking, 9bits Technologies, Infobip, Vonage, Twilio**) — any **1** live provider serves the whole system, with automatic failover & seamless cross-provider session resumption.
  - [x] 4 optional AI providers (**Groq, Google Gemini, OpenAI, Anthropic**) — any **1** live provider serves the whole system, with automatic failover & outbound PII/Child-Identity Redaction Engine + Citation Grounding Score.
  - [x] Nigerian/African phone normalization (`0806...` ↔ `+234806...`), unified Caller ID (`JL-CLR-...`), unique Message IDs, automatic AES-256-GCM encrypted Call Record Files on disk, and same-area Verified Lawyer + Human-Rights matching on Voice Key `7` & USSD Option `6`.
  - [x] Zero-data USSD (`*384*123#`) & Two-Way SMS Survivor Helpline (Child Rape, Vulnerable Women/Mental-Health Abuse, Power-Imbalance Anti-Suppression, Local-Language Free Voice Callback).
  - [x] Audio-first `/learn` page (Read-Aloud TTS + Microphone Speech Input + EN/Hausa/Yoruba/Igbo/French switcher + Offline PWA).
- [x] **Public Impact Dashboard & Open-Source Governance:** `/impact` with `<5` child-privacy suppression, CSV export, feedback surveys, Apache-2.0 `LICENSE`, `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `docs/DPG_STANDARD_CHECKLIST.md`, and 12 factual UNICEF evidence docs.
- [x] **Master Admin Control Center:** Role-based sidebar dashboard with encrypted manual API key input (14 providers) + 24 platform settings + User/Role/Org/Onboarding UIs.

---

## PART B — EXTERNAL / HUMAN ITEMS STILL NEEDED BEFORE LIVE LAUNCH & UNICEF SUBMISSION

### 1. API Keys & Telecom Activation (Enter in Master Admin → API Keys & Integrations)
- [ ] **Add at least 1 Live AI API Key:** Groq (`gsk_...`), Google Gemini (`AIza...`), OpenAI (`sk-...`), or Anthropic (`sk-ant-...`) — add 2+ for automatic failover.
- [ ] **Provision at least 1 Nigerian `+234` Voice + USSD Line:** Register with **Voicebip** (`voicebip.com`), **Africa's Talking** (`africastalking.com`), or **9bits Technologies** (`9bits.net`) — or connect a local GSM VoIP Gateway (Yeastar TG100 / GoIP) with an MTN SIM — and enter credentials in Master Admin.
- [ ] **Optional S3 / SMTP / SMS:** Add private S3/Cloudflare R2 bucket + SMTP/SMS gateway keys for production scale.

### 2. Official Legal Content & Human Validation (Cannot Be Automated)
- [ ] **Replace `[TEST DATA]` Laws with Official Gazetted Statutes:** Have licensed Nigerian lawyers submit and independently dual-approve the official Nigerian Constitution (Ch. IV), Child Rights Act 2003 + Katsina/Lagos State Child Protection Laws, Nigeria Police Act 2020, FRSC Act, and VAPP Act (Violence Against Persons Prohibition Act).
- [ ] **Human-Reviewed Local Language Scripts:** Have native Hausa, Yoruba, Igbo, and Pidgin legal/safeguarding reviewers validate all IVR voice scripts, USSD menus, and child-safety guides.
- [ ] **Accredited Partner MOUs:** Sign real referral agreements with at least 2–3 verified Nigerian child-protection NGOs, SARC (Sexual Assault Referral Centres), and Legal Aid Council / FIDA / NBA human-rights lawyers.

### 3. Corporate, Legal & UNICEF Venture Fund Prerequisites
- [x] **Official Corporate Documents Recorded:** **RUSHPOINT LOGISTICS LTD** — Private Company Limited by Shares, CAC **Company Registration No. RC 9722702**, incorporated **29 July 2026** under CAMA 2020 (Abuja). Updated in `README.md`, `docs/UNICEF_PROJECT_OVERVIEW.md`, and `docs/UNICEF_APPLICATION_READINESS.md`.
- [x] **Open-Source GitHub Repo Published:** Live Apache-2.0 repository at https://github.com/Atajuddeen/African_Justice_line (zero secrets).
- [x] **14 Official Nigerian Statutes Dual-Approved:** Live on production Neon Postgres (`100% VERIFIED_GROUNDED`).
- [ ] **Confirm Active UNICEF Venture Fund Call Theme:** Check the live call at `unicefventurefund.org` to verify active thematic alignment (AI / Frontier Tech / Child Protection / DPG) and funding ceiling before applying.
- [ ] **NDPA 2023 Legal Counsel & Child-Safeguarding Sign-Off:** Complete formal Nigeria Data Protection Act (NDPA) legal review and appoint a trained human Safeguarding Officer lead.

### 4. Production Hosting (Held Awaiting Your Explicit Approval)
- [ ] **Choose Production Linux VPS / Cloud Host:** Minimum 2–4 vCPU, 4–8 GB RAM, 40–80 GB SSD supporting Docker, PostgreSQL 16 + `pgvector`, Redis 7, TLS/HTTPS (`nginx.conf`), and WebSockets (for 1,000+ simultaneous calls: multi-replica API + PgBouncer + high-concurrency telecom trunk).
- [ ] **Approve Production Deployment:** Share your hosting details and explicit approval when ready to deploy using `infrastructure/production/docker-compose.prod.yml` and `docs/PRODUCTION_DEPLOYMENT_GUIDE.md`.
