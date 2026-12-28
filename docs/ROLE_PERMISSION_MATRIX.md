# JusticeLine Africa — Role & Permission Matrix

All 24 required roles are seeded into `roles` with explicit `hierarchyRank` (lower = higher authority) and MFA flags. Access is **deny-by-default** on every protected backend endpoint.

| # | Role Code | Category | Rank | MFA Recommended | Core Scope |
|---|---|---|---|---|---|
| 1 | `GLOBAL_SUPER_ADMIN` | GLOBAL | 1 | Yes | All countries, roles, settings, global audit logs |
| 2 | `GLOBAL_OPERATIONS_MANAGER` | GLOBAL | 2 | Yes | Global monitoring, health, reports |
| 3 | `TECHNICAL_ADMIN` | GLOBAL | 3 | Yes | System settings, provider health, global audit |
| 4 | `COUNTRY_ADMIN` | TERRITORY | 10 | Yes | Assigned country divisions, subordinate admins, country dashboard (cannot bypass legal review or access other countries) |
| 5 | `STATE_ADMIN` | TERRITORY | 20 | Yes | Assigned state/province & descendants only |
| 6 | `LGA_ADMIN` | TERRITORY | 30 | Yes | Assigned LGA/district & descendants only |
| 7 | `CITY_COORDINATOR` | TERRITORY | 40 | No | Assigned city/municipality only |
| 8 | `LEGAL_RESEARCH_OFFICER` | LEGAL_OPS | 50 | No | Submit legal sources, research review stage |
| 9 | `LEGAL_REVIEW_OFFICER` | LEGAL_OPS | 45 | Yes | Independent legal-source approval (cannot approve own submission) |
| 10 | `LAWYER_VERIFICATION_OFFICER` | LEGAL_OPS | 45 | Yes | Verify lawyer identity, qualifications, registration, practice rights |
| 11 | `LAWYER_ONBOARDING_OFFICER` | LEGAL_OPS | 55 | No | Lawyer onboarding & network support |
| 12 | `LAWYER_NETWORK_MANAGER` | LEGAL_OPS | 50 | No | Manage lawyer network & referrals |
| 13 | `LEGAL_AID_COORDINATOR` | LEGAL_OPS | 55 | No | Coordinate legal aid referrals |
| 14 | `CASE_ASSIGNMENT_OFFICER` | LEGAL_OPS | 50 | No | Territory-scoped case assignment & referrals |
| 15 | `SAFEGUARDING_OFFICER` | LEGAL_OPS | 45 | Yes | Safeguarding records & serious case closure review |
| 16 | `EVIDENCE_SECURITY_OFFICER` | LEGAL_OPS | 45 | Yes | Evidence security & territory audit oversight |
| 17 | `CUSTOMER_SUPPORT_OFFICER` | LEGAL_OPS | 60 | No | Human support escalations, case recovery, messaging |
| 18 | `INDEPENDENT_COMPLAINT_REVIEWER` | LEGAL_OPS | 45 | Yes | Independent review of lawyer complaints & referral restrictions |
| 19 | `CITIZEN` | EXTERNAL | 100 | No | Own cases only, AI assist, encrypted uploads, messaging, complaints |
| 20 | `LAWYER` | EXTERNAL | 90 | No | Lawyer application, respond to referrals, assigned cases only |
| 21 | `LAW_STUDENT` | EXTERNAL | 95 | No | Legal research & AI assist |
| 22 | `LEGAL_RESEARCHER` | EXTERNAL | 90 | No | Legal research workbench & sessions |
| 23 | `ACADEMIC_RESEARCHER` | EXTERNAL | 90 | No | Legal research workbench & sessions |
| 24 | `INTERNATIONAL_LEGAL_EXPERT` | EXTERNAL | 85 | No | Cross-border research & specialist referrals |

## Mandatory Security Rules

- Lower administrators **cannot** assign roles with `hierarchyRank <= ownRank` (anti-escalation enforced server-side).
- Case references (`JL-NG-...`) and Lawyer IDs (`JL-LAW-...`) are identifiers only, never authentication.
- Serious cases cannot be closed without verified human officer review.
