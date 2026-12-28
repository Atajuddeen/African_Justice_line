# JusticeLine Africa — Privacy & Data Handling

- **Public vs. Private Separation**: Public legal sources and verified lawyer directory entries are strictly separated from private citizen identities, case files, and messages.
- **Private Lawyer Contact Protection**: Lawyer private telephone numbers are never returned in public directory responses.
- **PII Minimisation for External AI**: Only the user's legal question and jurisdiction context are sent to Groq — never full case files, passwords, or private phone numbers.
- **Safe Notifications**: In-app notifications contain only neutral alerts (e.g., "New Protected Case Message on case JL-NG-2026-000001") and never expose sensitive legal facts or safeguarding details.
- **Safeguarding & Confidentiality**: `safeguarding_records.autoReportingBlocked` defaults to `true` (never auto-reports to authorities unless legally required), and UI discloses that absolute confidentiality cannot be promised in all statutory circumstances.
