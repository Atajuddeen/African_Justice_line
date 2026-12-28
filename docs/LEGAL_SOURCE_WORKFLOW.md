# JusticeLine Africa — Legal Source Verification Workflow

The approved PostgreSQL legal database is the **sole source of truth**. Groq AI is never treated as the law database.

## Mandatory 13-Stage Lifecycle

1. **Submission** (`SUBMITTED`) — Never auto-published.
2. **Authentication** — Official issuing authority & URL/gazette recorded.
3. **Official Source Verification** — Verified against official gazette/statute text.
4. **Commencement Verification** — Commencement & effective dates checked.
5. **Amendment Checking** — Linked in `legal_source_amendments`.
6. **Repeal Checking** — Repealed provisions flagged (`isRepealed`).
7. **Court Treatment Checking** — Linked in `legal_source_case_links`.
8. **Exact-Text Extraction** — Stored in `legal_source_versions` + `legal_source_sections` with SHA-256 checksum.
9. **Legal Research Officer Review** (`RESEARCH_REVIEW`) → transitions to `AWAITING_INDEPENDENT_APPROVAL`.
10. **Independent Legal Review Officer Approval** (`INDEPENDENT_APPROVAL`) — Submitter CANNOT approve; Country Admin CANNOT bypass.
11. **Dual Approval for High-Impact Sources** (`SECOND_APPROVAL`) — Requires a second distinct authorised approver (`highImpact = true`) before transitioning to `PUBLISHED_VERIFIED`.
12. **Version Preservation** — New versions preserve previous immutable versions with `effectiveTo` timestamps.
13. **Re-Verification Scheduling** — `nextReviewDate` set 180 days from publication.
