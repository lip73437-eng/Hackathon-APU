import { GoogleGenAI } from "@google/genai";
import demoSnapshots from "../../data/demo_snapshots.json";
import {
  ANALYSIS_RESPONSE_JSON_SCHEMA,
  AnalysisResult,
  AnalyzeRequest,
  RawAnalysisSchema,
  applyDeterministicRules,
} from "./rules";

export type AnalysisSource = "live" | "demo_snapshot" | "demo_fallback";

export interface AnalyzeResponsePayload {
  source: AnalysisSource;
  model: string;
  data: AnalysisResult;
  fallbackReason?: string;
}

interface SnapshotEntry {
  id: string;
  matchKeywords: string[];
  result: {
    title: string;
    summary: string;
    keyPoints: string[];
    confidence: number;
    evidenceRefs: string[];
    nextActions: string[];
  };
}

export function getRuntimeConfig() {
  const apiKey = process.env.GEMINI_API_KEY?.trim() ?? "";
  const hasApiKeyConfigured = Boolean(apiKey && apiKey !== "your_key_here");
  const isDemoMode = process.env.DEMO_MODE === "true" || !hasApiKeyConfigured;
  const model = process.env.GEMINI_MODEL?.trim() || "gemini-4-hydrogen";

  return {
    apiKey,
    hasApiKeyConfigured,
    isDemoMode,
    model,
  };
}

function selectDemoSnapshot(input: string): SnapshotEntry {
  const lower = input.toLowerCase();
  const entries = demoSnapshots as SnapshotEntry[];

  const matched = entries.find(
    (entry) =>
      entry.matchKeywords.length > 0 &&
      entry.matchKeywords.some((kw) => lower.includes(kw.toLowerCase()))
  );

  return matched ?? entries[entries.length - 1];
}

function buildPrompt(request: AnalyzeRequest): string {
  const scenarioLine = request.scenario ? `Scenario: ${request.scenario}\n` : "";
  return [
    "You are an AI assistant for an ATOX x TAMAPUSC Malaysia AI Hackathon prototype.",
    "Analyze the user's input concisely, ground every evidence reference in the input text, and return strictly valid JSON.",
    scenarioLine,
    "User Input:",
    request.input,
  ]
    .filter(Boolean)
    .join("\n");
}

export async function analyzeWithGemini(
  request: AnalyzeRequest
): Promise<AnalyzeResponsePayload> {
  const { isDemoMode, model, hasApiKeyConfigured } = getRuntimeConfig();

  if (isDemoMode) {
    const snapshot = selectDemoSnapshot(request.input);
    const validatedRaw = RawAnalysisSchema.parse(snapshot.result);
    return {
      source: "demo_snapshot",
      model,
      data: applyDeterministicRules(validatedRaw, request.input),
      fallbackReason: !hasApiKeyConfigured
        ? "GEMINI_API_KEY is not configured; using local demo snapshot."
        : "DEMO_MODE=true is active.",
    };
  }

  try {
    const client = new GoogleGenAI({});
    const response = await client.interactions.create({
      model,
      input: buildPrompt(request),
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: ANALYSIS_RESPONSE_JSON_SCHEMA,
      },
    });

    const rawText = response.output_text?.trim();
    if (!rawText) {
      throw new Error("Empty response.output_text from Gemini Interactions API.");
    }

    const parsedJson = JSON.parse(rawText);
    const validatedRaw = RawAnalysisSchema.parse(parsedJson);

    return {
      source: "live",
      model,
      data: applyDeterministicRules(validatedRaw, request.input),
    };
  } catch (error) {
    const snapshot = selectDemoSnapshot(request.input);
    const validatedRaw = RawAnalysisSchema.parse(snapshot.result);
    const message = error instanceof Error ? error.message : "Unknown Gemini API error";

    return {
      source: "demo_fallback",
      model,
      data: applyDeterministicRules(validatedRaw, request.input),
      fallbackReason: `Live Gemini call failed (${message}); fell back to local snapshot.`,
    };
  }
}
