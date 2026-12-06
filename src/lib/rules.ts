import { z } from "zod";

function relativeDateKL(offsetDays: number, base: Date = new Date()): string {
  const shifted = new Date(base.getTime() + 8 * 60 * 60 * 1000 + offsetDays * 86400000);
  return shifted.toISOString().slice(0, 10);
}

export const AnalyzeModeSchema = z.enum([
  "general",
  "trip_draft",
  "chat_translate",
  "chat_summary",
  "report_assist",
]);

export type AnalyzeMode = z.infer<typeof AnalyzeModeSchema>;

export const AnalyzeRequestSchema = z.object({
  input: z
    .string()
    .trim()
    .min(3, "Please enter at least 3 characters.")
    .max(4000, "Input must be 4000 characters or fewer."),
  scenario: z.string().trim().max(100).optional(),
  mode: AnalyzeModeSchema.optional().default("general"),
  targetLanguage: z.enum(["en", "zh"]).optional(),
  evidenceItems: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        text: z.string().trim().min(1).max(1200),
      })
    )
    .max(10)
    .optional(),
});

export type AnalyzeRequest = z.infer<typeof AnalyzeRequestSchema>;

// 1. Legacy General Analysis Schema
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
    title: { type: "string" },
    summary: { type: "string" },
    keyPoints: { type: "array", items: { type: "string" } },
    confidence: { type: "number" },
    evidenceRefs: { type: "array", items: { type: "string" } },
    nextActions: { type: "array", items: { type: "string" } },
  },
  required: ["title", "summary", "keyPoints", "confidence", "evidenceRefs", "nextActions"],
} as const;

// 2. Trip AI Structured Draft Schema
export const TripDraftSchema = z.object({
  origin: z.string().trim(),
  pickup_point: z.string().trim(),
  destination: z.string().trim(),
  departure_date: z.string().trim(),
  preferred_time: z.string().trim(),
  time_window: z.number().int().min(0).max(120).nullable(),
  party_size: z.number().int().min(1).max(6).nullable(),
  small_bags: z.number().int().min(0).max(10).nullable(),
  large_bags: z.number().int().min(0).max(6).nullable(),
  accessibility_needs: z.boolean(),
  route_flexibility: z.enum(["same_route_only", "open_to_different_stops", "unspecified"]),
  missing_fields: z.array(z.string()),
  warnings: z.array(z.string()),
});
export type TripDraft = z.infer<typeof TripDraftSchema>;

export const TRIP_DRAFT_JSON_SCHEMA = {
  type: "object",
  properties: {
    origin: { type: "string" },
    pickup_point: { type: "string" },
    destination: { type: "string" },
    departure_date: { type: "string" },
    preferred_time: { type: "string" },
    time_window: { type: ["integer", "null"] },
    party_size: { type: ["integer", "null"] },
    small_bags: { type: ["integer", "null"] },
    large_bags: { type: ["integer", "null"] },
    accessibility_needs: { type: "boolean" },
    route_flexibility: {
      type: "string",
      enum: ["same_route_only", "open_to_different_stops", "unspecified"],
    },
    missing_fields: { type: "array", items: { type: "string" } },
    warnings: { type: "array", items: { type: "string" } },
  },
  required: [
    "origin",
    "pickup_point",
    "destination",
    "departure_date",
    "preferred_time",
    "time_window",
    "party_size",
    "small_bags",
    "large_bags",
    "accessibility_needs",
    "route_flexibility",
    "missing_fields",
    "warnings",
  ],
} as const;

// 3. Report AI Assist Schema
export const ReportAssistOutputSchema = z.object({
  category: z.enum([
    "scam_otp",
    "harassment",
    "hate_discrimination",
    "inappropriate_content",
    "spam",
    "impersonation",
    "privacy_leak",
    "trip_dispute",
    "other",
  ]),
  suggested_severity: z.enum(["Low", "Medium", "High", "Unknown"]),
  evidence_message_ids: z.array(z.string()),
  evidence_quotes: z.array(z.string()),
  reason: z.string().trim().min(1),
  missing_context: z.string().trim(),
  policy_reference: z.string().trim(),
});

export const REPORT_ASSIST_JSON_SCHEMA = {
  type: "object",
  properties: {
    category: {
      type: "string",
      enum: [
        "scam_otp",
        "harassment",
        "hate_discrimination",
        "inappropriate_content",
        "spam",
        "impersonation",
        "privacy_leak",
        "trip_dispute",
        "other",
      ],
    },
    suggested_severity: { type: "string", enum: ["Low", "Medium", "High", "Unknown"] },
    evidence_message_ids: { type: "array", items: { type: "string" } },
    evidence_quotes: { type: "array", items: { type: "string" } },
    reason: { type: "string" },
    missing_context: { type: "string" },
    policy_reference: { type: "string" },
  },
  required: [
    "category",
    "suggested_severity",
    "evidence_message_ids",
    "evidence_quotes",
    "reason",
    "missing_context",
    "policy_reference",
  ],
} as const;

// 4. Deterministic Helpers & Rule Fallbacks (Never guess missing fields!)
const CURRENCY_REGEX = /\b(?:RM|MYR|SGD|USD)\s?\d+(?:[.,]\d{1,2})?/gi;
const MALAYSIA_KEYWORDS = [
  "malaysia",
  "kl",
  "kuala lumpur",
  "apu",
  "bukit jalil",
  "sri petaling",
  "pavilion",
  "klia",
  "rm",
  "myr",
  "grab",
];

function dedupeStrings(items: string[]): string[] {
  return Array.from(new Set(items.map((item) => item.trim()).filter(Boolean)));
}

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

/**
 * Deterministic rule-based fallback extractor for Trip AI.
 * Strictly leaves unmentioned fields empty and lists them in missing_fields.
 */
export function buildRuleFallbackTripDraft(rawInput: string, now: Date = new Date()): TripDraft {
  const lower = rawInput.toLowerCase();

  let origin = "";
  let pickup_point = "";
  if (lower.includes("block c")) {
    origin = "APU Block C";
    pickup_point = "APU Block C Pickup Bay";
  } else if (lower.includes("block a")) {
    origin = "APU Block A";
    pickup_point = "APU Block A Atrium Bay";
  } else if (lower.includes("main gate")) {
    origin = "APU Main Gate";
    pickup_point = "APU Main Gate Drop-off";
  } else if (lower.includes("apu")) {
    origin = "APU · Bukit Jalil";
    pickup_point = "APU Block C Pickup Bay";
  }

  let destination = "";
  if (lower.includes("bukit jalil lrt") || lower.includes("lrt bukit jalil")) {
    destination = "Bukit Jalil LRT";
  } else if (lower.includes("pavilion")) {
    destination = "Pavilion Bukit Jalil";
  } else if (lower.includes("sri petaling")) {
    destination = "Sri Petaling LRT";
  } else if (lower.includes("klia")) {
    destination = "KLIA Terminal 1";
  }

  let departure_date = "";
  if (lower.includes("tomorrow") || lower.includes("明天")) {
    departure_date = relativeDateKL(1, now);
  } else if (lower.includes("today") || lower.includes("今天")) {
    departure_date = relativeDateKL(0, now);
  } else {
    const isoMatch = rawInput.match(/\b(\d{4}-\d{2}-\d{2})\b/);
    if (isoMatch) departure_date = isoMatch[1];
  }

  let preferred_time = "";
  const hhmm = rawInput.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  const ampm = rawInput.match(/\b(1[0-2]|0?[1-9])\s*(am|pm)\b/i);
  if (hhmm) {
    preferred_time = `${hhmm[1].padStart(2, "0")}:${hhmm[2]}`;
  } else if (ampm) {
    let hr = Number(ampm[1]);
    const meridiem = ampm[2].toLowerCase();
    if (meridiem === "pm" && hr < 12) hr += 12;
    if (meridiem === "am" && hr === 12) hr = 0;
    preferred_time = `${String(hr).padStart(2, "0")}:00`;
  }

  const windowMatch = rawInput.match(/(\d{1,2})\s*(?:min|minute|minutes|分钟)/i);
  const time_window = windowMatch ? Math.min(120, Math.max(5, Number(windowMatch[1]))) : null;

  const peopleMatch = rawInput.match(/(\d+)\s*(?:person|people|passenger|passengers|人)/i);
  const party_size = peopleMatch ? Math.min(6, Math.max(1, Number(peopleMatch[1]))) : null;

  const largeSuitcase = lower.includes("large suitcase") || lower.includes("big luggage") || lower.includes("大行李");
  const largeMatch = rawInput.match(/(\d+)\s*(?:large\s+(?:bag|bags|suitcase|luggage))/i);
  const large_bags = largeMatch ? Number(largeMatch[1]) : largeSuitcase ? 1 : null;

  const smallMatch = rawInput.match(/(\d+)\s*(?:small\s+(?:bag|bags|backpack))/i);
  const small_bags = smallMatch ? Number(smallMatch[1]) : null;

  const accessibility_needs =
    lower.includes("wheelchair") || lower.includes("step-free") || lower.includes("无障碍");

  const route_flexibility =
    lower.includes("different stop") || lower.includes("multi-stop") || lower.includes("灵活")
      ? "open_to_different_stops"
      : "unspecified";

  const missing_fields: string[] = [];
  if (!pickup_point) missing_fields.push("Exact vehicle pickup point (confirm ground bay)");
  if (!destination) missing_fields.push("Destination");
  if (!departure_date) missing_fields.push("Departure date (Asia/Kuala_Lumpur)");
  if (!preferred_time) missing_fields.push("Preferred departure time");
  if (party_size === null) missing_fields.push("Your party size");

  const warnings: string[] = [];
  if (large_bags && large_bags > 0) {
    warnings.push("Large luggage declared — confirm trunk capacity in Grab before booking.");
  }
  if (accessibility_needs) {
    warnings.push("Step-free pickup bay does not guarantee a wheelchair-accessible vehicle in Grab.");
  }

  return TripDraftSchema.parse({
    origin,
    pickup_point,
    destination,
    departure_date,
    preferred_time,
    time_window,
    party_size,
    small_bags,
    large_bags,
    accessibility_needs,
    route_flexibility,
    missing_fields,
    warnings,
  });
}

/**
 * Ensures any AI quote references actually exist inside the submitted evidence items.
 */
export function verifyGroundedQuotes(
  quotes: string[],
  evidenceItems: Array<{ id: string; text: string }>
): string[] {
  const joined = evidenceItems.map((e) => e.text.toLowerCase()).join("\n");
  return quotes.filter((q) => {
    const clean = q.trim().toLowerCase();
    return clean.length >= 4 && joined.includes(clean);
  });
}
