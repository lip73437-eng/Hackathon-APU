"use client";

import { useEffect, useState } from "react";
import type { AnalysisResult } from "@/lib/rules";

interface ApiResponse {
  ok: boolean;
  mode?: "live" | "demo";
  source?: "live" | "demo_snapshot" | "demo_fallback";
  model?: string;
  data?: AnalysisResult;
  fallbackReason?: string;
  error?: string;
}

const EXAMPLES = [
  {
    label: "示例 1：大马微商混合语订单",
    scenario: "SMEs & Cross-Border Commerce",
    text: "Boss nak 2 nasi lemak biasa + 1 teh ais, bayar TNG RM15.50, pos ke JB sebelum pukul 5 petang.",
  },
  {
    label: "示例 2：APU 校园无障碍导航",
    scenario: "Smart Mobility & Campus Life",
    text: "I am at APU Block C Level 9 Auditorium 3 and need a step-free route to the shuttle bus bay.",
  },
];

export default function HomePage() {
  const [input, setInput] = useState("");
  const [scenario, setScenario] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [runtimeStatus, setRuntimeStatus] = useState<{
    mode: "live" | "demo";
    model: string;
  } | null>(null);

  useEffect(() => {
    fetch("/api/analyze")
      .then((res) => res.json())
      .then((payload) => {
        if (payload?.ok) {
          setRuntimeStatus({ mode: payload.mode, model: payload.model });
        }
      })
      .catch(() => {
        // Ignore initial status probe errors; POST handler reports actionable errors.
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!input.trim() || loading) return;

    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input, scenario: scenario || undefined }),
      });

      const payload: ApiResponse = await response.json();
      if (!response.ok || !payload.ok) {
        setError(payload.error ?? "Request failed.");
        return;
      }

      setResult(payload);
      if (payload.mode && payload.model) {
        setRuntimeStatus({ mode: payload.mode, model: payload.model });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    } finally {
      setLoading(false);
    }
  }

  function applyExample(example: (typeof EXAMPLES)[number]) {
    setInput(example.text);
    setScenario(example.scenario);
    setError(null);
  }

  const activeModeLabel =
    runtimeStatus?.mode === "live" ? "Live Gemini" : "Demo Snapshot";

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <p className="text-xs font-medium tracking-wider text-emerald-400 uppercase">
              ATOX × TAMAPUSC Malaysia AI Hackathon 2026
            </p>
            <h1 className="text-lg font-semibold text-white">
              atox-hackathon-app · Vibe Coding Starter
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${
                runtimeStatus?.mode === "live"
                  ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/40 bg-amber-500/10 text-amber-300"
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  runtimeStatus?.mode === "live" ? "bg-emerald-400" : "bg-amber-400"
                }`}
              />
              {activeModeLabel}
            </span>
            {runtimeStatus?.model && (
              <span className="hidden rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-slate-300 sm:inline">
                {runtimeStatus.model}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-6 px-6 py-8 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-base font-semibold text-white">1. 输入区 / Input</h2>
          <p className="mt-1 text-sm text-slate-400">
            先点击下方示例快速测试链路，定好选题后替换 Prompt 与规则校验即可。
          </p>

          <div className="mt-4 flex flex-wrap gap-2">
            {EXAMPLES.map((example) => (
              <button
                key={example.label}
                type="button"
                onClick={() => applyExample(example)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/60 hover:text-emerald-300"
              >
                {example.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="analysis-input"
                className="block text-xs font-medium text-slate-300"
              >
                原始文本输入
              </label>
              <textarea
                id="analysis-input"
                rows={6}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="输入待分析文本，或点击上方「示例」按钮一键填入..."
                className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? "分析中 / Analyzing..." : "提交分析 / Run Analyze"}
            </button>
          </form>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-white">2. 结构化结果 / Output</h2>
            {result?.source && (
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-xs text-slate-300">
                source: {result.source}
              </span>
            )}
          </div>

          {!result?.data ? (
            <div className="mt-6 rounded-xl border border-dashed border-slate-800 p-8 text-center text-sm text-slate-500">
              提交左侧输入后，这里将展示 Zod 校验后的结构化结果、证据引用与确定性规则检查。
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {result.fallbackReason && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs text-amber-200">
                  {result.fallbackReason}
                </div>
              )}

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="text-sm font-semibold text-emerald-300">
                    {result.data.title}
                  </h3>
                  <span className="shrink-0 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                    Confidence: {(result.data.confidence * 100).toFixed(0)}%
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-300">{result.data.summary}</p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <h4 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                    Key Points
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                    {result.data.keyPoints.map((point) => (
                      <li key={point}>• {point}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                  <h4 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                    Evidence Refs
                  </h4>
                  <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                    {result.data.evidenceRefs.map((ref) => (
                      <li key={ref}>• {ref}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4">
                <h4 className="text-xs font-semibold tracking-wide text-slate-400 uppercase">
                  Next Actions
                </h4>
                <ul className="mt-2 space-y-1.5 text-xs text-slate-200">
                  {result.data.nextActions.map((action) => (
                    <li key={action}>→ {action}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 text-xs text-slate-400">
                <span className="font-semibold text-slate-300">Deterministic Checks: </span>
                schemaValidated={String(result.data.deterministicChecks.schemaValidated)} ·
                inputLength={result.data.deterministicChecks.inputLength} ·
                hasMalaysianContext={String(result.data.deterministicChecks.hasMalaysianContext)} ·
                currencies=
                {result.data.deterministicChecks.detectedCurrencies.join(", ") || "none"}
              </div>
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
