# JusticeLine Africa — Child Safeguarding Policy

## 1. Purpose & Scope
Governs **Service B: JusticeLine Child Protection & Safe Referral System** across all countries, staff, volunteers, and technical components.

## 2. Hard AI Boundaries
- JusticeLine AI **MUST NEVER** independently investigate child abuse allegations, determine guilt, confront alleged perpetrators, or make final safeguarding decisions.
- Every `SERIOUS_SAFEGUARDING` and `IMMEDIATE_DANGER` report automatically triggers `requiresHumanEscalation = true`, records `humanEscalatedAt`, and routes to trained human `SAFEGUARDING_OFFICER` personnel.

## 3. Emergency Disclosure
JusticeLine Africa is **NOT** an emergency response service. Users are prominently warned on `/child-protection` and in the reporting UI to contact local emergency services (e.g., `112` in Nigeria) if a child is in immediate danger.

## 4. Access Isolation
Child-protection records (`HIGHLY_SENSITIVE_SAFEGUARDING`) are accessible **ONLY** to the submitting reporter, authorised `SAFEGUARDING_OFFICER`, or `GLOBAL_SUPER_ADMIN`. Country Admins, State Admins, other Citizens, and unassigned Lawyers are strictly denied (`HTTP 403`), and every access or denial is logged in `child_safeguarding_access_logs`.
