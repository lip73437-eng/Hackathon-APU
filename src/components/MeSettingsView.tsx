"use client";

import { type FormEvent, useState } from "react";
import {
  type FeedbackCategory,
  type LanguageCode,
  OFFICIAL_GRAB_ENTRY_URL,
  type PlatformRole,
  type PlatformState,
  type ReportRecord,
  type WhoCanMessage,
  addReportEvidence,
  canViewReport,
  requestReportReview,
  submitAppeal,
  submitFeedback,
  unblockUser,
  withdrawReport,
} from "@/lib/domain";
import { type StudentProfile } from "@/lib/appwrite";
import { formatReportStatusLabel, tr } from "@/lib/i18n";
import { Badge, Button, Dialog, PageTitle, Panel } from "./ui";

type MeSubTab =
  | "overview"
  | "my_reports"
  | "notices_appeals"
  | "settings_account"
  | "settings_preferences"
  | "settings_notifications"
  | "settings_privacy"
  | "settings_safety"
  | "settings_feedback"
  | "settings_about";

const FAQ_ITEMS = [
  {
    q: "Does AtoX dispatch cars or collect ride fares?",
    a: "No. AtoX only helps students find fellow passengers and agree on time, pickup bay, and cost-split expectations. Booking, vehicles, fares, and transport safety features happen inside Grab.",
  },
  {
    q: "Is a ride group organizer a driver?",
    a: "No. The Organizer is a fellow passenger too. Terms like Driver or Car owner are not used because nobody provides a private vehicle through AtoX.",
  },
  {
    q: "How do we move from AtoX to Grab?",
    a: "Once every accepted participant confirms the agreement, the group reaches ready_to_book. The designated Booking coordinator copies the trip summary and clicks Open Grab to book on Grab.",
  },
  {
    q: "Is Grab Group Ride or multi-stop always available?",
    a: "No. Malaysia Grab materials describe certain multi-pickup or multi-dropoff patterns, but actual availability depends on Grab's app for your route, passenger count, luggage, and account.",
  },
  {
    q: "What is the difference between Planned departure and booking in Grab?",
    a: "Planned departure in AtoX only records when passengers intend to meet. It is not a scheduled vehicle booking in Grab.",
  },
  {
    q: "What happens if time, cost quote, or members change?",
    a: "Editing terms increments agreement_version and resets other members to Needs reconfirmation. The group cannot proceed to ready_to_book until everyone re-confirms. Leaving frees open group places.",
  },
  {
    q: "What if someone cancels in AtoX after booking in Grab?",
    a: "Cancelling inside AtoX only updates coordination state. You must cancel or modify the booking directly inside Grab; AtoX does not compute refunds.",
  },
  {
    q: "How do reports, AI review assist, and appeals work?",
    a: "You choose specific messages or attachments and must explicitly grant consent before submission. You can track status in Me → My reports, request one follow-up review, and noticed users can file appeals in Account notices & appeals.",
  },
  {
    q: "What is real vs simulated in this prototype?",
    a: "Server Gemini AI (`/api/analyze`) and Appwrite `.edu.my` Email OTP are live integrations; demo profiles, moderation queue cases, and sample rides are synthetic browser-local data.",
  },
];

export function MeSettingsView({
  platform,
  student,
  updatePlatform,
  onNavigate,
  onSignOut,
  onOpenAuth,
  onToast,
}: {
  platform: PlatformState;
  role: PlatformRole;
  student: StudentProfile | null;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onNavigate: (section: string) => void;
  onSignOut: () => void;
  onOpenAuth: () => void;
  onToast: (message: string) => void;
}) {
  const me = platform.users[platform.currentUserId];
  const [tab, setTab] = useState<MeSubTab>("overview");
  const [reportFilter, setReportFilter] = useState<"all" | "open" | "resolved">("all");
  const [selectedReportId, setSelectedReportId] = useState<string>("");
  const [extraNote, setExtraNote] = useState("");
  const [reviewReqNote, setReviewReqNote] = useState("");
  const [appealReason, setAppealReason] = useState("");
  const [appealNoticeId, setAppealNoticeId] = useState("");

  // Edit profile state
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [editName, setEditName] = useState(me?.name ?? "Demo Student");
  const [editUni, setEditUni] = useState(me?.university ?? "Asia Pacific University (APU)");
  const [editBio, setEditBio] = useState(me?.bio ?? "");

  // Feedback form state
  const [fbCategory, setFbCategory] = useState<FeedbackCategory>("Feature request");
  const [fbTitle, setFbTitle] = useState("");
  const [fbDesc, setFbDesc] = useState("");
  const [fbContact, setFbContact] = useState("");

  const myReports = platform.reports
    .filter((r) => r.reporterId === me.id && canViewReport(me, r))
    .filter((r) => {
      if (reportFilter === "open") {
        return r.status === "submitted" || r.status === "reviewing" || r.status === "awaiting_evidence";
      }
      if (reportFilter === "resolved") {
        return r.status === "action_taken" || r.status === "insufficient_evidence" || r.status === "no_violation" || r.status === "withdrawn";
      }
      return true;
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const activeReport: ReportRecord | undefined =
    myReports.find((r) => r.id === selectedReportId) ?? myReports[0];

  const myNotices = platform.accountNotices.filter((n) => n.userId === me.id);
  const myFeedback = platform.feedback.filter((f) => f.userId === me.id);
  const myNotifications = platform.notifications.filter((n) => n.userId === me.id);
  const unreadSafetyUpdates = myReports.filter(
    (r) => r.status === "awaiting_evidence" || r.status === "action_taken" || r.status === "insufficient_evidence" || r.status === "no_violation"
  ).length;

  const myJoinedGroups = platform.rideGroups.filter(
    (g) =>
      g.participants.some((p) => p.userId === me.id) ||
      g.joinRequests.some((r) => r.requesterId === me.id && r.status === "pending")
  );
  const myJoinedDeals = platform.mealDeals.filter((d) => d.participantUserIds.includes(me.id));
  const myJoinedMealPlans = platform.mealPlans.filter((p) => p.joinedUserIds.includes(me.id));

  function saveProfile(e: FormEvent) {
    e.preventDefault();
    updatePlatform((curr) => ({
      ...curr,
      users: {
        ...curr.users,
        [me.id]: {
          ...curr.users[me.id],
          name: editName.trim() || curr.users[me.id].name,
          university: editUni.trim() || curr.users[me.id].university,
          bio: editBio.trim(),
        },
      },
    }));
    setShowEditProfile(false);
    onToast("Profile updated locally.");
  }

  function handleFeedbackSubmit(e: FormEvent) {
    e.preventDefault();
    if (!fbTitle.trim() || !fbDesc.trim()) return;
    let newId = "";
    updatePlatform((curr) => {
      const res = submitFeedback(curr, {
        userId: curr.currentUserId,
        category: fbCategory,
        title: fbTitle,
        description: fbDesc,
        pagePath: `/me/${tab}`,
        replyContact: fbContact,
      });
      newId = res.entry.id;
      return res.state;
    });
    setFbTitle("");
    setFbDesc("");
    setFbContact("");
    onToast(`Feedback ${newId} saved in this demo only.`);
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="ME · ACCOUNT, SAFETY & SETTINGS"
        title="Me"
        description="Manage your profile, active plans, reports you submitted, account notices, privacy controls, and prototype settings."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setShowEditProfile(true)}>
              Edit profile
            </Button>
            {student ? (
              <Button variant="secondary" onClick={onSignOut}>Sign out</Button>
            ) : (
              <Button onClick={onOpenAuth}>Verify student email</Button>
            )}
          </div>
        }
      />

      {/* Me Navigation Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["overview", "Me overview"],
            ["my_reports", `My reports (${myReports.length})`],
            ["notices_appeals", `Account notices & appeals (${myNotices.length})`],
            ["settings_account", "Settings · Account"],
            ["settings_preferences", "Preferences (EN/中文)"],
            ["settings_notifications", `Notifications (${myNotifications.filter((n) => !n.read).length})`],
            ["settings_privacy", "Privacy & Blocked"],
            ["settings_safety", "Safety & FAQ"],
            ["settings_feedback", "Feedback & creators"],
            ["settings_about", "About & Demo guide"],
          ] as Array<[MeSubTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
              tab === key
                ? "bg-[#111318] text-white"
                : "border border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
          <Panel className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111318] text-lg font-semibold text-white">
                {(student?.name ?? me.name).slice(0, 1)}
              </span>
              <div>
                <h2 className="font-semibold">{student?.name ?? me.name}</h2>
                <p className="text-xs text-gray-600">{student?.university ?? me.university}</p>
              </div>
            </div>
            <p className="text-xs leading-5 text-gray-600">{me.bio}</p>
            <div className="border-t border-gray-100 pt-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-600">Email verification</span>
                {student ? <Badge tone="green">Verified (.edu.my OTP)</Badge> : <Badge tone="amber">Unverified · Demo</Badge>}
              </div>
              <p className="mt-2 text-[11px] text-gray-500">
                Email verification confirms campus email ownership only — not background checks or safety guarantees.
              </p>
            </div>
          </Panel>

          <div className="space-y-5">
            {/* Highlighted My reports card required by Sec 6.2 */}
            <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold">My reports</h2>
                  {unreadSafetyUpdates > 0 && <Badge tone="blue">{unreadSafetyUpdates} updated</Badge>}
                </div>
                <p className="mt-1 text-xs text-gray-600">
                  Track reports you submitted ({tr(platform.language, "reportSla")}). Reports submitted against you are never mixed here.
                </p>
              </div>
              <Button variant="secondary" onClick={() => setTab("my_reports")}>Open My reports</Button>
            </Panel>

            <Panel className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">My plans & requests</h2>
                <Badge>{myJoinedGroups.length + myJoinedDeals.length + myJoinedMealPlans.length} active</Badge>
              </div>
              {myJoinedGroups.length + myJoinedDeals.length + myJoinedMealPlans.length === 0 ? (
                <p className="text-xs text-gray-600">No active ride groups or meal plans yet.</p>
              ) : (
                <div className="divide-y divide-gray-100 text-xs">
                  {myJoinedGroups.map((g) => (
                    <div key={g.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-gray-900">{g.title}</p>
                        <p className="text-gray-600">{g.departureDate} {g.preferredTime} MYT · {g.lifecycle}</p>
                      </div>
                      <Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => onNavigate("rides")}>Open</Button>
                    </div>
                  ))}
                  {myJoinedDeals.map((d) => (
                    <div key={d.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-gray-900">{d.title}</p>
                        <p className="text-gray-600">{d.status} · {d.paymentNotice}</p>
                      </div>
                      <Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => onNavigate("meals")}>Open</Button>
                    </div>
                  ))}
                  {myJoinedMealPlans.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-semibold text-gray-900">{p.title}</p>
                        <p className="text-gray-600">{p.mode} · {p.cutoffOrTimeKL}</p>
                      </div>
                      <Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => onNavigate("meals")}>Open</Button>
                    </div>
                  ))}
                </div>
              )}
            </Panel>

            <Panel className="grid gap-4 p-5 sm:grid-cols-2">
              <div className="rounded-xl bg-[#f5f7fb] p-4 text-xs">
                <p className="text-gray-500">My posts</p>
                <p className="mt-1 text-2xl font-semibold">{platform.posts.filter((p) => p.authorId === me.id).length}</p>
              </div>
              <div className="rounded-xl bg-[#f5f7fb] p-4 text-xs">
                <p className="text-gray-500">Saved posts</p>
                <p className="mt-1 text-2xl font-semibold">{platform.savedPostIds.length}</p>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === "my_reports" && (
        <Panel className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">My reports (submitted by you)</h2>
              <p className="text-xs text-gray-600">{tr(platform.language, "reportSla")}. Insufficient evidence is kept distinct from No violation found.</p>
            </div>
            <div className="flex gap-2">
              {(["all", "open", "resolved"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setReportFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                    reportFilter === f ? "bg-gray-900 text-white" : "bg-gray-100 text-gray-700"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {myReports.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-200 p-6 text-xs text-gray-600">
              You have not submitted any reports matching this filter. When you report a message, post, or group, updates appear here (never mixed with synthetic third-party records).
            </div>
          ) : (
            <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
              <div className="space-y-2">
                {myReports.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setSelectedReportId(r.id)}
                    className={`w-full rounded-xl border p-3 text-left text-xs ${
                      activeReport?.id === r.id ? "border-gray-900 bg-gray-50" : "border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{r.id}</span>
                      <Badge tone={r.status === "action_taken" ? "green" : r.status === "awaiting_evidence" ? "amber" : "blue"}>
                        {formatReportStatusLabel(platform.language, r.status)}
                      </Badge>
                    </div>
                    <p className="mt-1 truncate text-gray-700">{r.targetSummaryPublic}</p>
                    <p className="mt-1 text-[11px] text-gray-500">Updated {r.updatedAt.slice(0, 16).replace("T", " ")}</p>
                  </button>
                ))}
              </div>

              {activeReport && (
                <div className="space-y-4 rounded-2xl border border-gray-200 p-4 text-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2 border-b border-gray-100 pb-3">
                    <div>
                      <h3 className="text-sm font-semibold">{activeReport.id} · {activeReport.category}</h3>
                      <p className="text-gray-600">Target summary: {activeReport.targetSummaryPublic}</p>
                    </div>
                    <Badge tone={activeReport.status === "action_taken" ? "green" : "blue"}>
                      {formatReportStatusLabel(platform.language, activeReport.status)}
                    </Badge>
                  </div>

                  {activeReport.decisions[0] && (
                    <div className="rounded-xl bg-[#f5f7fb] p-3">
                      <p className="font-semibold text-gray-900">Decision summary</p>
                      <p className="mt-1 text-gray-700">{activeReport.decisions[0].decisionReason}</p>
                    </div>
                  )}

                  <div>
                    <p className="font-semibold text-gray-800">Submitted evidence ({activeReport.evidence.length})</p>
                    <ul className="mt-1.5 space-y-1 text-gray-600">
                      {activeReport.evidence.map((e) => (
                        <li key={e.id}>• [v{e.version}] {e.label}: {e.contentOrSummary}</li>
                      ))}
                    </ul>
                  </div>

                  {/* Add supplemental evidence */}
                  {(activeReport.status === "submitted" ||
                    activeReport.status === "reviewing" ||
                    activeReport.status === "awaiting_evidence" ||
                    activeReport.status === "insufficient_evidence") && (
                    <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-3">
                      <input
                        value={extraNote}
                        onChange={(e) => setExtraNote(e.target.value)}
                        placeholder="Add supplemental context or quote as a new evidence version"
                        className="min-w-[220px] flex-1 rounded-xl border border-gray-200 px-3 py-2"
                      />
                      <Button
                        variant="secondary"
                        className="min-h-9 px-3 text-xs"
                        onClick={() => {
                          if (!extraNote.trim()) return;
                          updatePlatform((curr) =>
                            addReportEvidence(curr, {
                              reportId: activeReport.id,
                              actorId: me.id,
                              note: extraNote,
                              evidenceItems: [
                                {
                                  kind: "message",
                                  label: "Supplemental reporter note",
                                  contentOrSummary: extraNote.trim(),
                                  verifiedByPlatform: false,
                                },
                              ],
                            }).state
                          );
                          setExtraNote("");
                          onToast("Supplemental evidence added (previous version preserved).");
                        }}
                      >
                        Add evidence
                      </Button>
                    </div>
                  )}

                  {/* Withdraw OR Follow-up review request */}
                  <div className="flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                    {(activeReport.status === "submitted" ||
                      activeReport.status === "reviewing" ||
                      activeReport.status === "awaiting_evidence") && (
                      <Button
                        variant="danger"
                        className="min-h-9 px-3 text-xs"
                        onClick={() => {
                          updatePlatform((curr) => withdrawReport(curr, { reportId: activeReport.id, actorId: me.id }).state);
                          onToast("Report withdrawn (history preserved).");
                        }}
                      >
                        Withdraw report
                      </Button>
                    )}

                    {(activeReport.status === "action_taken" ||
                      activeReport.status === "insufficient_evidence" ||
                      activeReport.status === "no_violation") &&
                      activeReport.reviewRequestStatus === "none" && (
                        <>
                          <input
                            value={reviewReqNote}
                            onChange={(e) => setReviewReqNote(e.target.value)}
                            placeholder="Reason for follow-up review request"
                            className="min-w-[200px] flex-1 rounded-xl border border-gray-200 px-3 py-2"
                          />
                          <Button
                            variant="secondary"
                            className="min-h-9 px-3 text-xs"
                            onClick={() => {
                              updatePlatform((curr) =>
                                requestReportReview(curr, {
                                  reportId: activeReport.id,
                                  actorId: me.id,
                                  reason: reviewReqNote || "Requesting second review with updated evidence",
                                }).state
                              );
                              setReviewReqNote("");
                              onToast("Review request submitted.");
                            }}
                          >
                            Request follow-up review
                          </Button>
                        </>
                      )}

                    {activeReport.reviewRequestStatus !== "none" && (
                      <Badge tone="purple">Review request: {activeReport.reviewRequestStatus}</Badge>
                    )}
                  </div>

                  <div>
                    <p className="font-semibold text-gray-800">Timeline</p>
                    <ul className="mt-1 space-y-1 text-gray-600">
                      {activeReport.timeline.map((t, i) => (
                        <li key={i}>• [{t.actor}] {t.summary}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </Panel>
      )}

      {tab === "notices_appeals" && (
        <Panel className="space-y-4 p-5 sm:p-6">
          <h2 className="text-base font-semibold">Account notices & appeals</h2>
          <p className="text-xs text-gray-600">
            Shows policy notices affecting your account (reporter identity stays private). Appeals are reviewed by a separate demo reviewer without erasing history.
          </p>
          {myNotices.length === 0 ? (
            <p className="rounded-xl border border-dashed border-gray-200 p-4 text-xs text-gray-600">
              No active or past account notices on {me.name}.
            </p>
          ) : (
            <div className="space-y-3">
              {myNotices.map((n) => (
                <div key={n.id} className="rounded-xl border border-gray-200 p-4 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <strong>{n.affectedCapability.replace(/_/g, " ")} ({n.ruleReference})</strong>
                    <Badge tone={n.status === "active" ? "red" : "green"}>{n.status}</Badge>
                  </div>
                  <p className="text-gray-700">Reason: {n.reason}</p>
                  {n.status === "active" && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <input
                        value={appealNoticeId === n.id ? appealReason : ""}
                        onChange={(e) => { setAppealNoticeId(n.id); setAppealReason(e.target.value); }}
                        placeholder="Explain why this decision should be reconsidered"
                        className="min-w-[220px] flex-1 rounded-xl border border-gray-200 px-3 py-2"
                      />
                      <Button
                        variant="secondary"
                        className="min-h-9 px-3 text-xs"
                        onClick={() => {
                          if (!appealReason.trim()) return;
                          updatePlatform((curr) =>
                            submitAppeal(curr, {
                              reportId: n.reportId,
                              appellantId: me.id,
                              reason: appealReason,
                              additionalNote: "Submitted from Me → Account notices & appeals",
                            }).state
                          );
                          setAppealReason("");
                          onToast("Appeal submitted for independent review.");
                        }}
                      >
                        Submit appeal
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </Panel>
      )}

      {tab === "settings_account" && (
        <Panel className="space-y-4 p-5 sm:p-6 text-xs">
          <h2 className="text-base font-semibold">Settings · Account</h2>
          <p><strong>Display name:</strong> {student?.name ?? me.name}</p>
          <p><strong>Campus:</strong> {student?.university ?? me.university}</p>
          <p><strong>Email:</strong> {student?.email ?? me.email}</p>
          <p><strong>Verification service:</strong> {student ? "Appwrite Email OTP verified" : "Unverified demo profile (click Verify student email above)"}</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowEditProfile(true)}>Edit profile</Button>
            {student && <Button variant="danger" onClick={onSignOut}>Sign out</Button>}
          </div>
        </Panel>
      )}

      {tab === "settings_preferences" && (
        <Panel className="space-y-4 p-5 sm:p-6 text-xs">
          <h2 className="text-base font-semibold">Settings · Preferences</h2>
          <div className="flex flex-wrap items-center gap-3">
            <span>Interface language:</span>
            {(["en", "zh"] as LanguageCode[]).map((code) => (
              <Button
                key={code}
                variant={platform.language === code ? "primary" : "secondary"}
                className="min-h-9 px-4 text-xs"
                onClick={() => {
                  updatePlatform((curr) => ({ ...curr, language: code }));
                  onToast(code === "zh" ? "界面主流程已切换为中文。" : "Language switched to English.");
                }}
              >
                {code === "en" ? "English" : "简体中文"}
              </Button>
            ))}
          </div>
          <p className="text-gray-600"><strong>Time zone:</strong> Asia/Kuala_Lumpur (MYT / UTC+8)</p>
          <p className="text-gray-600"><strong>Appearance:</strong> Light Apple-style surface (locked per design spec).</p>
        </Panel>
      )}

      {tab === "settings_notifications" && (
        <Panel className="space-y-4 p-5 sm:p-6 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Settings · Notifications (In-app)</h2>
              <p className="text-gray-600">OS/browser push notifications are not connected; safety and ride alerts stay here in-app.</p>
            </div>
            <Button
              variant="secondary"
              className="min-h-8 px-3 text-xs"
              onClick={() =>
                updatePlatform((curr) => ({
                  ...curr,
                  notifications: curr.notifications.map((n) =>
                    n.userId === me.id ? { ...n, read: true } : n
                  ),
                }))
              }
            >
              Mark all read
            </Button>
          </div>
          <div className="divide-y divide-gray-100">
            {myNotifications.map((n) => (
              <div key={n.id} className="flex items-center justify-between gap-3 py-2.5">
                <div>
                  <p className="font-semibold text-gray-900">{n.title} {!n.read && <Badge tone="blue" className="ml-1">New</Badge>}</p>
                  <p className="text-gray-600">{n.body}</p>
                </div>
                <Button variant="quiet" className="min-h-8 px-2.5 text-xs" onClick={() => onNavigate(n.linkSection)}>
                  Open
                </Button>
              </div>
            ))}
            {myNotifications.length === 0 && <p className="py-4 text-gray-500">No notifications yet.</p>}
          </div>
        </Panel>
      )}

      {tab === "settings_privacy" && (
        <Panel className="space-y-5 p-5 sm:p-6 text-xs">
          <h2 className="text-base font-semibold">Settings · Privacy & Blocked accounts</h2>
          <p className="text-gray-600">
            These settings actively control who can message you and whether your rides appear in campus recommendations. Exact pickup bays stay hidden until a request is accepted. We never ask for NRIC or passport numbers.
          </p>
          <label className="block max-w-sm font-medium text-gray-700">
            Who can message me
            <select
              value={me.privacy.whoCanMessage}
              onChange={(e) => {
                const next = e.target.value as WhoCanMessage;
                updatePlatform((curr) => ({
                  ...curr,
                  users: {
                    ...curr.users,
                    [me.id]: { ...curr.users[me.id], privacy: { ...curr.users[me.id].privacy, whoCanMessage: next } },
                  },
                }));
                onToast(`Messaging policy set to ${next.replace(/_/g, " ")}.`);
              }}
              className="mt-1.5 w-full rounded-xl border border-gray-200 px-3 py-2"
            >
              <option value="everyone">Everyone in campus demo</option>
              <option value="accepted_members">Accepted ride group members only</option>
              <option value="nobody">Nobody (block new direct messages)</option>
            </select>
          </label>
          <label className="flex cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={me.privacy.showInCampusRecommendations}
              onChange={(e) =>
                updatePlatform((curr) => ({
                  ...curr,
                  users: {
                    ...curr.users,
                    [me.id]: {
                      ...curr.users[me.id],
                      privacy: { ...curr.users[me.id].privacy, showInCampusRecommendations: e.target.checked },
                    },
                  },
                }))
              }
            />
            <span>Show my groups in campus recommendations</span>
          </label>

          <div className="border-t border-gray-100 pt-4">
            <h3 className="font-semibold text-gray-900">Blocked accounts ({me.blockedUserIds.length})</h3>
            {me.blockedUserIds.length === 0 ? (
              <p className="mt-1 text-gray-500">No blocked accounts.</p>
            ) : (
              <ul className="mt-2 space-y-2">
                {me.blockedUserIds.map((bid) => (
                  <li key={bid} className="flex items-center justify-between rounded-xl border border-gray-200 px-3 py-2">
                    <span>{platform.users[bid]?.name ?? bid}</span>
                    <Button
                      variant="secondary"
                      className="min-h-8 px-3 text-xs"
                      onClick={() => {
                        updatePlatform((curr) => unblockUser(curr, me.id, bid));
                        onToast("Account unblocked.");
                      }}
                    >
                      Unblock
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Panel>
      )}

      {tab === "settings_safety" && (
        <Panel className="space-y-4 p-5 sm:p-6 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold">Safety & support · Help & FAQ</h2>
            <div className="flex gap-2">
              <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => setTab("my_reports")}>My reports</Button>
              <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => setTab("notices_appeals")}>Appeals</Button>
            </div>
          </div>
          <div className="space-y-3">
            {FAQ_ITEMS.map((item, idx) => (
              <div key={idx} className="rounded-xl bg-[#f5f7fb] p-3.5">
                <p className="font-semibold text-gray-950">{item.q}</p>
                <p className="mt-1 leading-5 text-gray-700">{item.a}</p>
              </div>
            ))}
          </div>
        </Panel>
      )}

      {tab === "settings_feedback" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Panel className="p-5 sm:p-6">
            <h2 className="text-base font-semibold">Feedback & creators</h2>
            <p className="mt-1 text-xs text-gray-600">
              No fabricated external team email is shown. Submissions receive a local <code>feedback_id</code> and are marked <strong>Saved in this demo only</strong>.
            </p>
            <form onSubmit={handleFeedbackSubmit} className="mt-4 space-y-3 text-xs">
              <label className="block font-medium text-gray-700">Type
                <select value={fbCategory} onChange={(e) => setFbCategory(e.target.value as FeedbackCategory)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2">
                  <option value="Feature request">Feature request</option>
                  <option value="Bug">Bug</option>
                  <option value="General">General</option>
                </select>
              </label>
              <label className="block font-medium text-gray-700">Title
                <input required value={fbTitle} onChange={(e) => setFbTitle(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <label className="block font-medium text-gray-700">Description
                <textarea required rows={3} value={fbDesc} onChange={(e) => setFbDesc(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 p-3" />
              </label>
              <label className="block font-medium text-gray-700">Optional reply contact (private, never public)
                <input value={fbContact} onChange={(e) => setFbContact(e.target.value)} placeholder="Optional email / handle" className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
              </label>
              <Button type="submit">Submit feedback (demo)</Button>
            </form>
          </Panel>

          <Panel className="p-5 sm:p-6">
            <h2 className="text-base font-semibold">My feedback ({myFeedback.length})</h2>
            <div className="mt-3 space-y-2 text-xs">
              {myFeedback.map((f) => (
                <div key={f.id} className="rounded-xl border border-gray-200 p-3">
                  <div className="flex items-center justify-between">
                    <strong>{f.id} · {f.title}</strong>
                    <Badge tone="amber">{f.status}</Badge>
                  </div>
                  <p className="mt-1 text-gray-600">{f.description}</p>
                  <p className="mt-1 text-[11px] text-gray-500">{f.storageScope}</p>
                </div>
              ))}
              {myFeedback.length === 0 && <p className="text-gray-500">No feedback saved yet.</p>}
            </div>
          </Panel>
        </div>
      )}

      {tab === "settings_about" && (
        <Panel className="space-y-4 p-5 sm:p-6 text-xs">
          <h2 className="text-base font-semibold">About AtoX Campus (v2026.12.06)</h2>
          <p className="leading-5 text-gray-700">{tr(platform.language, "bookingBoundary")}</p>
          <p className="text-gray-600">
            AI privacy note: Authorized messages sent to Plan with AI, chat translation, or AI report assist go to the server `/api/analyze` route (Gemini model when configured). No automatic full-history chat scanning runs in the background.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => onNavigate("demo-guide")}>Open Demo guide / About the prototype</Button>
            <a
              href={OFFICIAL_GRAB_ENTRY_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 items-center rounded-full border border-gray-300 px-4 py-2 font-medium text-gray-800 hover:bg-gray-50"
            >
              Official Grab Malaysia ↗
            </a>
          </div>
        </Panel>
      )}

      {showEditProfile && (
        <Dialog title="Edit profile" onClose={() => setShowEditProfile(false)}>
          <form onSubmit={saveProfile} className="space-y-3 text-xs">
            <label className="block font-medium text-gray-700">Display name
              <input required value={editName} onChange={(e) => setEditName(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">University / Campus
              <input required value={editUni} onChange={(e) => setEditUni(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2" />
            </label>
            <label className="block font-medium text-gray-700">Bio
              <textarea rows={3} value={editBio} onChange={(e) => setEditBio(e.target.value)} className="mt-1 w-full rounded-xl border border-gray-200 p-3" />
            </label>
            <div className="flex justify-end gap-2">
              <Button variant="quiet" onClick={() => setShowEditProfile(false)}>Cancel</Button>
              <Button type="submit">Save</Button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}
