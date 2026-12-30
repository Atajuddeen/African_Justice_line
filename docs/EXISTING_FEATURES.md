# JusticeLine Africa — Existing Features Inventory (Pre-Upgrade Baseline)

All features below were verified working and tested (`24/24` passing tests) prior to the UNICEF Venture Fund Readiness Upgrade and are **100% preserved**:

1. **Authentication & Access Control**: Email/phone registration, scrypt password hashing, JWT auth, RFC 6238 TOTP MFA, password reset, 24 configurable roles, 43 permissions, deny-by-default `JwtRbacGuard`, anti-privilege-escalation checks.
2. **Multi-Country Administrative Hierarchy**: Configurable `Country → State/Province → LGA/District → City` levels seeded for Nigeria (Katsina State, Katsina LGA, Daura LGA, Katsina City, Lagos State, Ikeja) and Ghana (Greater Accra), with recursive server-side territory enforcement.
3. **Legal Source Registry & 13-Stage Verification**: Constitutions, Acts, State Laws, Regulations, Court Cases, Citations, versioning, independent Legal Review Officer approval, dual approval for high-impact statutes, Country Admin bypass prevention.
4. **AI Legal Assistant & Rights Engine**: Groq API integration (reads live encrypted key from Master Admin or `.env`), local legal-source retrieval, 7-point institutional power analyser (Police, FRSC, Immigration, etc.), FRSC/Traffic incident capture, English-centred legal translation.
5. **Citizen Cases & Encrypted Evidence**: Unique `JL-{ISO}-{YEAR}-{SEQ}` references, strict Case-Level ACL + `case_access_logs`, AES-256-GCM encryption at rest (local vault + real AWS SigV4 S3 support), 5-minute HMAC expiring download links, serious-case human-review closure guard, secure case recovery challenge, protected messaging.
6. **Lawyer Network & Referrals**: Lawyer applications (`JL-LAW-XXXXXX`), verification workflow, hierarchical matching (`LOCAL → STATE → COUNTRY → INTERNATIONAL`), consent-gated referrals, lawyer accept/decline, post-service reviews, independent complaint reviews.
7. **Twilio Programmable Voice & Local Call Simulator**: HMAC-SHA1 `X-Twilio-Signature` validation, isolated call sessions, concurrency cap, recording OFF by default, clearly labelled Local Call Simulator.
8. **Master Admin Control Center**: Encrypted manual configuration for Groq, Twilio, S3 Storage, Translation/Speech, SMTP Email, and SMS Gateway + 24 platform settings + immutable Audit Logs + role-based sidebar UI.
