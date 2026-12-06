"use client";

import { type FormEvent, useEffect, useState, useSyncExternalStore } from "react";
import {
  type StudentProfile,
  loadCurrentStudentProfile,
  sendStudentEmailOtp,
  signOutStudent,
  verifyStudentOtpAndSync,
} from "@/lib/appwrite";
import {
  type DemoScenarioKey,
  type PlatformRole,
  type PlatformState,
  buildDemoPlatformState,
  canSendMessage,
  formatKLDate,
  formatKLTime,
  getConfirmedPeopleCount,
  getOpenGroupPlaces,
  matchRideGroups,
} from "@/lib/domain";
import { tr } from "@/lib/i18n";
import type { TripDraft } from "@/lib/rules";
import { DemoGuideView } from "./DemoGuideView";
import { CommunityPage, MealsPage, MerchantPortalPage } from "./MealsAndCommunityView";
import { MeSettingsView } from "./MeSettingsView";
import { ReviewerDashboard } from "./ReviewerDashboard";
import { RideGroupsView } from "./RideGroupsView";
import { ReportModal, type ReportTargetDraft, TripAiModal } from "./SafetyModals";
import { GhostTitle, TiltCard } from "./StartaleEffects";
import { Badge, Button, Dialog, PageTitle, Panel, classNames } from "./ui";

const STORAGE_KEY = "atox_campus_platform_v2";
const EMPTY_SUBSCRIBE = () => () => {};

let cachedRaw: string | null | undefined;
let cachedParsed: PlatformState | null = null;
const SSR_SAFE_SEED_DATE = new Date("2026-12-06T00:00:00+08:00");
const serverSnapshot = buildDemoPlatformState("default", SSR_SAFE_SEED_DATE);
const listeners = new Set<() => void>();

function getSnapshot(): PlatformState {
  if (typeof window === "undefined") return serverSnapshot;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw !== cachedRaw) {
      cachedRaw = raw;
      cachedParsed = raw ? (JSON.parse(raw) as PlatformState) : buildDemoPlatformState("default");
    }
    return cachedParsed ?? serverSnapshot;
  } catch {
    return serverSnapshot;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function writePlatformUpdate(updater: (current: PlatformState) => PlatformState) {
  const curr = getSnapshot();
  const next = updater(curr);
  if (typeof window !== "undefined") {
    try {
      const json = JSON.stringify(next);
      window.localStorage.setItem(STORAGE_KEY, json);
      cachedRaw = json;
      cachedParsed = next;
    } catch {
      cachedParsed = next;
    }
  }
  listeners.forEach((l) => l());
}

export default function PlatformApp() {
  const hydrated = useSyncExternalStore(EMPTY_SUBSCRIBE, () => true, () => false);
  const platform = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);

  const [role, setRole] = useState<PlatformRole>("student");
  const [section, setSection] = useState<string>("home");
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [clientNowMs, setClientNowMs] = useState<number | null>(null);
  const [toast, setToast] = useState("");
  const [showTripAi, setShowTripAi] = useState(false);
  const [pendingTripDraft, setPendingTripDraft] = useState<TripDraft | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTargetDraft | null>(null);
  const [showDemoMenu, setShowDemoMenu] = useState(false);

  // Auth modal
  const [showAuth, setShowAuth] = useState(false);
  const [authStep, setAuthStep] = useState<"email" | "otp">("email");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingUserId, setPendingUserId] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => setClientNowMs(Date.now()));
    if (!window.localStorage.getItem(STORAGE_KEY)) {
      writePlatformUpdate(() => buildDemoPlatformState("default", new Date()));
    }
    let active = true;
    void loadCurrentStudentProfile().then((profile) => {
      if (active && profile) setStudent(profile);
    });
    return () => {
      window.cancelAnimationFrame(raf);
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(""), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const me = platform.users[platform.currentUserId] ?? platform.users["user-student-you"];
  const unreadAlerts = platform.notifications.filter((n) => n.userId === me.id && !n.read).length;

  const studentNav = [
    { id: "home", label: tr(platform.language, "navHome"), icon: "⌂" },
    { id: "rides", label: tr(platform.language, "navRides"), icon: "↗" },
    { id: "meals", label: tr(platform.language, "navMeals"), icon: "◉" },
    { id: "community", label: tr(platform.language, "navCommunity"), icon: "▤" },
    { id: "messages", label: tr(platform.language, "navMessages"), icon: "✉", badge: unreadAlerts },
    { id: "profile", label: tr(platform.language, "navMe"), icon: "◌" },
  ];

  const activeNav =
    role === "merchant"
      ? [
          { id: "merchant", label: tr(platform.language, "navMerchant"), icon: "⌂" },
          { id: "profile", label: tr(platform.language, "navMe"), icon: "◌" },
        ]
      : role === "reviewer"
        ? [
            { id: "reviewer", label: tr(platform.language, "navReviewer"), icon: "◈" },
            { id: "demo-guide", label: "Demo guide", icon: "ⓘ" },
          ]
        : studentNav;

  function switchRole(nextRole: PlatformRole) {
    setRole(nextRole);
    if (nextRole === "merchant") setSection("merchant");
    else if (nextRole === "reviewer") setSection("reviewer");
    else setSection("home");
    setToast(`Switched demo view to ${nextRole} (synthetic workspace).`);
  }

  function resetSyntheticDemo(scenario: DemoScenarioKey, targetSection?: string) {
    const fresh = buildDemoPlatformState(scenario);
    writePlatformUpdate((curr) => ({
      ...fresh,
      language: curr.language,
      // Keep non-synthetic user-created items when resetting synthetic items
      rideGroups: [
        ...curr.rideGroups.filter((g) => !g.isSynthetic),
        ...fresh.rideGroups,
      ],
      posts: [...curr.posts.filter((p) => !p.isSynthetic), ...fresh.posts],
      reports: [...curr.reports.filter((r) => !r.isSynthetic), ...fresh.reports],
      feedback: curr.feedback,
      testEvidence: curr.testEvidence,
    }));
    if (scenario === "C_otp_scam_report" && !targetSection) {
      switchRole("reviewer");
    } else if (targetSection) {
      if (targetSection === "reviewer") setRole("reviewer");
      else if (targetSection === "merchant") setRole("merchant");
      else setRole("student");
      setSection(targetSection);
    }
    setShowDemoMenu(false);
    setToast(`Loaded demo scenario (${scenario}).`);
  }

  async function handleAuthSubmit(e: FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError("");
    try {
      if (authStep === "email") {
        const res = await sendStudentEmailOtp(email);
        setPendingUserId(res.userId);
        setAuthStep("otp");
        setToast(`6-digit OTP sent to ${res.email}.`);
      } else {
        const profile = await verifyStudentOtpAndSync({
          userId: pendingUserId,
          otp,
          email,
          name: displayName,
        });
        setStudent(profile);
        setShowAuth(false);
        setAuthStep("email");
        setToast("Student email verified via Appwrite OTP.");
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleSignOut() {
    await signOutStudent();
    setStudent(null);
    setToast("Signed out. Synthetic demo workspace remains available.");
  }

  function renderMain() {
    if (section === "demo-guide") {
      return (
        <DemoGuideView
          platform={platform}
          onResetScenario={(sc) => resetSyntheticDemo(sc)}
          onRunScenarioAndNavigate={(sc, sec) => resetSyntheticDemo(sc, sec)}
          updatePlatform={writePlatformUpdate}
          onToast={setToast}
        />
      );
    }
    if (section === "rides") {
      return (
        <RideGroupsView
          platform={platform}
          initialDraft={pendingTripDraft}
          clearInitialDraft={() => setPendingTripDraft(null)}
          updatePlatform={writePlatformUpdate}
          onOpenAi={() => setShowTripAi(true)}
          onOpenChat={() => setSection("messages")}
          onReport={(t) => setReportTarget(t)}
          onToast={setToast}
        />
      );
    }
    if (section === "meals") {
      return (
        <MealsPage
          platform={platform}
          role={role}
          updatePlatform={writePlatformUpdate}
          onToast={setToast}
        />
      );
    }
    if (section === "community") {
      return (
        <CommunityPage
          platform={platform}
          role={role}
          updatePlatform={writePlatformUpdate}
          onReport={(t) => setReportTarget(t)}
          onToast={setToast}
        />
      );
    }
    if (section === "messages") {
      return (
        <MessagesView
          platform={platform}
          updatePlatform={writePlatformUpdate}
          onReport={(t) => setReportTarget(t)}
          onToast={setToast}
        />
      );
    }
    if (section === "profile") {
      return (
        <MeSettingsView
          platform={platform}
          role={role}
          student={student}
          updatePlatform={writePlatformUpdate}
          onNavigate={setSection}
          onSignOut={() => void handleSignOut()}
          onOpenAuth={() => setShowAuth(true)}
          onToast={setToast}
        />
      );
    }
    if (section === "merchant") {
      return (
        <MerchantPortalPage
          platform={platform}
          role={role}
          updatePlatform={writePlatformUpdate}
          onToast={setToast}
        />
      );
    }
    if (section === "reviewer") {
      return (
        <ReviewerDashboard
          platform={platform}
          updatePlatform={writePlatformUpdate}
          onToast={setToast}
        />
      );
    }
    return (
      <HomePage
        platform={platform}
        nowDate={clientNowMs ? new Date(clientNowMs) : SSR_SAFE_SEED_DATE}
        updatePlatform={writePlatformUpdate}
        onNavigate={setSection}
        onOpenAi={() => setShowTripAi(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f5f7fb] text-[#111318]">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        {/* Desktop Sidebar */}
        <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 flex-col justify-between border-r border-gray-200/80 bg-white px-4 py-6 lg:flex">
          <div>
            <button
              onClick={() => {
                setRole("student");
                setSection("home");
              }}
              className="mb-7 flex w-full items-center gap-3 rounded-2xl px-2 py-1 text-left hover:bg-gray-50"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111318] text-base font-semibold text-white">
                A
              </span>
              <span>
                <span className="block text-sm font-semibold tracking-tight">{tr(platform.language, "brandName")}</span>
                <span className="block text-[10px] font-bold tracking-[0.16em] text-gray-500">
                  {tr(platform.language, "brandTag")}
                </span>
              </span>
            </button>

            <nav aria-label="Main navigation" className="space-y-1">
              {activeNav.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setSection(item.id)}
                  className={classNames(
                    "flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition",
                    section === item.id
                      ? "bg-[#111318] text-white"
                      : "text-gray-700 hover:bg-gray-100"
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <span aria-hidden>{item.icon}</span>
                    <span>{item.label}</span>
                  </span>
                  {"badge" in item && Number(item.badge) > 0 && (
                    <Badge tone="blue">{item.badge}</Badge>
                  )}
                </button>
              ))}
            </nav>
          </div>

          <div className="space-y-2 rounded-2xl border border-gray-200 bg-[#f8fafc] p-3.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-gray-900">Demo tools</span>
              <Badge tone="amber">{role}</Badge>
            </div>
            <p className="text-[11px] leading-4 text-gray-600">
              Synthetic local workspace. Switch demo roles or open Demo guide.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Button variant="secondary" className="min-h-8 px-2.5 text-[11px]" onClick={() => setShowDemoMenu(true)}>
                Scenarios & Role
              </Button>
              <Button variant="quiet" className="min-h-8 px-2.5 text-[11px]" onClick={() => setSection("demo-guide")}>
                Demo guide
              </Button>
            </div>
          </div>
        </aside>

        {/* Main Shell */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 border-b border-gray-200/80 bg-white/90 px-4 py-3 backdrop-blur-md sm:px-7 lg:px-10">
            <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-gray-600">
                <strong className="text-gray-950">APU · Bukit Jalil</strong>
                <span aria-hidden>/</span>
                <span>Asia/Kuala_Lumpur</span>
                {student && <Badge tone="green">Email OTP Verified</Badge>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => setShowDemoMenu(true)}>
                  Demo tools ({role})
                </Button>
                <Button
                  variant="secondary"
                  className="min-h-9 px-3 text-xs"
                  onClick={() =>
                    writePlatformUpdate((curr) => ({
                      ...curr,
                      language: curr.language === "en" ? "zh" : "en",
                    }))
                  }
                >
                  {platform.language === "en" ? "中文" : "EN"}
                </Button>
                {!student ? (
                  <Button className="min-h-9 px-3 text-xs" onClick={() => setShowAuth(true)}>
                    Verify .edu.my
                  </Button>
                ) : (
                  <Button variant="quiet" className="min-h-9 px-3 text-xs" onClick={() => setSection("profile")}>
                    {student.name}
                  </Button>
                )}
              </div>
            </div>
          </header>

          <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 pb-24 sm:px-7 lg:px-10 lg:pb-10">
            <div key={`${hydrated ? "h" : "s"}:${role}:${section}`} className="st-page-enter">
              {renderMain()}
            </div>
          </main>

          <footer className="mx-auto w-full max-w-[1280px] border-t border-gray-200/70 px-4 py-5 pb-24 text-[11px] leading-5 text-gray-600 sm:px-7 lg:px-10 lg:pb-6">
            {tr(platform.language, "bookingBoundary")}
          </footer>
        </div>
      </div>

      {/* Mobile Bottom Nav (375px / 390px support) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 grid grid-flow-col auto-cols-fr border-t border-gray-200 bg-white/95 px-1 py-2 backdrop-blur lg:hidden"
      >
        {activeNav.map((item) => (
          <button
            key={item.id}
            onClick={() => setSection(item.id)}
            className={classNames(
              "flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-medium",
              section === item.id ? "text-gray-950 font-semibold" : "text-gray-500"
            )}
          >
            <span className="text-sm">{item.icon}</span>
            <span className="w-full truncate text-center">{item.label}</span>
          </button>
        ))}
      </nav>

      {/* Toast Notification (placed cleanly above mobile nav) */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 max-w-sm rounded-xl bg-[#111318] px-4 py-3 text-xs text-white shadow-xl lg:bottom-6 lg:right-6"
        >
          {toast}
        </div>
      )}

      {/* Demo Tools Modal */}
      {showDemoMenu && (
        <Dialog
          title="Demo tools & synthetic role switch"
          subtitle="Public demo roles stay strictly isolated from live user accounts. Resetting clears only synthetic scenarios."
          onClose={() => setShowDemoMenu(false)}
        >
          <div className="space-y-4 text-xs">
            <div>
              <p className="font-semibold text-gray-800">Switch workspace view</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {(["student", "merchant", "reviewer", "traveler"] as PlatformRole[]).map((r) => (
                  <Button
                    key={r}
                    variant={role === r ? "primary" : "secondary"}
                    className="min-h-9 px-3 text-xs capitalize"
                    onClick={() => {
                      switchRole(r);
                      setShowDemoMenu(false);
                    }}
                  >
                    {r}
                  </Button>
                ))}
              </div>
            </div>
            <div className="border-t border-gray-100 pt-3">
              <p className="font-semibold text-gray-800">Load synthetic demo scenarios (relative MYT dates)</p>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => resetSyntheticDemo("A_same_route", "rides")}>
                  Scenario A: Same-route match
                </Button>
                <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => resetSyntheticDemo("B_flexible_route", "rides")}>
                  Scenario B: Flexible stops (Grab check)
                </Button>
                <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => resetSyntheticDemo("C_otp_scam_report", "reviewer")}>
                  Scenario C: OTP report → Reviewer
                </Button>
                <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => resetSyntheticDemo("D_insufficient_evidence", "profile")}>
                  Scenario D: Supplement & Review req
                </Button>
              </div>
            </div>
            <div className="flex flex-wrap justify-between gap-2 border-t border-gray-100 pt-3">
              <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => resetSyntheticDemo("default")}>
                Reset default demo
              </Button>
              <Button
                className="min-h-9 px-3 text-xs"
                onClick={() => {
                  setShowDemoMenu(false);
                  setSection("demo-guide");
                }}
              >
                Open Demo guide & Test evidence
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {/* Appwrite Email OTP Auth Modal */}
      {showAuth && (
        <Dialog
          title={authStep === "email" ? "Verify university email (.edu.my / .edu)" : "Enter 6-digit email OTP"}
          subtitle="Email verification uses Appwrite Email OTP and proves domain ownership only — not a background check."
          onClose={() => setShowAuth(false)}
        >
          <form onSubmit={(e) => void handleAuthSubmit(e)} className="space-y-4 text-xs">
            {authStep === "email" ? (
              <>
                <label className="block font-medium text-gray-700">
                  University email
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@mail.apu.edu.my"
                    className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
                  />
                </label>
                <label className="block font-medium text-gray-700">
                  Display name (optional)
                  <input
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your display name"
                    className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
                  />
                </label>
              </>
            ) : (
              <label className="block font-medium text-gray-700">
                6-digit verification code
                <input
                  required
                  inputMode="numeric"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="Enter OTP code"
                  className="mt-1.5 w-full rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
                />
              </label>
            )}
            {authError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{authError}</p>}
            <div className="flex justify-end gap-2">
              {authStep === "otp" && (
                <Button variant="quiet" onClick={() => setAuthStep("email")}>Back</Button>
              )}
              <Button type="submit" disabled={authBusy}>
                {authBusy ? "Please wait…" : authStep === "email" ? "Send OTP code" : "Verify"}
              </Button>
            </div>
          </form>
        </Dialog>
      )}

      {/* Unified Plan with AI Modal */}
      {showTripAi && (
        <TripAiModal
          onClose={() => setShowTripAi(false)}
          onApplyToSearch={(draft) => {
            setPendingTripDraft(draft);
            setShowTripAi(false);
            setSection("rides");
            setToast("Applied AI Trip draft to Ride groups search.");
          }}
          onCreateDraft={(draft) => {
            setPendingTripDraft(draft);
            setShowTripAi(false);
            setSection("rides");
            setToast("Loaded AI Trip draft in Ride groups — review and submit when ready.");
          }}
        />
      )}

      {/* Unified Multi-Step Report Modal */}
      {reportTarget && (
        <ReportModal
          platform={platform}
          target={reportTarget}
          updatePlatform={writePlatformUpdate}
          onClose={() => setReportTarget(null)}
          onNavigate={setSection}
          onToast={setToast}
        />
      )}
    </div>
  );
}

// ==========================================
// Home Screen (Matches Section 3 Exactly)
// ==========================================
function HomePage({
  platform,
  nowDate,
  updatePlatform,
  onNavigate,
  onOpenAi,
}: {
  platform: PlatformState;
  nowDate: Date;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onNavigate: (section: string) => void;
  onOpenAi: () => void;
}) {
  const me = platform.users[platform.currentUserId];
  const [showStepFree, setShowStepFree] = useState(platform.accessibilityRequired);

  const myUpcomingRides = platform.rideGroups.filter(
    (g) =>
      g.lifecycle !== "cancelled" &&
      (g.participants.some((p) => p.userId === me.id) ||
        g.joinRequests.some((r) => r.requesterId === me.id && r.status === "pending"))
  );
  const myUpcomingMeals = platform.mealDeals.filter((d) =>
    d.participantUserIds.includes(me.id)
  );

  // Real matched recommendations (never padded with unrelated Pavilion/Sri Petaling)
  const sampleMatches = matchRideGroups(
    platform.rideGroups,
    {
      pickupPoint: "APU Block C Pickup Bay",
      destination: "Bukit Jalil LRT",
      departureDate: platform.rideGroups[0]?.departureDate || formatKLDate(nowDate),
      preferredTime: "18:00",
      windowMinutes: 30,
      departureMode: "plan_ahead",
      partySize: 1,
      smallBags: 1,
      largeBags: 0,
      allowDifferentStops: false,
      accessibilityNeeded: showStepFree,
    },
    me,
    platform.users,
    nowDate
  );

  return (
    <div className="space-y-8">
      <div className="grid gap-6 xl:grid-cols-[1.55fr_0.85fr]">
        <section className="st-hero-rise-1 relative overflow-hidden rounded-[28px] bg-[#101114] p-7 text-white sm:p-9">
          <div className="st-glow-drift absolute -right-20 -top-32 h-80 w-80 rounded-full bg-blue-500/30 blur-3xl" />
          <div className="st-glow-drift absolute bottom-[-140px] right-[22%] h-72 w-72 rounded-full bg-cyan-300/15 blur-3xl [animation-delay:-1.2s]" />
          <div className="relative z-10 max-w-2xl lg:pr-44">
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <Badge tone="blue">{tr(platform.language, "heroBadge")}</Badge>
              <span className="text-[11px] text-white/70">APU · Bukit Jalil · MYT</span>
            </div>
            <GhostTitle delayMs={80}>
              <h1 className="max-w-xl text-[34px] font-semibold leading-[1.08] tracking-[-0.045em] sm:text-[46px]">
                {tr(platform.language, "heroTitle")}{" "}
                <span className="text-[#8ee7ff]">{tr(platform.language, "heroTitleAccent")}</span>
              </h1>
            </GhostTitle>
            <p className="mt-4 max-w-xl text-sm leading-7 text-white/80">
              {tr(platform.language, "heroSubtitle")}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                onClick={() => onNavigate("rides")}
                variant="secondary"
                className="st-cta-pill border-white !bg-white !text-gray-950 hover:!bg-gray-100"
              >
                {tr(platform.language, "ctaFindBuddies")} ↗
              </Button>
              <Button
                onClick={() => onNavigate("rides")}
                variant="secondary"
                className="st-cta-pill border-white/30 !bg-white/10 !text-white hover:!bg-white/20"
              >
                {tr(platform.language, "ctaCreateGroup")}
              </Button>
              <Button
                onClick={onOpenAi}
                variant="secondary"
                className="st-cta-pill border-cyan-300/40 !bg-cyan-400/15 !text-[#8ee7ff] hover:!bg-cyan-400/25"
              >
                ✦ {tr(platform.language, "ctaPlanWithAi")}
              </Button>
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-7 right-7 hidden h-44 w-44 items-center justify-center rounded-full border border-white/15 lg:flex">
            <div className="st-orbit-rotate absolute h-28 w-28 rounded-full border border-dashed border-white/25" />
            <div className="st-marker-pulse relative flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-lg text-gray-950">
              ↗
            </div>
          </div>
        </section>

        {/* Right Card: Optional Accessibility + Honest Grab Handoff Summary */}
        <div className="st-hero-rise-2 h-full">
          <TiltCard className="st-tilt-card h-full overflow-hidden rounded-2xl">
            <Panel className="flex h-full flex-col p-6">
              <div>
                <p className="text-[10px] font-bold tracking-[0.18em] text-gray-500 uppercase">
                  BEFORE YOU BOOK IN GRAB
                </p>
                <h2 className="mt-2 text-lg font-semibold">4-step coordination flow</h2>
                <ol className="mt-3 space-y-2 text-xs leading-5 text-gray-700">
                  <li>1. Find compatible fellow passengers (same pickup & MYT window).</li>
                  <li>2. Coordinate pickup bay & luggage in group chat.</li>
                  <li>3. All accepted members confirm agreement terms.</li>
                  <li>4. Booking coordinator opens Grab to book & check vehicle fit.</li>
                </ol>
              </div>
              <div className="mt-auto border-t border-gray-100 pt-4">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-gray-800">
                  <input
                    type="checkbox"
                    checked={showStepFree}
                    onChange={(e) => {
                      const val = e.target.checked;
                      setShowStepFree(val);
                      updatePlatform((c) => ({ ...c, accessibilityRequired: val }));
                    }}
                  />
                  <span>{tr(platform.language, "stepFreeLabel")}</span>
                </label>
                {showStepFree && (
                  <div className="mt-2.5 rounded-xl bg-blue-50 p-3 text-[11px] leading-5 text-blue-950">
                    <strong>APU Block C Lift Core B:</strong> Level covered pickup bay.{" "}
                    {tr(platform.language, "stepFreeDisclaimer")}
                  </div>
                )}
              </div>
            </Panel>
          </TiltCard>
        </div>
      </div>

      {/* Section 1: My upcoming plans (Reads REAL state, shows empty state if none) */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{tr(platform.language, "upcomingPlans")}</h2>
          <button onClick={() => onNavigate("profile")} className="text-xs font-semibold text-blue-700 hover:underline">
            {tr(platform.language, "viewAllPlans")} →
          </button>
        </div>
        {myUpcomingRides.length === 0 && myUpcomingMeals.length === 0 ? (
          <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
            <p className="text-sm text-gray-600">{tr(platform.language, "emptyPlans")}</p>
            <Button onClick={() => onNavigate("rides")}>{tr(platform.language, "ctaCreateGroup")}</Button>
          </Panel>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {myUpcomingRides.map((g) => (
              <Panel key={g.id} className="flex items-center justify-between p-4 text-xs">
                <div>
                  <Badge tone="blue">{g.lifecycle}</Badge>
                  <p className="mt-1.5 text-sm font-semibold">{g.title}</p>
                  <p className="text-gray-600">{g.departureDate} {g.preferredTime} MYT</p>
                </div>
                <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => onNavigate("rides")}>
                  {tr(platform.language, "viewGroup")}
                </Button>
              </Panel>
            ))}
            {myUpcomingMeals.map((d) => (
              <Panel key={d.id} className="flex items-center justify-between p-4 text-xs">
                <div>
                  <Badge tone="amber">{d.status}</Badge>
                  <p className="mt-1.5 text-sm font-semibold">{d.title}</p>
                  <p className="text-gray-600">{d.paymentNotice}</p>
                </div>
                <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => onNavigate("meals")}>
                  View
                </Button>
              </Panel>
            ))}
          </div>
        )}
      </section>

      {/* Section 2: Compatible ride groups */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-semibold">{tr(platform.language, "recommendedGroups")}</h2>
          <button onClick={() => onNavigate("rides")} className="text-xs font-semibold text-blue-700 hover:underline">
            Explore Ride groups →
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          {sampleMatches.sameRouteMatches.map((m) => (
            <Panel key={m.group.id} className="space-y-2 p-5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="green">Same route</Badge>
                  {m.group.isSynthetic && <Badge>Sample</Badge>}
                </div>
                <span className="text-gray-600">
                  {getConfirmedPeopleCount(m.group)} of {m.group.partyTarget} confirmed / {getOpenGroupPlaces(m.group)} places open
                </span>
              </div>
              <h3 className="text-sm font-semibold">{m.group.title}</h3>
              <p className="text-gray-600">Why this group fits: {m.reasons.join(" · ")}</p>
              <Button variant="secondary" className="min-h-8 px-3 text-xs" onClick={() => onNavigate("rides")}>
                {tr(platform.language, "viewGroup")}
              </Button>
            </Panel>
          ))}
        </div>
      </section>

      {/* Section 3 & 4: Meal sharing & Community previews */}
      <div className="grid gap-5 md:grid-cols-2">
        <Panel className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Meal sharing</h2>
            <button onClick={() => onNavigate("meals")} className="text-xs font-semibold text-blue-700 hover:underline">Open →</button>
          </div>
          {platform.mealDeals.slice(0, 2).map((d) => (
            <div key={d.id} className="rounded-xl bg-[#f5f7fb] p-3 text-xs">
              <div className="flex items-center justify-between">
                <strong>{d.title}</strong>
                {d.isSynthetic && <Badge>Sample</Badge>}
              </div>
              <p className="mt-1 text-gray-600">{d.status} · RM {d.pricePerPortion.toFixed(2)} · {d.paymentNotice}</p>
            </div>
          ))}
        </Panel>

        <Panel className="space-y-3 p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Community</h2>
            <button onClick={() => onNavigate("community")} className="text-xs font-semibold text-blue-700 hover:underline">Open →</button>
          </div>
          {platform.posts.filter((p) => p.audience === "students").slice(0, 2).map((p) => (
            <div key={p.id} className="rounded-xl bg-[#f5f7fb] p-3 text-xs">
              <div className="flex items-center justify-between">
                <strong>{p.title}</strong>
                {p.isSynthetic && <Badge>Sample</Badge>}
              </div>
              <p className="mt-1 text-gray-600">{p.category} · {p.author}</p>
            </div>
          ))}
        </Panel>
      </div>
    </div>
  );
}

// ==========================================
// Messages Screen (Privacy, Block, Report, Translation, Summary)
// ==========================================
function MessagesView({
  platform,
  updatePlatform,
  onReport,
  onToast,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onReport: (target: ReportTargetDraft) => void;
  onToast: (message: string) => void;
}) {
  const me = platform.users[platform.currentUserId];
  const [selectedId, setSelectedId] = useState(platform.conversations[0]?.id ?? "");
  const [draftMsg, setDraftMsg] = useState("");
  const [selectedMsgIds, setSelectedMsgIds] = useState<string[]>([]);
  const [summaryResult, setSummaryResult] = useState<{ summary: string; points: string[]; source: string } | null>(null);
  const [busySummary, setBusySummary] = useState(false);

  const activeConv =
    platform.conversations.find((c) => c.id === selectedId) ?? platform.conversations[0];

  const showsOtpNudge =
    /\b(otp|tac|verification code|pin)\b/i.test(draftMsg) ||
    draftMsg.includes("验证码");

  function handleSend(e: FormEvent) {
    e.preventDefault();
    if (!activeConv || !draftMsg.trim()) return;
    const perm = canSendMessage(
      platform,
      me.id,
      activeConv.participantIds,
      activeConv
    );
    if (!perm.allowed) {
      onToast(perm.reason ?? "Cannot send message.");
      return;
    }
    const ts = new Date().toISOString();
    const newMsg = {
      id: `m-${Date.now()}`,
      conversationId: activeConv.id,
      senderId: me.id,
      senderName: me.name,
      text: draftMsg.trim(),
      time: formatKLTime(),
      createdAt: ts,
    };
    updatePlatform((curr) => ({
      ...curr,
      conversations: curr.conversations.map((c) =>
        c.id === activeConv.id
          ? { ...c, updatedAt: "Just now", messages: [...c.messages, newMsg] }
          : c
      ),
    }));
    setDraftMsg("");
  }

  async function translateMessage(msgId: string, text: string, targetLanguage: "en" | "zh") {
    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: text, mode: "chat_translate", targetLanguage }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        translation?: { available: boolean; translatedText: string; message?: string };
      };
      if (!json.ok || !json.translation?.available) {
        updatePlatform((curr) => ({
          ...curr,
          conversations: curr.conversations.map((c) =>
            c.id === activeConv?.id
              ? {
                  ...c,
                  messages: c.messages.map((m) =>
                    m.id === msgId ? { ...m, translationSource: "unavailable" as const } : m
                  ),
                }
              : c
          ),
        }));
        onToast(json.translation?.message ?? "Translation unavailable");
        return;
      }
      updatePlatform((curr) => ({
        ...curr,
        conversations: curr.conversations.map((c) =>
          c.id === activeConv?.id
            ? {
                ...c,
                messages: c.messages.map((m) =>
                  m.id === msgId
                    ? {
                        ...m,
                        translationEn: targetLanguage === "en" ? json.translation?.translatedText : m.translationEn,
                        translationZh: targetLanguage === "zh" ? json.translation?.translatedText : m.translationZh,
                        translationSource: "live_ai" as const,
                      }
                    : m
                ),
              }
            : c
        ),
      }));
    } catch {
      onToast("Translation unavailable");
    }
  }

  async function summarizeSelected() {
    if (!activeConv || selectedMsgIds.length === 0) {
      onToast("Select 1 or more messages first to create a coordination summary.");
      return;
    }
    setBusySummary(true);
    try {
      const items = activeConv.messages
        .filter((m) => selectedMsgIds.includes(m.id))
        .map((m) => ({ id: m.id, text: `${m.senderName}: ${m.text}` }));
      const res = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: "Summarize selected coordination messages",
          mode: "chat_summary",
          evidenceItems: items,
        }),
      });
      const json = (await res.json()) as {
        ok: boolean;
        source?: string;
        chatSummary?: { summary: string; points: string[] };
      };
      if (json.ok && json.chatSummary) {
        setSummaryResult({
          summary: json.chatSummary.summary,
          points: json.chatSummary.points,
          source: json.source ?? "rule_fallback",
        });
      }
    } catch {
      onToast("Summary unavailable.");
    } finally {
      setBusySummary(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle
        eyebrow="STUDENT · COORDINATION CHAT"
        title="Messages"
        description="Coordinate pickup bays and luggage before booking in Grab. Select specific messages for AI translation or safety reporting — never auto-scanning full private history."
      />

      <div className="grid gap-5 lg:grid-cols-[300px_1fr]">
        <Panel className="p-4 space-y-2">
          {platform.conversations.map((c) => {
            const otherId = c.participantIds.find((id) => id !== me.id) ?? "";
            const isBlocked = me.blockedUserIds.includes(otherId);
            return (
              <button
                key={c.id}
                onClick={() => {
                  setSelectedId(c.id);
                  setSelectedMsgIds([]);
                  setSummaryResult(null);
                }}
                className={classNames(
                  "w-full rounded-xl border p-3 text-left text-xs transition",
                  activeConv?.id === c.id ? "border-gray-900 bg-gray-50" : "border-gray-200 hover:border-gray-400"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-gray-950">{c.title}</strong>
                  {isBlocked ? <Badge tone="red">Blocked</Badge> : <Badge>{c.category}</Badge>}
                </div>
                <p className="mt-1 truncate text-gray-600">{c.context}</p>
              </button>
            );
          })}
        </Panel>

        {activeConv && (
          <Panel className="flex flex-col justify-between p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-4">
                <div>
                  <h2 className="text-base font-semibold">{activeConv.title}</h2>
                  <p className="text-xs text-gray-600">{activeConv.context}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="secondary"
                    className="min-h-8 px-3 text-xs"
                    disabled={selectedMsgIds.length === 0 || busySummary}
                    onClick={() => void summarizeSelected()}
                  >
                    {busySummary ? "Summarizing…" : `Coordination summary (${selectedMsgIds.length})`}
                  </Button>
                  <Button
                    variant="danger"
                    className="min-h-8 px-3 text-xs"
                    onClick={() => {
                      const otherId = activeConv.participantIds.find((id) => id !== me.id) ?? "user-otp-suspect";
                      onReport({
                        targetType: "conversation",
                        targetId: activeConv.id,
                        targetUserId: otherId,
                        targetSummaryPublic: `${activeConv.category} chat · ${activeConv.title}`,
                        availableMessages: activeConv.messages.map((m) => ({
                          id: m.id,
                          text: m.text,
                          senderName: m.senderName,
                          time: m.time,
                        })),
                      });
                    }}
                  >
                    Report
                  </Button>
                </div>
              </div>

              {summaryResult && (
                <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <strong>{summaryResult.summary}</strong>
                    <Badge tone={summaryResult.source === "live_ai" ? "green" : "amber"}>
                      {summaryResult.source}
                    </Badge>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-gray-700">
                    {summaryResult.points.map((pt, i) => <li key={i}>• {pt}</li>)}
                  </ul>
                </div>
              )}

              <div className="my-4 space-y-3">
                {activeConv.messages.map((m) => {
                  const checked = selectedMsgIds.includes(m.id);
                  return (
                    <div key={m.id} className="rounded-2xl border border-gray-200 bg-gray-50/60 p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex cursor-pointer items-center gap-2 font-semibold text-gray-900">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedMsgIds((prev) =>
                                checked ? prev.filter((id) => id !== m.id) : [...prev, m.id]
                              )
                            }
                          />
                          <span>{m.senderName}</span>
                          <span className="font-normal text-gray-500">{m.time}</span>
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => void translateMessage(m.id, m.text, "en")}
                            className="text-[11px] font-medium text-blue-700 hover:underline"
                          >
                            AI translate EN
                          </button>
                          <button
                            type="button"
                            onClick={() => void translateMessage(m.id, m.text, "zh")}
                            className="text-[11px] font-medium text-blue-700 hover:underline"
                          >
                            AI translate 中文
                          </button>
                          {m.senderId !== me.id && m.senderId !== "system" && (
                            <button
                              type="button"
                              onClick={() =>
                                onReport({
                                  targetType: "message",
                                  targetId: activeConv.id,
                                  targetUserId: m.senderId,
                                  targetSummaryPublic: `Message by ${m.senderName}`,
                                  availableMessages: activeConv.messages.map((item) => ({
                                    id: item.id,
                                    text: item.text,
                                    senderName: item.senderName,
                                    time: item.time,
                                  })),
                                  preselectedMessageId: m.id,
                                })
                              }
                              className="text-[11px] font-medium text-red-700 hover:underline"
                            >
                              Report
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="mt-2 text-sm text-gray-900">{m.text}</p>
                      {(m.translationEn || m.translationZh) && (
                        <div className="mt-2 rounded-lg border border-gray-200 bg-white p-2 text-xs text-gray-700">
                          <Badge tone="blue" className="mr-2">AI translation</Badge>
                          {m.translationEn || m.translationZh}
                        </div>
                      )}
                      {m.translationSource === "unavailable" && (
                        <p className="mt-1.5 text-[11px] text-amber-800">Translation unavailable</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <form onSubmit={handleSend} className="space-y-2 border-t border-gray-100 pt-4">
              {showsOtpNudge && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                  Safety reminder: never share verification codes, Grab OTPs, or bank TACs. (Local reminder only — nothing is submitted automatically.)
                </div>
              )}
              <div className="flex gap-2">
                <input
                  value={draftMsg}
                  onChange={(e) => setDraftMsg(e.target.value)}
                  placeholder="Write a coordination message (respects blocking & privacy settings)"
                  className="flex-1 rounded-xl border border-gray-200 px-3.5 py-2.5 text-sm"
                />
                <Button type="submit">Send</Button>
              </div>
            </form>
          </Panel>
        )}
      </div>
    </div>
  );
}
