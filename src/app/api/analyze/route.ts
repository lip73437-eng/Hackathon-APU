import { NextResponse } from "next/server";
import { analyzeWithGemini, getRuntimeConfig } from "@/lib/gemini";
import { AnalyzeRequestSchema } from "@/lib/rules";

export async function GET() {
  const { isDemoMode, model, hasApiKeyConfigured } = getRuntimeConfig();
  return NextResponse.json({
    ok: true,
    mode: isDemoMode ? "demo" : "live",
    model,
    hasApiKeyConfigured,
  });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = AnalyzeRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          ok: false,
          error: parsed.error.issues[0]?.message ?? "Invalid request payload.",
        },
        { status: 400 }
      );
    }

    const result = await analyzeWithGemini(parsed.data);

    return NextResponse.json({
      ok: true,
      mode: result.source === "live" ? "live" : "demo",
      ...result,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
