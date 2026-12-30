# JusticeLine Africa — Monitoring & Evaluation (M&E)

Implemented in `apps/api/src/modules/impact/` and `/impact`:
- Real-time PostgreSQL aggregations for users, configured vs operationally verified countries, verified legal sources, AI legal interactions, verified lawyers & organisations, referral acceptance rate, and 1–5 user understanding/satisfaction surveys.
- Strict `<5` k-anonymity suppression on all public child-protection counters.
- Authorised internal CSV export (`GET /api/v1/impact/export`) for donor/board reporting without exposing child PII.
- Explicit `DEVELOPMENT / TEST ENVIRONMENT` labelling whenever test accounts exist.
