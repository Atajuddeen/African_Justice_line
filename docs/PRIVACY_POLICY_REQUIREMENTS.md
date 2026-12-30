# JusticeLine Africa — Privacy Policy Requirements, Data Retention & Impact Framework

## Privacy & Regulatory Alignment (NDPA / Regional Law)
- **Compliance Honesty**: JusticeLine Africa implements technical privacy-by-design controls (data minimisation, AES-256-GCM encryption, consent capture, k-anonymity suppression, audit trails). Full legal compliance with Nigeria's **Nigeria Data Protection Act (NDPA 2023)** and other African countries' data-protection statutes requires formal legal counsel review, DPO appointment, and country-specific privacy notices prior to public production launch.
- **Data Retention**:
  - General cases: retained per country legal-aid policy with user deletion/export workflows.
  - Child-protection cases: explicit `retentionDeleteAfter` field (default 365 days unless lawful safeguarding hold applies).
  - Call sessions: auto-expired by `apps/worker` after 30 minutes; recording OFF by default.
  - Audit logs: minimum 1,095 days retention (configurable in Master Admin).
