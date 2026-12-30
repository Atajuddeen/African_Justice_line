# JusticeLine Africa — Child Data Protection Standard

1. **Data Minimisation**: Collects `ageBracket` (`UNDER_13`, `13_TO_15`, `16_TO_17`, `ADULT_ON_BEHALF`) rather than full dates of birth, home addresses, or child photographs.
2. **Zero Public Exposure**: No child identity, photo, personal detail, or individual case record is ever returned by any public endpoint or dashboard.
3. **k-Anonymity Privacy Threshold**: On `/api/v1/impact/public` and `/impact`, any child-protection aggregate count between `1` and `4` is automatically suppressed to `"<5 (suppressed for child privacy)"`.
4. **Zero Sensitive Logging**: `audit_logs` records only opaque references (`safeguardingReference`, `triageLevel`) — never child summaries or personal details.
5. **Retention & Deletion**: Every `ChildProtectionCase` receives an explicit `retentionDeleteAfter` timestamp (default 365 days unless extended by lawful safeguarding hold).
6. **Confidentiality Honesty**: Users are clearly informed that absolute confidentiality cannot be promised where an applicable safeguarding obligation requires human protective intervention.
