# JusticeLine Africa — Technical Innovation

1. **Governance-Enforced Legal RAG:** Unlike unconstrained LLM wrappers, legal sources cannot enter the authoritative pool without multi-stage independent human verification (`RESEARCH_REVIEW` → `INDEPENDENT_APPROVAL` → `SECOND_APPROVAL` for high-impact laws).
2. **4-Tier Data Classification & Child-Safeguarding Isolation:** Programmatic enforcement separates `PUBLIC`, `INTERNAL_ADMIN`, `CONFIDENTIAL_USER`, and `HIGHLY_SENSITIVE_SAFEGUARDING` data — even a Country Administrator receives `HTTP 403` when attempting to read a child-protection case, and every access/denial is logged in `child_safeguarding_access_logs`.
3. **k-Anonymity Public Impact Telemetry:** Real PostgreSQL aggregations with automatic `<5` suppression on public child-protection counters, ensuring transparency without risking child re-identification.
4. **Master Admin Encrypted Provider Abstraction:** AES-256-GCM encrypted runtime configuration for Groq AI, Twilio Voice, AWS SigV4 S3 storage, Translation/Speech, SMTP, and SMS so local deployments and future African country hosts can swap providers without code rewrites or exposing secrets.
