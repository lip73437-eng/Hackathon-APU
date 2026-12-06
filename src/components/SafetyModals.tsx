"use client";

import { useState } from "react";
import {
  MAX_ATTACHMENTS,
  type EvidenceItem,
  type PlatformState,
  type ReportCategory,
  type ReportRecord,
  blockUser,
  submitReport,
  validateAttachments,
} from "@/lib/domain";
import { tr } from "@/lib/i18n";
import type { AnalysisSource } from "@/lib/gemini";
import type { TripDraft } from "@/lib/rules";
import { AiSourceBadge, Button, Dialog } from "./ui";

const REPORT_CATEGORIES: Array<{ value: ReportCategory; label: string }> = [
  { value: "scam_otp", label: "Suspected scam / asking for OTP or verification code" },
  { value: "harassment", label: "Harassment or threats" },
  { value: "hate_discrimination", label: "Hate speech or discrimination" },
  { value: "inappropriate_content", label: "Sexual or inappropriate content" },
  { value: "spam", label: "Spam or unwanted solicitation" },
  { value: "impersonation", label: "Impersonation" },
  { value: "privacy_leak", label: "Sharing private info without consent" },
  { value: "trip_dispute", label: "Ride or meal coordination dispute (not automatically scam)" },
  { value: "other", label: "Other safety concern" },
];

export interface ReportTargetDraft {
  targetType: ReportRecord["targetType"];
  targetId: string;
  targetUserId: string;
  targetSummaryPublic: string;
  availableMessages?: Array<{ id: string; text: string; senderName: string; time: string }>;
  preselectedMessageId?: string;
}

export function ReportModal({
  platform,
  target,
  updatePlatform,
  onClose,
  onNavigate,
  onToast,
}: {
  platform: PlatformState;
  target: ReportTargetDraft;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onClose: () => void;
  onNavigate: (section: string) => void;
  onToast: (message: string) => void;
}) {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [category, setCategory] = useState<ReportCategory>("scam_otp");
  const [selectedMessageIds, setSelectedMessageIds] = useState<string[]>(
    target.preselectedMessageId ? [target.preselectedMessageId] : []
  );
  const [attachments, setAttachments] = useState<
    Array<{ name: string; type: string; size: number; summary: string }>
  >([]);
  const [reasonNote, setReasonNote] = useState("");
  const [consentChecked, setConsentChecked] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [submittedReport, setSubmittedReport] = useState<ReportRecord | null>(null);
  const [mergedExisting, setMergedExisting] = useState(false);

  const msgs = target.availableMessages ?? [];

  function toggleMessage(id: string) {
    setSelectedMessageIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  async function handleFileSelect(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList).map((f) => ({
      name: f.name,
      type: f.type,
      size: f.size,
      summary: `User-uploaded screenshot/file (${f.name}, ${Math.max(1, Math.round(f.size / 1024))} KB — unverified until reviewed)`,
    }));
    const combined = [...attachments, ...files];
    const clientCheck = validateAttachments(combined);
    if (!clientCheck.valid) {
      setErrorText(clientCheck.reason ?? "Invalid attachment.");
      return;
    }
    try {
      const res = await fetch("/api/validate-safety", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "attachments",
          files: combined.map((c) => ({ name: c.name, type: c.type, size: c.size })),
        }),
      });
      const json = (await res.json()) as { ok: boolean; reason?: string };
      if (!res.ok || !json.ok) {
        setErrorText(json.reason ?? "Attachment validation rejected.");
        return;
      }
      setErrorText("");
      setAttachments(combined);
    } catch {
      setErrorText("Unable to validate attachments right now.");
    }
  }

  function handleSubmit() {
    setErrorText("");
    if (!consentChecked) {
      setErrorText("You must confirm consent before sharing selected messages or attachments.");
      return;
    }

    const chosenMsgEvidence: Array<
      Omit<EvidenceItem, "id" | "reportId" | "submittedAt" | "version">
    > = msgs
      .filter((m) => selectedMessageIds.includes(m.id))
      .map((m) => ({
        kind: "message",
        messageId: m.id,
        label: `Chat message by ${m.senderName} (${m.time})`,
        contentOrSummary: m.text,
        verifiedByPlatform: true,
      }));

    const fileEvidence: Array<
      Omit<EvidenceItem, "id" | "reportId" | "submittedAt" | "version">
    > = attachments.map((a) => ({
      kind: "attachment",
      label: `User attachment: ${a.name}`,
      contentOrSummary: a.summary,
      fileName: a.name,
      mimeType: a.type,
      sizeBytes: a.size,
      verifiedByPlatform: false,
    }));

    const publicSnapshotEvidence: Array<
      Omit<EvidenceItem, "id" | "reportId" | "submittedAt" | "version">
    > =
      target.targetType === "post" || target.targetType === "ride_group"
        ? [
            {
              kind: "post",
              label: `Public snapshot (${target.targetType})`,
              contentOrSummary: target.targetSummaryPublic,
              verifiedByPlatform: true,
            },
          ]
        : [];

    const combinedEvidence = [...chosenMsgEvidence, ...fileEvidence, ...publicSnapshotEvidence];
    if (combinedEvidence.length === 0 && reasonNote.trim().length < 5) {
      setErrorText("Select at least one message/attachment or explain the issue before submitting.");
      return;
    }

    let created: ReportRecord | undefined;
    let wasMerged = false;
    let submitErr = "";
    updatePlatform((curr) => {
      const res = submitReport(curr, {
        reporterId: curr.currentUserId,
        targetType: target.targetType,
        targetId: target.targetId,
        targetUserId: target.targetUserId,
        targetSummaryPublic: target.targetSummaryPublic,
        category,
        reasonNote,
        consentGranted: true,
        evidenceItems: combinedEvidence,
        isSynthetic: true,
      });
      if (!res.ok) {
        submitErr = res.error ?? "Submission failed.";
        return curr;
      }
      created = res.report;
      wasMerged = Boolean(res.mergedIntoExisting);
      return res.state;
    });

    if (submitErr) {
      setErrorText(submitErr);
      return;
    }
    if (created) {
      setSubmittedReport(created);
      setMergedExisting(wasMerged);
      setStep(5);
      onToast(
        wasMerged
          ? "Added evidence to your open report for this target."
          : tr(platform.language, "reportSuccess")
      );
    }
  }

  return (
    <Dialog
      title={step === 5 ? "Report submitted" : "Report safety concern"}
      subtitle={
        step === 5
          ? "You can follow status changes and respond to evidence requests inside Me → My reports."
          : `Target: ${target.targetSummaryPublic} · Step ${step} of 4`
      }
      onClose={onClose}
    >
      {step === 1 && (
        <div className="space-y-4">
          <p className="text-xs font-semibold text-gray-700">1. Choose the main reason</p>
          <div className="space-y-2">
            {REPORT_CATEGORIES.map((item) => (
              <label
                key={item.value}
                className="flex cursor-pointer items-start gap-3 rounded-xl border border-gray-200 p-3 text-sm hover:border-gray-400"
              >
                <input
                  type="radio"
                  name="report-cat"
                  checked={category === item.value}
                  onChange={() => setCategory(item.value)}
                  className="mt-0.5"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="quiet" onClick={onClose}>Cancel</Button>
            <Button onClick={() => setStep(2)}>Next: Select evidence</Button>
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-4">
          <div>
            <p className="text-xs font-semibold text-gray-700">
              2. Select evidence to share (only chosen items are submitted)
            </p>
            <p className="mt-1 text-xs text-gray-500">
              Screenshots are optional — you can pick platform messages directly. Never upload sensitive IDs or unrelated private chats.
            </p>
          </div>
          {msgs.length > 0 && (
            <div className="max-h-48 space-y-2 overflow-y-auto rounded-xl border border-gray-200 bg-gray-50 p-3">
              {msgs.map((m) => (
                <label key={m.id} className="flex cursor-pointer items-start gap-2.5 text-xs">
                  <input
                    type="checkbox"
                    checked={selectedMessageIds.includes(m.id)}
                    onChange={() => toggleMessage(m.id)}
                    className="mt-0.5"
                  />
                  <span>
                    <strong>{m.senderName}</strong> ({m.time}): {m.text}
                  </span>
                </label>
              ))}
            </div>
          )}
          <div className="rounded-xl border border-dashed border-gray-300 p-3">
            <label className="block text-xs font-medium text-gray-700">
              Optional attachments (JPEG, PNG, WebP, PDF · max {MAX_ATTACHMENTS} files, 5 MB each; SVG/HTML blocked)
              <input
                type="file"
                multiple
                accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                onChange={(e) => void handleFileSelect(e.target.files)}
                className="mt-2 block w-full text-xs"
              />
            </label>
            {attachments.length > 0 && (
              <ul className="mt-2 space-y-1 text-xs text-gray-600">
                {attachments.map((a, idx) => (
                  <li key={`${a.name}-${idx}`} className="flex items-center justify-between">
                    <span>{a.name} (user-provided · unverified)</span>
                    <button
                      type="button"
                      onClick={() => setAttachments((p) => p.filter((_, i) => i !== idx))}
                      className="text-red-600 hover:underline"
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {errorText && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{errorText}</p>}
          <div className="flex justify-between">
            <Button variant="quiet" onClick={() => setStep(1)}>Back</Button>
            <Button onClick={() => setStep(3)}>Next: Details</Button>
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-4">
          <label className="block text-xs font-semibold text-gray-700">
            3. Additional details for the safety reviewer
            <textarea
              rows={4}
              value={reasonNote}
              onChange={(e) => setReasonNote(e.target.value)}
              placeholder="Explain what happened, when it happened, and what should be checked."
              className="mt-2 w-full rounded-xl border border-gray-200 p-3 text-sm"
            />
          </label>
          <div className="flex justify-between">
            <Button variant="quiet" onClick={() => setStep(2)}>Back</Button>
            <Button onClick={() => setStep(4)}>Next: Preview & consent</Button>
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-xs leading-6 text-gray-700">
            <p><strong>Category:</strong> {REPORT_CATEGORIES.find((c) => c.value === category)?.label}</p>
            <p><strong>Selected messages:</strong> {selectedMessageIds.length}</p>
            <p><strong>Attachments:</strong> {attachments.length} (stored privately in demo sandbox)</p>
            <p><strong>Note:</strong> {reasonNote.trim() || "(none added)"}</p>
          </div>
          <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs leading-5 text-gray-900">
            <input
              type="checkbox"
              checked={consentChecked}
              onChange={(e) => setConsentChecked(e.target.checked)}
              className="mt-0.5"
            />
            <span>{tr(platform.language, "reportConsent")}</span>
          </label>
          {errorText && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{errorText}</p>}
          <div className="flex justify-between">
            <Button variant="quiet" onClick={() => setStep(3)}>Back</Button>
            <Button onClick={handleSubmit}>Submit report</Button>
          </div>
        </div>
      )}

      {step === 5 && submittedReport && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950">
            <p className="font-semibold">
              {mergedExisting
                ? `Evidence added to existing open report (${submittedReport.id})`
                : tr(platform.language, "reportSuccess")}
            </p>
            <p className="mt-1 text-xs text-emerald-900">
              Report ID: <strong>{submittedReport.id}</strong> · {tr(platform.language, "reportSla")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => {
                onClose();
                onNavigate("profile");
              }}
            >
              View report in Me → My reports
            </Button>
            {target.targetUserId && target.targetUserId !== platform.currentUserId && (
              <Button
                variant="secondary"
                onClick={() => {
                  updatePlatform((curr) => blockUser(curr, curr.currentUserId, target.targetUserId));
                  onToast("Account blocked for new direct messages and recommendations.");
                  onClose();
                }}
              >
                Block user
              </Button>
            )}
            <Button variant="quiet" onClick={onClose}>Done</Button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

export function TripAiModal({
  onClose,
  onApplyToSearch,
  onCreateDraft,
}: {
  onClose: () => void;
  onApplyToSearch: (draft: TripDraft) => void;
  onCreateDraft: (draft: TripDraft) => void;
}) {
  const [promptText, setPromptText] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorText, setErrorText] = useState("");
  const [draft, setDraft] = useState<TripDraft | null>(null);
  const [source, setSource] = useState<AnalysisSource | null>(null);
  const [fallbackNote, setFallbackNote] = useState("");

  const EXAMPLE =
    "Tomorrow around 6 pm, APU to Bukit Jalil LRT, 1 person and a large suitcase. I can leave 15 minutes later.";

  async function runExtraction() {
    const clean = promptText.trim();
    if (clean.length < 3) {
      setErrorText("Enter a short trip note first (or click the example to prefill).");
      return;
    }
    setBusy(true);
    setErrorText("");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: clean, mode: "trip_draft", scenario: "Ride groups" }),
        signal: controller.signal,
      });
      const json = (await res.json()) as {
        ok: boolean;
        error?: string;
        source?: AnalysisSource;
        tripDraft?: TripDraft;
        fallbackReason?: string;
      };
      if (!res.ok || !json.ok || !json.tripDraft) {
        throw new Error(json.error ?? "Failed to parse trip draft.");
      }
      setDraft(json.tripDraft);
      setSource(json.source ?? "rule_fallback");
      setFallbackNote(json.fallbackReason ?? "");
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "AbortError"
          ? "Request timed out after 30 seconds. Retry or continue with the manual search form."
          : err instanceof Error
            ? err.message
            : "AI request failed.";
      setErrorText(msg);
    } finally {
      window.clearTimeout(timer);
      setBusy(false);
    }
  }

  return (
    <Dialog
      title="Plan with AI"
      subtitle="Convert your natural-language trip note into an editable Trip draft. AI never submits, joins, or confirms fares on its own."
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 p-3">
          <p className="text-xs text-gray-600">Try sample: &ldquo;{EXAMPLE}&rdquo;</p>
          <Button
            variant="secondary"
            className="min-h-8 px-3 text-xs"
            onClick={() => setPromptText(EXAMPLE)}
          >
            Fill example
          </Button>
        </div>
        <label className="block text-xs font-semibold text-gray-700">
          Your trip details
          <textarea
            rows={3}
            value={promptText}
            onChange={(e) => setPromptText(e.target.value)}
            placeholder={EXAMPLE}
            className="mt-2 w-full rounded-xl border border-gray-200 p-3 text-sm"
          />
        </label>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button onClick={() => void runExtraction()} disabled={busy}>
            {busy ? "Extracting draft…" : "Generate Trip draft"}
          </Button>
          {errorText && (
            <Button variant="secondary" onClick={() => void runExtraction()} disabled={busy}>
              Retry
            </Button>
          )}
        </div>
        {errorText && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {errorText}
          </p>
        )}
        {draft && (
          <div className="space-y-3 rounded-2xl border border-gray-200 bg-[#f8fafc] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-semibold">Editable Trip draft</h3>
              {source && <AiSourceBadge source={source} />}
            </div>
            {fallbackNote && <p className="text-xs text-amber-800">{fallbackNote}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-gray-700">
                Pickup point (ground bay)
                <input
                  value={draft.pickup_point}
                  onChange={(e) => setDraft({ ...draft, pickup_point: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-gray-700">
                Destination
                <input
                  value={draft.destination}
                  onChange={(e) => setDraft({ ...draft, destination: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-gray-700">
                Departure date (MYT)
                <input
                  type="date"
                  value={draft.departure_date}
                  onChange={(e) => setDraft({ ...draft, departure_date: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-gray-700">
                Preferred time
                <input
                  type="time"
                  value={draft.preferred_time}
                  onChange={(e) => setDraft({ ...draft, preferred_time: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-gray-700">
                Party size
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={draft.party_size ?? ""}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      party_size: e.target.value ? Number(e.target.value) : null,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                />
              </label>
              <label className="text-xs font-medium text-gray-700">
                Large bags
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={draft.large_bags ?? 0}
                  onChange={(e) => setDraft({ ...draft, large_bags: Number(e.target.value || 0) })}
                  className="mt-1 w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-xs"
                />
              </label>
            </div>
            {draft.missing_fields.length > 0 && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                <strong>Missing fields (not guessed):</strong> {draft.missing_fields.join(", ")}
              </div>
            )}
            {draft.warnings.length > 0 && (
              <ul className="space-y-1 text-xs text-gray-700">
                {draft.warnings.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2 pt-2">
              <Button onClick={() => onApplyToSearch(draft)}>Apply to search</Button>
              <Button variant="secondary" onClick={() => onCreateDraft(draft)}>
                Create group draft
              </Button>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
