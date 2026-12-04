import { z } from "zod";

export const AnalyzeRequestSchema = z.object({
  input: z
    .string()
    .trim()
    .min(3, "Please enter at least 3 characters.")
    .max(4000, "Input must be 4000 characters or fewer."),
  scenario: z.string().trim().max(100).optional(),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

export const RawAnalysisSchema = z.object({
  title: z.string().trim().min(1),
  summary: z.string().trim().min(1),
  keyPoints: z.array(z.string().trim().min(1)).min(1).max(8),
  confidence: z.number().min(0).max(1),
  evidenceRefs: z.array(z.string().trim().min(1)).max(8),
  nextActions: z.array(z.string().trim().min(1)).min(1).max(8),
});

export type RawAnalysis = z.infer<typeof RawAnalysisSchema>;

export const DeterministicChecksSchema = z.object({
  schemaValidated: z.boolean(),
  inputLength: z.number().int().nonnegative(),
  detectedCurrencies: z.array(z.string()),
  hasMalaysianContext: z.boolean(),
  checkedAt: z.string(),
});

export const AnalysisResultSchema = RawAnalysisSchema.extend({
  deterministicChecks: DeterministicChecksSchema,
});

export type AnalysisResult = z.infer<typeof AnalysisResultSchema>;

export const ANALYSIS_RESPONSE_JSON_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "Short, clear title for the analysis." },
    summary: { type: "string", description: "Concise 1-2 sentence summary." },
    keyPoints: {
      type: "array",
      items: { type: "string" },
      description: "Up to 5 concrete key findings.",
    },
    confidence: {
      type: "number",
      description: "Confidence score between 0.0 and 1.0.",
    },
    evidenceRefs: {
      type: "array",
      items: { type: "string" },
      description: "Exact phrases or evidence grounded in the user input.",
    },
    nextActions: {
      type: "array",
      items: { type: "string" },
      description: "Actionable next steps.",
    },
  },
  required: ["title", "summary", "keyPoints", "confidence", "evidenceRefs", "nextActions"],
} as const;

const CURRENCY_REGEX = /\b(?:RM|MYR|SGD|USD)\s?\d+(?:[.,]\d{1,2})?/gi;
const MALAYSIA_KEYWORDS = [
  "malaysia",
  "kl",
  "kuala lumpur",
  "apu",
  "bukit jalil",
  "jb",
  "johor",
  "penang",
  "rm",
  "myr",
  "tng",
  "duitnow",
  "shopee",
  "grab",
  "nasi",
];

function dedupeStrings(items: string[]): string[] {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

/**
 * Applies deterministic validation and enrichment on top of LLM output so
 * numerical/regex facts and schema invariants never rely on model guesswork.
 */
export function applyDeterministicRules(raw: RawAnalysis, rawInput: string): AnalysisResult {
  const normalizedInput = rawInput.toLowerCase();
  const detectedCurrencies = dedupeStrings(rawInput.match(CURRENCY_REGEX) ?? []);
  const hasMalaysianContext = MALAYSIA_KEYWORDS.some((kw) => normalizedInput.includes(kw));

  const clampedConfidence = Math.min(1, Math.max(0, Number(raw.confidence.toFixed(2))));

  return AnalysisResultSchema.parse({
    title: raw.title,
    summary: raw.summary,
    keyPoints: dedupeStrings(raw.keyPoints).slice(0, 6),
    confidence: clampedConfidence,
    evidenceRefs: dedupeStrings(raw.evidenceRefs).slice(0, 6),
    nextActions: dedupeStrings(raw.nextActions).slice(0, 6),
    deterministicChecks: {
      schemaValidated: true,
      inputLength: rawInput.trim().length,
      detectedCurrencies,
      hasMalaysianContext,
      checkedAt: new Date().toISOString(),
    },
  });
}
