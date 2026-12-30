# JusticeLine Africa — Problem and Solution

## Problem
Across Nigeria and many African jurisdictions, ordinary citizens, young people, families, and detainees face severe barriers to understanding their legal rights, verifying lawful public-agency procedures, and reaching qualified legal aid or child-protection services. Generic AI chatbots frequently hallucinate laws, ignore federal/state jurisdictional differences, lack local languages, and pose serious risks when handling child safeguarding concerns.

## Solution (Implemented Locally)
- **Verified Legal Database First:** Legal sources are stored in PostgreSQL and require independent Legal Review Officer approval (plus dual approval for high-impact statutes) before becoming authoritative.
- **Grounded AI + Honest Uncertainty:** Groq-powered RAG retrieves stored sources, cites jurisdiction/section/status, and explicitly discloses uncertainty or unconfigured provider state without fabricating statutes or penalties.
- **Dedicated Child Protection & Safe Referral:** Isolates `HIGHLY_SENSITIVE_SAFEGUARDING` cases from general dashboards, enforces emergency warnings (`112`), escalates serious/immediate concerns to human Safeguarding Officers, and refers only to verified child-protection organisations.
- **Multi-Country & Low-Bandwidth Ready:** Configurable `Country → State/Province → LGA/District → City` hierarchy with a Country Onboarding Verification Gate and voice/telephone architecture (Twilio + Local Simulator).
