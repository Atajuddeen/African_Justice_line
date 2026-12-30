# JusticeLine Africa — Safe Referral Workflow

1. **4-Tier Intake Triage**:
   - `GENERAL_INFO`: Age-appropriate rights & digital safety information.
   - `NON_URGENT_CONCERN`: Logged for review and trusted-adult / counselling referral.
   - `SERIOUS_SAFEGUARDING`: Immediate human escalation timestamp + `HUMAN_REVIEW` queue.
   - `IMMEDIATE_DANGER`: Emergency services warning (`112`) + immediate human escalation timestamp.
2. **Verified Destination Only**: `POST /api/v1/child-protection/cases/:id/refer` strictly blocks referral to any organisation whose `verificationStatus !== 'VERIFIED'`.
3. **Consent / Safeguarding Basis**: No sensitive report is transmitted automatically to third parties without an approved `USER_CONSENT`, `GUARDIAN_CONSENT`, or documented `SAFEGUARDING_OBLIGATION`.
4. **Follow-Up & Closure**: Safeguarding Officers track `referralStatus`, `followUpStatus`, and `resolutionStatus` (`RESOLVED_AFTER_HUMAN_REVIEW`) with immutable `child_safeguarding_events`.
