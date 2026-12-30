# JusticeLine Africa — UNICEF / DPGA Digital Public Goods (DPG) 9-Indicator Checklist

| # | DPG Standard Indicator | JusticeLine Africa Implementation | Status |
|---|---|---|---|
| **1** | **Relevance to UN SDGs** | Directly advances **SDG 5** (Gender Equality — eliminating sexual violence, child rape & GBV), **SDG 16.2** (End abuse & exploitation of children), and **SDG 16.3** (Equal access to justice for all regardless of poverty). | **ALIGNED** |
| **2** | **Approved Open-Source Licence** | Licensed under **Apache License 2.0** (`LICENSE`), OSI-approved with explicit patent grant; all core dependencies audited (`docs/THIRD_PARTY_LICENCES.md`). | **COMPLETE** |
| **3** | **Clear Ownership** | Copyright attributed to RushPoint Logistics / JusticeLine Africa Contributors; `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md` included. | **COMPLETE** |
| **4** | **Platform Independence / Zero Vendor Lock-In** | Provider-agnostic architecture: any 1 of **4 AI APIs** (Groq, Gemini, OpenAI, Anthropic) + any 1 of **6 Voice APIs** (Voicebip, Africa's Talking, 9bits, Infobip, Vonage, Twilio) + standard PostgreSQL/Redis/S3 + USSD/SMS. | **COMPLETE** |
| **5** | **Complete Documentation** | 35+ architecture, security, safeguarding, local dev, deployment, API (Swagger), and UNICEF evidence documents in `docs/`. | **COMPLETE** |
| **6** | **Mechanism for Extracting Data** | Full PostgreSQL `backup-db.mjs`, aggregated CSV impact export (`/api/v1/impact/export`), and decrypted Call Record JSON export (`/api/v1/voice/sessions/:id/record`). | **COMPLETE** |
| **7** | **Adherence to Privacy & Applicable Laws** | Automatic outbound **PII & Child-Identity Redaction Engine** (`privacy-redactor.util.ts`), AES-256-GCM encryption at rest, 4-tier data classification, k-anonymity `<5` child suppression; formal NDPA counsel review scheduled pre-production. | **TECHNICAL CONTROLS COMPLETE** |
| **8** | **Adherence to Standards & Best Practices** | OpenAPI/Swagger, RFC 6238 TOTP MFA, AWS SigV4 S3, TwiML/NCCO/USSD/PWA standards, 40+ automated security & negative tests. | **COMPLETE** |
| **9** | **Do No Harm by Design (Child Safeguarding)** | Dedicated Service B Child Protection module, hard AI non-investigation guardrails, survivor Quick Exit (`ESC`x2), `112` & 72-hour medical care warnings, power-imbalance anti-suppression escalation, Country Admin `403` isolation on child cases. | **COMPLETE** |
