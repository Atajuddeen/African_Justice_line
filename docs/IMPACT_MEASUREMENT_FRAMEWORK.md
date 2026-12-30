# JusticeLine Africa — Impact Measurement Framework

## Principles
1. **Zero Invented Results**: Every metric on `/impact` (`/api/v1/impact/public`) and `/api/v1/impact/internal` is computed directly from PostgreSQL tables.
2. **Test-Data Transparency**: Whenever `isTestAccount` records exist, the API and UI display an explicit `DEVELOPMENT / TEST ENVIRONMENT` warning so development counts are never mistaken for real pilot impact.
3. **Child Privacy Protection**: All public child-protection counters enforce a k-anonymity threshold (`k = 5`), suppressing counts `1–4` to `"<5 (suppressed for child privacy)"`.

## Core Indicators & Calculation
- **Total Users**: `COUNT(users)`
- **Countries Operational Approved**: `COUNT(country_onboarding_checklists WHERE operationalApproved = true)`
- **Verified Legal Sources**: `COUNT(legal_sources WHERE status = 'PUBLISHED_VERIFIED')`
- **Referral Acceptance Rate**: `ROUND((acceptedReferrals / totalReferrals) * 100)`
- **User Understanding & Satisfaction**: `AVG(understandingScore)`, `AVG(satisfactionScore)` from `user_feedback_surveys` (1–5 scale)
- **Child Protection Safe Reports / Human Escalations / Completed Follow-Ups**: Aggregated from `child_protection_cases` with `<5` public suppression.
- **Approved Reporting Export**: `GET /api/v1/impact/export` outputs aggregated CSV (zero child PII).
