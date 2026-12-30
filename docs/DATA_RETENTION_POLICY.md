# JusticeLine Africa — Data Retention & Deletion Policy

| Data Category | Classification | Default Retention | Deletion / Archival Rule |
|---|---|---|---|
| Public Legal Sources & Versions | `PUBLIC` | Indefinite (versioned history) | Repealed laws archived as `REPEALED`, never deleted |
| General Citizen Cases & Evidence | `CONFIDENTIAL_USER` | Configurable per country (default 3 years post-closure) | Encrypted vault purged upon lawful user deletion request or retention expiry |
| Child Protection Cases | `HIGHLY_SENSITIVE_SAFEGUARDING` | 365 days (`retentionDeleteAfter`), extendable under safeguarding hold | Strictly restricted deletion audited in `child_safeguarding_access_logs` |
| Call Sessions & Events | `CONFIDENTIAL_USER` | 30-minute active expiry; metadata purged after 90 days | Calls are never recorded by default |
| Audit Logs & Case Access Logs | `INTERNAL_ADMIN` | Minimum 1,095 days (3 years) | Immutable; contains zero plaintext PII or secrets |
