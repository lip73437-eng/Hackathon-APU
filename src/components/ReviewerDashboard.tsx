"use client";

import { useState } from "react";
import {
  type EnforcementAction,
  type PlatformState,
  type ReportRecord,
  type RiskSeverity,
  resolveAppeal,
  submitReviewDecision,
  transitionReviewerState,
} from "@/lib/domain";
import { formatReportStatusLabel } from "@/lib/i18n";
import { AiSourceBadge, Badge, Button, MetricCard, PageTitle, Panel } from "./ui";

const ACTION_OPTIONS: Array<{ value: EnforcementAction; label: string }> = [
  { value: "no_action", label: "No restriction" },
  { value: "warning", label: "Warning notice" },
  { value: "remove_content", label: "Remove reported content" },
  { value: "restrict_new_contacts", label: "Restrict initiating new contacts (default 24h)" },
  { value: "restrict_posting", label: "Restrict posting (default 24h)" },
  { value: "suspend_account", label: "Suspend demo account" },
];

export function ReviewerDashboard({
  platform,
  updatePlatform,
  onToast,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onToast: (message: string) => void;
}) {
  const reviewerId = "user-reviewer-demo";
  const syntheticReports = platform.reports.filter((r) => r.isSynthetic);
  const [selectedId, setSelectedId] = useState<string>(syntheticReports[0]?.id ?? "");
  const [severity, setSeverity] = useState<RiskSeverity>("Unknown");
  const [outcome, setOutcome] = useState<
    "action_taken" | "insufficient_evidence" | "no_violation"
  >("no_violation");
  const [actionScope, setActionScope] = useState<EnforcementAction>("no_action");
  const [durationHours, setDurationHours] = useState<number>(24);
  const [decisionReason, setDecisionReason] = useState("");
  const [infoNote, setInfoNote] = useState("");
  const [aiBusy, setAiBusy] = useState(false);

  const selected: ReportRecord | undefined =
    syntheticReports.find((r) => r.id === selectedId) ?? syntheticReports[0];

  const activeRestrictionCount = Object.values(platform.users).reduce(
    (sum, u) => sum + u.restrictions.filter((r) => r.active).length,
    0
  );

  async function runReportAiAssist(report: ReportRecord) {
    setAiBusy(true);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: report.reasonNote || report.targetSummaryPublic,
          mode: "report_assist",
          evidenceItems: report.evidence.map((e) => ({ id: e.id, text: e.contentOrSummary })),
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        reportAssist?: ReportRecord["aiAssist"];
      };
      if (json.ok && json.reportAssist) {
        updatePlatform((curr) => ({
          ...curr,
          reports: curr.reports.map((r) =>
            r.id === report.id ? { ...r, aiAssist: json.reportAssist } : r
          ),
        }));
        onToast("AI evidence assist refreshed.");
      }
    } catch {
      onToast("AI assist unavailable — proceed with manual review.");
    } finally {
      setAiBusy(false);
    }
  }

  function handleStateStep(action: "start_review" | "request_more_info") {
    if (!selected) return;
    let err = "";
    updatePlatform((curr) => {
      const reviewerAccount = curr.users[reviewerId];
      const nextState = reviewerAccount
        ? curr
        : curr;
      const res = transitionReviewerState(
        { ...nextState, currentUserId: reviewerId },
        {
          reportId: selected.id,
          reviewerId,
          expectedVersion: selected.version,
          action,
          note: infoNote,
        }
      );
      if (!res.ok) {
        err = res.error ?? "Action failed.";
        return curr;
      }
      return { ...res.state, currentUserId: curr.currentUserId };
    });
    if (err) onToast(err);
    else {
      setInfoNote("");
      onToast(action === "start_review" ? "Case marked Under review." : "Requested more information from reporter.");
    }
  }

  function handleDecisionSubmit() {
    if (!selected) return;
    let err = "";
    updatePlatform((curr) => {
      const res = submitReviewDecision(curr, {
        reportId: selected.id,
        reviewerId,
        expectedVersion: selected.version,
        outcome,
        severity,
        actionScope: outcome === "action_taken" ? actionScope : "no_action",
        decisionReason,
        durationHours: actionScope === "warning" || actionScope === "no_action" ? null : durationHours,
      });
      if (!res.ok) {
        err = res.error ?? "Failed to submit decision.";
        return curr;
      }
      return res.state;
    });
    if (err) onToast(err);
    else {
      setDecisionReason("");
      onToast("Review decision & enforcement recorded.");
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="DEMO MODERATION · SYNTHETIC CASES ONLY"
        title="Safety & moderation overview"
        description="Human-in-the-loop queue operating strictly on synthetic demo accounts. No automatic L3 bans or live user data access."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Awaiting review"
          value={String(
            syntheticReports.filter(
              (r) => r.status === "submitted" || r.status === "reviewing" || r.status === "awaiting_evidence"
            ).length
          )}
          detail="synthetic demo reports"
        />
        <MetricCard
          label="Active restrictions"
          value={String(activeRestrictionCount)}
          detail="enforced on synthetic demo users"
        />
        <MetricCard
          label="Evidence source & review status"
          value={selected ? `${selected.evidence.length} item(s)` : "0 items"}
          detail="authorized selections · user uploads unverified"
        />
      </div>

      {syntheticReports.length === 0 ? (
        <Panel className="p-6 text-sm text-gray-600">
          No synthetic safety reports in queue. Load <strong>Scenario C</strong> or <strong>Scenario D</strong> in Demo tools, or submit a report in Messages / Community.
        </Panel>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
          <Panel className="p-4">
            <h2 className="mb-3 text-xs font-bold tracking-[0.16em] text-gray-500 uppercase">Review queue</h2>
            <div className="space-y-2">
              {syntheticReports.map((r) => (
                <button
                  key={r.id}
                  onClick={() => setSelectedId(r.id)}
                  className={`w-full rounded-xl border p-3 text-left text-xs transition ${
                    selected?.id === r.id
                      ? "border-gray-900 bg-gray-50"
                      : "border-gray-200 hover:border-gray-400"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-gray-950">{r.id}</span>
                    <Badge tone={r.riskSuggestion === "High" ? "red" : r.riskSuggestion === "Medium" ? "amber" : "gray"}>
                      {r.riskSuggestion}
                    </Badge>
                  </div>
                  <p className="mt-1 truncate text-gray-600">{r.targetSummaryPublic}</p>
                  <p className="mt-1 text-[11px] text-gray-500">
                    {formatReportStatusLabel(platform.language, r.status)}
                  </p>
                </button>
              ))}
            </div>
          </Panel>

          {selected && (
            <Panel className="space-y-5 p-5 sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{selected.id} · {selected.category}</h2>
                    <Badge tone="blue">{formatReportStatusLabel(platform.language, selected.status)}</Badge>
                    {selected.reviewRequestStatus !== "none" && (
                      <Badge tone="purple">Review requested: {selected.reviewRequestStatus}</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-gray-600">
                    Reporter: {selected.reporterName} · Target: {selected.targetSummaryPublic}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => handleStateStep("start_review")}>
                    Start review
                  </Button>
                  <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => void runReportAiAssist(selected)} disabled={aiBusy}>
                    {aiBusy ? "Analyzing…" : "Run AI evidence assist"}
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-xl bg-gray-50 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">Submitted evidence ({selected.evidence.length})</h3>
                  <ul className="mt-2 space-y-2 text-xs text-gray-700">
                    {selected.evidence.map((e) => (
                      <li key={e.id} className="rounded-lg border border-gray-200 bg-white p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{e.label}</span>
                          <Badge tone={e.verifiedByPlatform ? "blue" : "amber"}>
                            {e.verifiedByPlatform ? "Platform record" : "User attachment (unverified)"}
                          </Badge>
                        </div>
                        <p className="mt-1">{e.contentOrSummary}</p>
                      </li>
                    ))}
                    {selected.evidence.length === 0 && <li>No evidence attached yet.</li>}
                  </ul>
                </div>

                <div className="rounded-xl border border-gray-200 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-500">AI assist (advisory only)</h3>
                    {selected.aiAssist && <AiSourceBadge source={selected.aiAssist.analysisSource} />}
                  </div>
                  {selected.aiAssist ? (
                    <div className="mt-2 space-y-1.5 text-xs text-gray-700">
                      <p><strong>Suggested severity:</strong> {selected.aiAssist.suggestedSeverity}</p>
                      <p><strong>Reason:</strong> {selected.aiAssist.reason}</p>
                      <p><strong>Policy reference:</strong> {selected.aiAssist.policyReference}</p>
                      {selected.aiAssist.evidenceQuotes.length > 0 && (
                        <p><strong>Grounded quote:</strong> &ldquo;{selected.aiAssist.evidenceQuotes.join("; ")}&rdquo;</p>
                      )}
                      <p><strong>Missing context:</strong> {selected.aiAssist.missingContext}</p>
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-gray-500">Click &ldquo;Run AI evidence assist&rdquo; to inspect grounded quotes.</p>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-gray-200 p-4">
                <h3 className="text-sm font-semibold">Request more information</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={infoNote}
                    onChange={(e) => setInfoNote(e.target.value)}
                    placeholder="Specify what evidence or context the reporter should add"
                    className="min-w-[240px] flex-1 rounded-xl border border-gray-200 px-3 py-2 text-xs"
                  />
                  <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => handleStateStep("request_more_info")}>
                    Request more information
                  </Button>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-gray-200 p-4">
                <h3 className="text-sm font-semibold">Manual decision & measures</h3>
                <div className="flex flex-wrap gap-2">
                  <Button variant={outcome === "no_violation" ? "primary" : "secondary"} className="min-h-9 px-3 text-xs" onClick={() => { setOutcome("no_violation"); setActionScope("no_action"); }}>
                    No violation found
                  </Button>
                  <Button variant={outcome === "insufficient_evidence" ? "primary" : "secondary"} className="min-h-9 px-3 text-xs" onClick={() => { setOutcome("insufficient_evidence"); setActionScope("no_action"); }}>
                    Insufficient evidence
                  </Button>
                  <Button variant={outcome === "action_taken" ? "primary" : "secondary"} className="min-h-9 px-3 text-xs" onClick={() => { setOutcome("action_taken"); if (actionScope === "no_action") setActionScope("restrict_new_contacts"); }}>
                    Confirm violation
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="text-xs font-medium text-gray-700">
                    Internal severity
                    <select
                      value={severity}
                      onChange={(e) => setSeverity(e.target.value as RiskSeverity)}
                      className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs"
                    >
                      <option value="Low">Low</option>
                      <option value="Medium">Medium</option>
                      <option value="High">High</option>
                      <option value="Unknown">Unknown (requires evidence)</option>
                    </select>
                  </label>
                  <label className="text-xs font-medium text-gray-700">
                    Enforcement measure
                    <select
                      disabled={outcome !== "action_taken"}
                      value={actionScope}
                      onChange={(e) => setActionScope(e.target.value as EnforcementAction)}
                      className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs disabled:opacity-50"
                    >
                      {ACTION_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs font-medium text-gray-700">
                    Duration (hours)
                    <input
                      type="number"
                      min={1}
                      max={720}
                      disabled={outcome !== "action_taken"}
                      value={durationHours}
                      onChange={(e) => setDurationHours(Number(e.target.value || 24))}
                      className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs disabled:opacity-50"
                    />
                  </label>
                </div>

                <label className="block text-xs font-medium text-gray-700">
                  User-facing decision reason (required)
                  <input
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    placeholder="Clear reason shared with reporter and noticed user without exposing private identities"
                    className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-xs"
                  />
                </label>

                <Button onClick={handleDecisionSubmit}>Submit decision</Button>
              </div>

              {selected.appeals.length > 0 && (
                <div className="rounded-xl border border-violet-200 bg-violet-50/50 p-4">
                  <h3 className="text-xs font-bold uppercase text-violet-900">Submitted appeals</h3>
                  {selected.appeals.map((a) => (
                    <div key={a.id} className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span><strong>{a.status}:</strong> {a.reason}</span>
                      {a.status === "pending" && (
                        <div className="flex gap-2">
                          <Button
                            variant="secondary"
                            className="min-h-8 px-2.5 text-xs"
                            onClick={() =>
                              updatePlatform((curr) =>
                                resolveAppeal(curr, {
                                  reportId: selected.id,
                                  appealId: a.id,
                                  reviewerId,
                                  outcome: "upheld",
                                  resolutionReason: "Original restriction upheld after second review.",
                                }).state
                              )
                            }
                          >
                            Uphold
                          </Button>
                          <Button
                            variant="secondary"
                            className="min-h-8 px-2.5 text-xs"
                            onClick={() =>
                              updatePlatform((curr) =>
                                resolveAppeal(curr, {
                                  reportId: selected.id,
                                  appealId: a.id,
                                  reviewerId,
                                  outcome: "overturned",
                                  resolutionReason: "Restriction overturned; permissions restored.",
                                }).state
                              )
                            }
                          >
                            Overturn & restore
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="rounded-xl bg-gray-50 p-4 text-xs text-gray-600">
                <p className="font-semibold text-gray-800">Case timeline ({selected.timeline.length})</p>
                <ul className="mt-2 space-y-1">
                  {selected.timeline.map((ev, idx) => (
                    <li key={idx}>• [{ev.actor}] {ev.summary}</li>
                  ))}
                </ul>
              </div>
            </Panel>
          )}
        </div>
      )}
    </div>
  );
}
