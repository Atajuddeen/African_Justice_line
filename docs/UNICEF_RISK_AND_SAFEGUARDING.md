# JusticeLine Africa — Risk Register & Safeguarding Controls

| Risk | Severity | Technical & Operational Mitigation |
|---|---|---|
| AI hallucinating laws or penalties | High | Local verified legal database is sole source of truth; dual approval for high-impact laws; explicit uncertainty & unconfigured disclosure |
| Unauthorised access to child-protection case | Critical | Strict Safeguarding ACL blocks Country Admins, other Citizens, and Lawyers (`403`); dedicated `child_safeguarding_access_logs` |
| Child re-identification via public statistics | High | Automatic `<5` k-anonymity suppression on `/api/v1/impact/public`; zero child PII/photos collected |
| Misuse of platform during physical emergency | Critical | Prominent non-emergency warnings (`112`) on `/child-protection` and reporting forms; immediate human escalation timestamps |
| Unverified lawyer or NGO receiving referrals | High | Both lawyers and organisations start `PENDING_VERIFICATION`; referral endpoints reject unverified destinations (`400`) |
| Mistranslation of Hausa/local legal terms | Medium | Human-reviewed translation requirement for child/legal content; explicit non-certified machine translation disclaimer |
