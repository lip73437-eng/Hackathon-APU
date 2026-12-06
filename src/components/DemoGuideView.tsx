"use client";

import { type FormEvent, useState } from "react";
import {
  type DemoScenarioKey,
  type PlatformState,
} from "@/lib/domain";
import { Badge, Button, PageTitle, Panel } from "./ui";

export function DemoGuideView({
  platform,
  onResetScenario,
  onRunScenarioAndNavigate,
  updatePlatform,
  onToast,
}: {
  platform: PlatformState;
  onResetScenario: (scenario: DemoScenarioKey) => void;
  onRunScenarioAndNavigate: (scenario: DemoScenarioKey, targetSection: string) => void;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onToast: (message: string) => void;
}) {
  const [interviewedCount, setInterviewedCount] = useState(platform.testEvidence.interviewedCount);
  const [completedTasks, setCompletedTasks] = useState(platform.testEvidence.completedTasks);
  const [avgTime, setAvgTime] = useState(platform.testEvidence.avgTime);
  const [testDate, setTestDate] = useState(platform.testEvidence.testDate);
  const [method, setMethod] = useState(platform.testEvidence.method);
  const [issueText, setIssueText] = useState("");
  const [interviewParticipant, setInterviewParticipant] = useState("");
  const [interviewSummary, setInterviewSummary] = useState("");

  function saveTestEvidence(e: FormEvent) {
    e.preventDefault();
    updatePlatform((curr) => ({
      ...curr,
      testEvidence: {
        ...curr.testEvidence,
        interviewedCount: interviewedCount.trim() || "Not measured",
        completedTasks: completedTasks.trim() || "Not measured",
        avgTime: avgTime.trim() || "Not measured",
        testDate: testDate.trim() || "Not measured",
        method: method.trim() || "Not measured",
        issuesFound: issueText.trim()
          ? [...curr.testEvidence.issuesFound, issueText.trim()]
          : curr.testEvidence.issuesFound,
      },
    }));
    setIssueText("");
    onToast("Test evidence updated locally.");
  }

  function addInterview(e: FormEvent) {
    e.preventDefault();
    if (!interviewParticipant.trim() || !interviewSummary.trim()) return;
    updatePlatform((curr) => ({
      ...curr,
      testEvidence: {
        ...curr.testEvidence,
        interviewSummaries: [
          {
            id: `int-${Date.now()}`,
            participantLabel: interviewParticipant.trim(),
            summary: interviewSummary.trim(),
            date: new Date().toISOString().slice(0, 10),
          },
          ...curr.testEvidence.interviewSummaries,
        ],
      },
    }));
    setInterviewParticipant("");
    setInterviewSummary("");
    onToast("Interview summary saved.");
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="DEMO GUIDE · ABOUT THE PROTOTYPE"
        title="Demo guide & honest system scope"
        description="Reference guide for judges and presenters. Normal student workflows never force users through this page."
      />

      {/* Resettable Demo Scenarios A-D */}
      <Panel className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Resettable synthetic demo scenarios (A–D)</h2>
            <p className="text-xs text-gray-600">Dates are generated relative to Asia/Kuala_Lumpur today; resetting replaces only synthetic demo records.</p>
          </div>
          <Button variant="secondary" onClick={() => onResetScenario("default")}>
            Reset default synthetic demo
          </Button>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-4 text-xs">
            <Badge tone="green">Scenario A</Badge>
            <h3 className="mt-2 font-semibold">Same-route match & group formation</h3>
            <p className="mt-1 text-gray-600">APU Block C → Bukit Jalil LRT tomorrow ~18:05 MYT with verifiable reason chips.</p>
            <Button variant="secondary" className="mt-3 min-h-8 px-3 text-xs" onClick={() => onRunScenarioAndNavigate("A_same_route", "rides")}>
              Load Scenario A → Ride groups
            </Button>
          </div>
          <div className="rounded-xl border border-gray-200 p-4 text-xs">
            <Badge tone="amber">Scenario B</Badge>
            <h3 className="mt-2 font-semibold">Flexible-route candidate (Needs Grab check)</h3>
            <p className="mt-1 text-gray-600">Different destination (Pavilion) stays separated under Flexible-route candidates.</p>
            <Button variant="secondary" className="mt-3 min-h-8 px-3 text-xs" onClick={() => onRunScenarioAndNavigate("B_flexible_route", "rides")}>
              Load Scenario B → Ride groups
            </Button>
          </div>
          <div className="rounded-xl border border-gray-200 p-4 text-xs">
            <Badge tone="red">Scenario C</Badge>
            <h3 className="mt-2 font-semibold">OTP scam report → AI assist → Reviewer → My reports</h3>
            <p className="mt-1 text-gray-600">Preloads an authorized chat OTP solicitation report in Reviewer queue & Me → My reports.</p>
            <Button variant="secondary" className="mt-3 min-h-8 px-3 text-xs" onClick={() => onRunScenarioAndNavigate("C_otp_scam_report", "reviewer")}>
              Load Scenario C → Safety queue
            </Button>
          </div>
          <div className="rounded-xl border border-gray-200 p-4 text-xs">
            <Badge tone="blue">Scenario D</Badge>
            <h3 className="mt-2 font-semibold">Insufficient evidence → Supplement → Review request</h3>
            <p className="mt-1 text-gray-600">Preloads an insufficient-evidence report in Me → My reports to add evidence & request review.</p>
            <Button variant="secondary" className="mt-3 min-h-8 px-3 text-xs" onClick={() => onRunScenarioAndNavigate("D_insufficient_evidence", "profile")}>
              Load Scenario D → Me
            </Button>
          </div>
        </div>
      </Panel>

      {/* Capability Truth Table */}
      <Panel className="space-y-4 p-5 sm:p-6">
        <h2 className="text-base font-semibold">Implemented vs Simulated vs Not Connected</h2>
        <div className="grid gap-4 md:grid-cols-3 text-xs">
          <div className="rounded-xl bg-emerald-50/70 p-4">
            <strong className="text-emerald-950">Implemented</strong>
            <ul className="mt-2 space-y-1.5 text-emerald-900">
              <li>• Deterministic Same-route / Flexible-route ride matching (MYT)</li>
              <li>• 3 independent group states, atomic party_size checks & versioned re-confirmation</li>
              <li>• Server-side Gemini `/api/analyze` (`gemini-4-hydrogen` via `@google/genai`) with Zod schema & deterministic fallback</li>
              <li>• Appwrite `.edu.my` / `.edu` Email OTP verification</li>
              <li>• Multi-step Report + consent + My reports + Reviewer decision + Appeals + Blocking/Privacy gates</li>
            </ul>
          </div>
          <div className="rounded-xl bg-amber-50/70 p-4">
            <strong className="text-amber-950">Browser-local / Synthetic Demo</strong>
            <ul className="mt-2 space-y-1.5 text-amber-900">
              <li>• Demo student/merchant/reviewer role switcher (`localStorage` persisted)</li>
              <li>• Sample APU rides, meal deals, community posts & synthetic moderation queue</li>
              <li>• Private attachment validation & metadata preview (no public file URLs)</li>
              <li>• Feedback & test evidence logs (`Saved in this demo only`)</li>
            </ul>
          </div>
          <div className="rounded-xl bg-gray-100 p-4">
            <strong className="text-gray-900">Not Connected (External Services)</strong>
            <ul className="mt-2 space-y-1.5 text-gray-700">
              <li>• Live Grab dispatch, vehicle seats, fares, GPS, or automatic booking state</li>
              <li>• Real-time campus shuttle telemetry or third-party routing detour API</li>
              <li>• Payment processing (`Payment handled outside AtoX`)</li>
              <li>• Mobile OS push notifications or ID/passport KYC</li>
            </ul>
          </div>
        </div>
      </Panel>

      {/* Real Test Evidence & Interviews (Defaults strictly to Not measured) */}
      <Panel className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold">Usability test evidence & interview log</h2>
            <p className="text-xs text-gray-600">Starts strictly as &ldquo;Not measured&rdquo;. Record only real observations — never fabricate percentages or savings.</p>
          </div>
          <Badge tone={platform.testEvidence.interviewedCount === "Not measured" ? "amber" : "green"}>
            {platform.testEvidence.interviewedCount === "Not measured" ? "Not measured" : "Measured log"}
          </Badge>
        </div>

        <div className="grid gap-3 sm:grid-cols-5 text-xs">
          <div className="rounded-xl bg-[#f5f7fb] p-3"><p className="text-gray-500">Participants</p><p className="mt-1 font-semibold">{platform.testEvidence.interviewedCount}</p></div>
          <div className="rounded-xl bg-[#f5f7fb] p-3"><p className="text-gray-500">Task completion</p><p className="mt-1 font-semibold">{platform.testEvidence.completedTasks}</p></div>
          <div className="rounded-xl bg-[#f5f7fb] p-3"><p className="text-gray-500">Task time</p><p className="mt-1 font-semibold">{platform.testEvidence.avgTime}</p></div>
          <div className="rounded-xl bg-[#f5f7fb] p-3"><p className="text-gray-500">Test date</p><p className="mt-1 font-semibold">{platform.testEvidence.testDate}</p></div>
          <div className="rounded-xl bg-[#f5f7fb] p-3"><p className="text-gray-500">Method</p><p className="mt-1 font-semibold">{platform.testEvidence.method}</p></div>
        </div>

        <form onSubmit={saveTestEvidence} className="grid gap-3 border-t border-gray-100 pt-4 text-xs sm:grid-cols-3">
          <label className="font-medium text-gray-700">Participants tested
            <input value={interviewedCount} onChange={(e) => setInterviewedCount(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
          </label>
          <label className="font-medium text-gray-700">Tasks completed (x / y)
            <input value={completedTasks} onChange={(e) => setCompletedTasks(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
          </label>
          <label className="font-medium text-gray-700">Measured duration
            <input value={avgTime} onChange={(e) => setAvgTime(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
          </label>
          <label className="font-medium text-gray-700">Date
            <input value={testDate} onChange={(e) => setTestDate(e.target.value)} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
          </label>
          <label className="font-medium text-gray-700">Method
            <input value={method} onChange={(e) => setMethod(e.target.value)} placeholder="e.g. Think-aloud walk-through" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
          </label>
          <label className="font-medium text-gray-700">Observed issue (optional)
            <input value={issueText} onChange={(e) => setIssueText(e.target.value)} placeholder="Log real UX friction noted" className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2" />
          </label>
          <div className="sm:col-span-3">
            <Button type="submit" variant="secondary" className="min-h-9 px-3 text-xs">Save measured test log</Button>
          </div>
        </form>

        <form onSubmit={addInterview} className="grid gap-3 border-t border-gray-100 pt-4 text-xs sm:grid-cols-[200px_1fr_auto]">
          <input value={interviewParticipant} onChange={(e) => setInterviewParticipant(e.target.value)} placeholder="Interviewee label (no IC/ID)" className="rounded-lg border border-gray-200 px-3 py-2" />
          <input value={interviewSummary} onChange={(e) => setInterviewSummary(e.target.value)} placeholder="Real campus interview takeaway (no unnecessary personal data)" className="rounded-lg border border-gray-200 px-3 py-2" />
          <Button type="submit" variant="secondary" className="min-h-9 px-3 text-xs">Add interview note</Button>
        </form>

        {platform.testEvidence.interviewSummaries.length > 0 && (
          <ul className="space-y-1.5 text-xs text-gray-700">
            {platform.testEvidence.interviewSummaries.map((item) => (
              <li key={item.id} className="rounded-lg bg-gray-50 px-3 py-2">
                <strong>{item.participantLabel}</strong> ({item.date}): {item.summary}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
