# JusticeLine Africa — AI Orchestration & Guardrails

- **Primary Reasoning Provider**: Groq API (`GROQ_API_KEY`, default model `llama-3.3-70b-versatile`).
- **Source Grounding**: Every `/api/v1/ai/assist` and `/api/v1/ai/rights-powers` call queries the local PostgreSQL `legal_sources` / `legal_source_sections` tables BEFORE invoking Groq.
- **Unconfigured Transparency**: When `GROQ_API_KEY` is blank, the API returns `providerStatus: "UNCONFIGURED_PROVIDER"`, never fabricates AI prose, and still returns grounded local database matches and urgency assessment.
- **Structured Output Contract**: Every response returns `jurisdiction`, `applicableDate`, `factsAssumed`, `verifiedSources`, `explanation`, `conditions`, `exceptions`, `uncertainty`, `nextSteps`, `humanReviewRecommended`, and `urgencyAssessment`.
- **Hard Guardrails**:
  - AI is not a licensed lawyer and never claims to represent a user.
  - Never invents laws, citations, courts, judges, or penalty amounts.
  - Minimises personal data sent to external AI endpoints.
  - Automatically flags detention/violence/abuse/extortion keywords as `HIGH` or `EMERGENCY` for human escalation.
