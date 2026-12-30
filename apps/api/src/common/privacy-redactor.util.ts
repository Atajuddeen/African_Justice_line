/**
 * Automatic Outbound PII & Child-Identity Redaction Engine.
 * Strips phone numbers, emails, national IDs, and identifying labels BEFORE any text
 * is transmitted to external AI providers (Groq, Gemini, OpenAI, Anthropic).
 */
export function redactOutboundPii(input: string): {
  redactedText: string;
  redactionCount: number;
  redactedTypes: string[];
} {
  let text = input;
  let count = 0;
  const types = new Set<string>();

  const patterns: Array<{ type: string; regex: RegExp; replacement: string }> = [
    {
      type: 'EMAIL',
      regex: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g,
      replacement: '[REDACTED_EMAIL]',
    },
    {
      type: 'PHONE',
      regex: /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3,4}\)?[\s-]?)?\d{3,4}[\s-]?\d{4}\b/g,
      replacement: '[REDACTED_PHONE]',
    },
    {
      type: 'NATIONAL_ID_OR_ACCOUNT',
      regex: /\b\d{10,16}\b/g,
      replacement: '[REDACTED_ID_NUMBER]',
    },
    {
      type: 'NAMED_CHILD_OR_PERSON',
      regex: /\b(?:my name is|child(?:'s)? name is|called)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/gi,
      replacement: '$0'.includes('name') ? '[REDACTED_IDENTITY]' : '[REDACTED_IDENTITY]',
    },
  ];

  for (const p of patterns) {
    text = text.replace(p.regex, () => {
      count += 1;
      types.add(p.type);
      return p.replacement;
    });
  }

  return {
    redactedText: text,
    redactionCount: count,
    redactedTypes: Array.from(types),
  };
}

/**
 * Computes a transparent Citation Grounding Score (0-100) based on whether retrieved
 * sources are verified official laws vs unverified test data vs empty.
 */
export function computeCitationGroundingScore(
  sources: Array<{ status: string; matchedSections: string[] }>,
): { scorePct: number; label: 'VERIFIED_GROUNDED' | 'PARTIAL_UNVERIFIED_TEST' | 'UNGROUNDED_HUMAN_REQUIRED' } {
  if (!sources || sources.length === 0) {
    return { scorePct: 0, label: 'UNGROUNDED_HUMAN_REQUIRED' };
  }
  const verifiedCount = sources.filter((s) => s.status === 'PUBLISHED_VERIFIED').length;
  if (verifiedCount > 0) {
    const pct = Math.min(100, Math.round((verifiedCount / sources.length) * 100));
    return { scorePct: pct, label: 'VERIFIED_GROUNDED' };
  }
  return { scorePct: 25, label: 'PARTIAL_UNVERIFIED_TEST' };
}
