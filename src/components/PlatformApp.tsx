"use client";

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type FormEvent, type ReactNode } from "react";
import {
  loadCurrentStudentProfile,
  sendStudentEmailOtp,
  signOutStudent,
  verifyStudentOtpAndSync,
  type StudentProfile,
} from "@/lib/appwrite";
import {
  createInitialPlatformState,
  type CampusPost,
  type ChatMessage,
  type MerchantDeal,
  type PlatformOrder,
  type PlatformRole,
  type PlatformState,
  type RideRoom,
} from "@/lib/platform";
import type { AnalysisResult } from "@/lib/rules";
import { GhostTitle, TiltCard } from "./StartaleEffects";

type AnalyzeResponse = {
  ok: boolean;
  mode?: "live" | "demo";
  source?: "live" | "demo_snapshot" | "demo_fallback";
  model?: string;
  data?: AnalysisResult;
  fallbackReason?: string;
  error?: string;
};

type NavItem = {
  id: string;
  label: string;
  icon: string;
  group: string;
};

const STORAGE_KEY = "atox_platform_demo_v1";
const INITIAL_PLATFORM_JSON = JSON.stringify(createInitialPlatformState());
const platformListeners = new Set<() => void>();
let demoIdSequence = 0;

function createDemoId(prefix: string) {
  demoIdSequence += 1;
  return `${prefix}-${Date.now()}-${demoIdSequence}`;
}

function getPlatformSnapshot() {
  if (typeof window === "undefined") return INITIAL_PLATFORM_JSON;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (!saved) return INITIAL_PLATFORM_JSON;
    const parsed = JSON.parse(saved) as Partial<PlatformState>;
    if (!Array.isArray(parsed.rides) || !Array.isArray(parsed.orders) || !Array.isArray(parsed.posts) || !Array.isArray(parsed.chats)) {
      return INITIAL_PLATFORM_JSON;
    }
    const initial = createInitialPlatformState();
    const merged = { ...initial, ...parsed };
    merged.merchantProfile = { ...initial.merchantProfile, ...(parsed.merchantProfile ?? {}) };
    merged.posts = merged.posts.map((post) => ({ ...post, audience: post.audience ?? "students" }));
    merged.chats = merged.chats.map((thread) => ({ ...thread, roles: thread.roles ?? ["student"] }));
    merged.rides = merged.rides.map((ride) => ({ ...ride, departureDate: ride.departureDate ?? "2026-12-06" }));
    return JSON.stringify(merged);
  } catch {
    return INITIAL_PLATFORM_JSON;
  }
}

function subscribeToPlatform(listener: () => void) {
  platformListeners.add(listener);
  if (typeof window !== "undefined") window.addEventListener("storage", listener);
  return () => {
    platformListeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", listener);
  };
}

function readServerPlatformSnapshot() {
  return INITIAL_PLATFORM_JSON;
}

function writePlatformUpdate(updater: (current: PlatformState) => PlatformState) {
  if (typeof window === "undefined") throw new Error("Demo storage is only available in a browser.");
  const current = JSON.parse(getPlatformSnapshot()) as PlatformState;
  const next = updater(current);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  platformListeners.forEach((listener) => listener());
}

const ROLE_LABELS: Record<PlatformRole, string> = {
  student: "Student",
  merchant: "Merchant",
  traveler: "Traveler",
  reviewer: "Reviewer",
};

const NAV_ITEMS: Record<PlatformRole, NavItem[]> = {
  student: [
    { id: "rides", label: "Campus rides", icon: "↗", group: "STUDENT" },
    { id: "meals", label: "Meal sharing", icon: "◉", group: "STUDENT" },
    { id: "feed", label: "Campus feed", icon: "▤", group: "STUDENT" },
    { id: "messages", label: "Messages", icon: "✉", group: "STUDENT" },
    { id: "profile", label: "My profile", icon: "◌", group: "ACCOUNT" },
  ],
  merchant: [
    { id: "merchant", label: "Overview", icon: "⌂", group: "MERCHANT" },
    { id: "deals", label: "Deals & batches", icon: "▦", group: "MERCHANT" },
    { id: "merchant-orders", label: "Orders", icon: "▤", group: "MERCHANT" },
    { id: "messages", label: "Messages", icon: "✉", group: "MERCHANT" },
    { id: "store", label: "Store settings", icon: "⚙", group: "ACCOUNT" },
  ],
  traveler: [
    { id: "discover", label: "Discover Malaysia", icon: "⌖", group: "TRAVEL" },
    { id: "travel-together", label: "Travel together", icon: "↗", group: "TRAVEL" },
    { id: "travel-feed", label: "Travel stories", icon: "▤", group: "TRAVEL" },
    { id: "messages", label: "Messages", icon: "✉", group: "TRAVEL" },
    { id: "journey", label: "My journey", icon: "◌", group: "ACCOUNT" },
  ],
  reviewer: [
    { id: "review", label: "Review queue", icon: "⌕", group: "INTERNAL" },
    { id: "risk-cases", label: "Risk cases", icon: "⚑", group: "INTERNAL" },
    { id: "audit", label: "Audit log", icon: "▤", group: "INTERNAL" },
  ],
};

const CATEGORIES = [
  "All",
  "Ride buddy",
  "Meal buddy",
  "Campus life",
  "Second-hand",
  "Skills",
  "Events",
] as const;

const DEMO_RISK_NOTE =
  "Demo workflow only. A real risk decision needs a configured server-side model, verifiable evidence, and reviewer action.";

function classNames(...values: Array<string | false | undefined>) {
  return values.filter(Boolean).join(" ");
}

function Button({
  children,
  onClick,
  variant = "primary",
  className = "",
  disabled = false,
  type = "button",
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  className?: string;
  disabled?: boolean;
  type?: "button" | "submit";
}) {
  const styles = {
    primary: "bg-[#101114] text-white hover:bg-[#292b30]",
    secondary: "border border-gray-200 bg-white text-gray-800 hover:border-gray-400 hover:bg-gray-50",
    quiet: "text-gray-600 hover:bg-gray-100 hover:text-gray-950",
    danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={classNames(
        "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50",
        styles[variant],
        className,
      )}
    >
      {children}
    </button>
  );
}

function Badge({
  children,
  tone = "gray",
  className = "",
}: {
  children: ReactNode;
  tone?: "gray" | "green" | "blue" | "amber" | "red" | "purple";
  className?: string;
}) {
  const styles = {
    gray: "bg-gray-100 text-gray-600",
    green: "bg-emerald-50 text-emerald-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-800",
    red: "bg-red-50 text-red-700",
    purple: "bg-violet-50 text-violet-700",
  };
  return (
    <span className={classNames("inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold", styles[tone], className)}>
      {children}
    </span>
  );
}

function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <section className={classNames("rounded-2xl border border-gray-200 bg-white shadow-[0_8px_28px_-24px_rgba(0,0,0,.28)]", className)}>{children}</section>;
}

function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <GhostTitle className="min-w-0">
        <p className="mb-2 text-[10px] font-bold tracking-[0.2em] text-gray-400">{eyebrow}</p>
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#111318] sm:text-[38px]">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">{description}</p>
      </GhostTitle>
      {action && <GhostTitle delayMs={120} className="shrink-0">{action}</GhostTitle>}
    </div>
  );
}

function Dialog({
  title,
  subtitle,
  onClose,
  children,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111318]/45 p-4 backdrop-blur-[3px]"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-white/60 bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-gray-950">{title}</h2>
            {subtitle && <p className="mt-1 text-sm leading-6 text-gray-500">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-full p-2 text-xl leading-none text-gray-500 hover:bg-gray-100" aria-label="Close dialog">
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function formatStatusTone(status: string): "gray" | "green" | "blue" | "amber" {
  if (status.includes("Completed") || status.includes("Confirmed")) return "green";
  if (status.includes("Pending") || status.includes("Recruiting")) return "amber";
  if (status.includes("Ready")) return "blue";
  return "gray";
}

function minutesFromClock(value: string) {
  const [hours, minutes] = value.split(":").map(Number);
  return Number.isInteger(hours) && Number.isInteger(minutes) && hours >= 0 && hours < 24 && minutes >= 0 && minutes < 60
    ? hours * 60 + minutes
    : null;
}

export default function PlatformApp() {
  const platformSnapshot = useSyncExternalStore(subscribeToPlatform, getPlatformSnapshot, readServerPlatformSnapshot);
  const platform = useMemo(() => JSON.parse(platformSnapshot) as PlatformState, [platformSnapshot]);
  const [role, setRole] = useState<PlatformRole>("student");
  const [section, setSection] = useState<string>("overview");
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [showAuth, setShowAuth] = useState(false);
  const [authStep, setAuthStep] = useState<"role" | "email" | "otp">("role");
  const [email, setEmail] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [otp, setOtp] = useState("");
  const [pendingUserId, setPendingUserId] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [toast, setToast] = useState("");
  const [showAssistant, setShowAssistant] = useState(false);
  const [assistantText, setAssistantText] = useState("");
  const [assistantBusy, setAssistantBusy] = useState(false);
  const [assistantResult, setAssistantResult] = useState<AnalyzeResponse | null>(null);
  const [errorText, setErrorText] = useState("");

  useEffect(() => {
    void loadCurrentStudentProfile().then((profile) => {
      if (profile) {
        setStudent(profile);
        setRole("student");
      }
    });
  }, []);

  const updatePlatform = useCallback((updater: (current: PlatformState) => PlatformState) => {
    try {
      writePlatformUpdate(updater);
    } catch {
      setErrorText("The browser could not save demo changes. Your latest changes may not persist after refresh.");
    }
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 3800);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const unreadCount = useMemo(
    () => platform.chats.reduce((total, thread) => total + thread.unread, 0),
    [platform.chats],
  );

  const nav = NAV_ITEMS[role];
  const roleHeading = role === "student" ? "APU · Bukit Jalil" : ROLE_LABELS[role];

  function navigate(next: string) {
    setSection(next);
    setErrorText("");
  }

  function setRoleForDemo(nextRole: PlatformRole) {
    if (student && nextRole !== "student") {
      setToast("Sign out of the verified student session before opening another demo role.");
      return;
    }
    setRole(nextRole);
    setSection(nextRole === "student" ? "overview" : NAV_ITEMS[nextRole][0].id);
    setToast(`${ROLE_LABELS[nextRole]} demo workspace opened. Demo data is isolated to this browser.`);
  }

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAuthBusy(true);
    setErrorText("");
    try {
      if (authStep === "email") {
        const result = await sendStudentEmailOtp(email);
        setEmail(result.email);
        setPendingUserId(result.userId);
        setAuthStep("otp");
        setToast("Verification code sent. Check the email account you entered.");
      } else if (authStep === "otp") {
        const profile = await verifyStudentOtpAndSync({
          userId: pendingUserId,
          otp,
          email,
          name: displayName,
        });
        setStudent(profile);
        setRole("student");
        setSection("overview");
        setShowAuth(false);
        setToast("Student email verified. Private student features are now available.");
      }
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : "The request could not be completed.");
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    await signOutStudent();
    setStudent(null);
    setRole("student");
    setSection("overview");
    setToast("Signed out. The local demo workspace remains available.");
  }

  async function askMobilityAssistant() {
    const question = assistantText.trim();
    if (question.length < 3) {
      setErrorText("Add a little more detail so the assistant can analyze your request.");
      return;
    }
    setAssistantBusy(true);
    setAssistantResult(null);
    setErrorText("");
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: question, scenario: "Smart Mobility & Campus Life" }),
      });
      const payload = (await response.json()) as AnalyzeResponse;
      if (!response.ok || !payload.ok) {
        throw new Error(payload.error ?? "The mobility assistant could not complete this request.");
      }
      setAssistantResult(payload);
    } catch (error) {
      setErrorText(error instanceof Error ? error.message : "The assistant request failed.");
    } finally {
      setAssistantBusy(false);
    }
  }

  function renderScreen() {
    if (section === "overview") {
      return (
        <OverviewPage
          platform={platform}
          student={student}
          onNavigate={navigate}
          onAssistant={() => {
            setShowAssistant(true);
            setAssistantResult(null);
          }}
        />
      );
    }
    if (section === "rides") {
      return <RidesPage platform={platform} updatePlatform={updatePlatform} onToast={setToast} onAssistant={() => setShowAssistant(true)} />;
    }
    if (section === "meals") {
      return <MealsPage platform={platform} updatePlatform={updatePlatform} onNavigate={navigate} onToast={setToast} />;
    }
    if (section === "feed" || section === "travel-feed") {
      return <FeedPage platform={platform} updatePlatform={updatePlatform} role={role} onNavigate={navigate} onToast={setToast} />;
    }
    if (section === "messages") {
      return <MessagesPage platform={platform} role={role} updatePlatform={updatePlatform} onToast={setToast} />;
    }
    if (section === "profile" || section === "journey" || section === "store") {
      return <ProfilePage platform={platform} role={role} student={student} updatePlatform={updatePlatform} onNavigate={navigate} onSignOut={signOut} onToast={setToast} />;
    }
    if (section === "merchant" || section === "deals" || section === "merchant-orders") {
      return <MerchantPage platform={platform} updatePlatform={updatePlatform} section={section} onToast={setToast} />;
    }
    if (section === "discover" || section === "travel-together") {
      return <TravelPage platform={platform} updatePlatform={updatePlatform} section={section} onNavigate={navigate} onToast={setToast} />;
    }
    if (section === "review" || section === "risk-cases" || section === "audit") {
      return <ReviewerPage section={section} onToast={setToast} />;
    }
    return (
      <OverviewPage
        platform={platform}
        student={student}
        onNavigate={navigate}
        onAssistant={() => setShowAssistant(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f8fa] text-[#111318]">
      <div className="flex min-h-screen">
        <aside className="platform-sidebar hidden w-[248px] shrink-0 flex-col border-r border-gray-200 bg-white px-5 pb-5 pt-6 lg:flex">
          <button onClick={() => navigate("overview")} className="mb-8 flex items-center gap-3 px-2 text-left">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111318] text-lg font-bold text-white">A</span>
            <span>
              <span className="block text-[15px] font-semibold tracking-tight">AtoX Campus</span>
              <span className="block text-[10px] font-semibold tracking-[0.15em] text-gray-400">LIFE, IN MOTION</span>
            </span>
          </button>

          <button onClick={() => navigate("overview")} className={classNames("mb-5 flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold", section === "overview" ? "bg-[#f3f5f8] text-gray-950" : "text-gray-600 hover:bg-gray-50")}>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-lg">⌂</span>
            Overview
          </button>

          <nav className="flex-1 space-y-5" aria-label={`${ROLE_LABELS[role]} navigation`}>
            {Array.from(new Set(nav.map((item) => item.group))).map((group) => (
              <div key={group}>
                <p className="mb-2 px-3 text-[9px] font-bold tracking-[0.18em] text-gray-400">{group}</p>
                <div className="space-y-1">
                  {nav.filter((item) => item.group === group).map((item) => (
                    <button
                      key={item.id}
                      onClick={() => navigate(item.id)}
                      className={classNames("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[13px] transition", section === item.id ? "bg-[#111318] font-semibold text-white shadow-sm" : "text-gray-600 hover:bg-gray-100 hover:text-gray-950")}
                    >
                      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white/10 text-base">{item.icon}</span>
                      <span className="flex-1">{item.label}</span>
                      {item.id === "messages" && unreadCount > 0 && <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">{unreadCount}</span>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </nav>

          <div className="mt-6 rounded-2xl bg-[#f5f7fb] p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-gray-700">Prototype status</span>
              <span className="h-2 w-2 rounded-full bg-amber-400" />
            </div>
            <p className="text-[11px] leading-5 text-gray-500">Demo data · external transit, maps and payments are not connected.</p>
            <button onClick={() => setShowAuth(true)} className="mt-3 text-[11px] font-semibold text-blue-700 hover:underline">
              Verify student email
            </button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="st-header-glass sticky top-0 z-30 flex min-h-[72px] items-center justify-between gap-3 border-b border-gray-200 px-4 sm:px-7 lg:px-10">
            <div className="flex min-w-0 items-center gap-3 lg:hidden">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#111318] font-bold text-white">A</span>
              <span className="truncate text-sm font-semibold">AtoX Campus</span>
            </div>
            <div className="hidden min-w-0 items-center gap-2 text-sm text-gray-500 lg:flex">
              <span>{roleHeading}</span>
              <span className="text-gray-300">/</span>
              <span className="truncate font-medium text-gray-800">{nav.find((item) => item.id === section)?.label ?? "Overview"}</span>
            </div>
            <div className="ml-auto flex items-center gap-2 sm:gap-3">
              <span className="hidden rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-bold tracking-[0.12em] text-amber-800 sm:inline-flex">
                DEMO WORKSPACE
              </span>
              {!student && (
                <label className="sr-only" htmlFor="demo-role">Open demo role</label>
              )}
              {!student && (
                <select
                  id="demo-role"
                  value={role}
                  onChange={(event) => setRoleForDemo(event.target.value as PlatformRole)}
                  className="max-w-[130px] rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-medium text-gray-700 outline-none focus:border-gray-500"
                  aria-label="Switch demo role"
                >
                  {(["student", "merchant", "traveler", "reviewer"] as PlatformRole[]).map((item) => (
                    <option key={item} value={item}>{ROLE_LABELS[item]} demo</option>
                  ))}
                </select>
              )}
              {student ? (
                <button onClick={() => void signOut()} className="flex items-center gap-2 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-100 text-[10px] font-bold text-emerald-800">{student.name.slice(0, 1).toUpperCase()}</span>
                  <span className="hidden max-w-[120px] truncate sm:block">{student.name}</span>
                </button>
              ) : (
                <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => { setShowAuth(true); setAuthStep("role"); }}>Sign in</Button>
              )}
            </div>
          </header>

          <div className="border-b border-gray-200 bg-white px-3 py-2 lg:hidden">
            <nav className="flex gap-1 overflow-x-auto" aria-label={`${ROLE_LABELS[role]} navigation`}>
              <button onClick={() => navigate("overview")} className={classNames("shrink-0 rounded-lg px-3 py-2 text-xs font-semibold", section === "overview" ? "bg-gray-900 text-white" : "text-gray-600")}>Overview</button>
              {nav.map((item) => (
                <button key={item.id} onClick={() => navigate(item.id)} className={classNames("shrink-0 rounded-lg px-3 py-2 text-xs font-semibold", section === item.id ? "bg-gray-900 text-white" : "text-gray-600")}>{item.label}</button>
              ))}
            </nav>
          </div>

          <main className="mx-auto w-full max-w-[1480px] flex-1 px-4 py-7 sm:px-7 sm:py-9 lg:px-10 lg:py-10">
            {errorText && (
              <div role="status" className={classNames("mb-5 rounded-xl border px-4 py-3 text-sm", errorText ? "border-amber-200 bg-amber-50 text-amber-900" : "border-gray-200 bg-white text-gray-500")}>
                {errorText}
                <button className="ml-3 font-semibold underline" onClick={() => setErrorText("")}>Dismiss</button>
              </div>
            )}
            <div key={`${role}:${section}`} className="st-page-enter">
              {renderScreen()}
            </div>
          </main>
          <footer className="mx-auto flex w-full max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 pb-6 text-[10px] text-gray-400 sm:px-7 lg:px-10">
            <span>ATOX × TAMAPUSC · Malaysia AI Hackathon 2026</span>
            <span>Demo data is illustrative; no live shuttle, map, payment or booking service is connected.</span>
          </footer>
        </div>
      </div>

      {toast && <div role="status" className="fixed bottom-5 right-5 z-40 max-w-sm rounded-xl bg-gray-950 px-4 py-3 text-sm text-white shadow-xl">{toast}</div>}

      {showAuth && (
        <Dialog
          title={authStep === "role" ? "Choose your workspace" : authStep === "email" ? "Verify your student email" : "Enter your verification code"}
          subtitle="Student verification is real only when the configured Appwrite email service completes successfully. Other roles are demo-only in this prototype."
          onClose={() => setShowAuth(false)}
        >
          {authStep === "role" ? (
            <div className="space-y-3">
              <button onClick={() => { setAuthStep("email"); }} className="w-full rounded-2xl border border-gray-200 p-4 text-left hover:border-gray-400">
                <span className="block font-semibold">Student</span><span className="mt-1 block text-sm text-gray-500">Verify an eligible university email to continue.</span>
              </button>
              <button onClick={() => { setShowAuth(false); setRoleForDemo("traveler"); }} className="w-full rounded-2xl border border-gray-200 p-4 text-left hover:border-gray-400">
                <span className="block font-semibold">Traveler · demo</span><span className="mt-1 block text-sm text-gray-500">Explore public Malaysia travel features with sample data.</span>
              </button>
              <button onClick={() => { setShowAuth(false); setRoleForDemo("merchant"); }} className="w-full rounded-2xl border border-gray-200 p-4 text-left hover:border-gray-400">
                <span className="block font-semibold">Merchant · demo</span><span className="mt-1 block text-sm text-gray-500">Preview group deals and fulfillment workflows.</span>
              </button>
            </div>
          ) : (
            <form onSubmit={(event) => void submitAuth(event)} className="space-y-4">
              {authStep === "email" ? (
                <>
                  <label className="block text-sm font-medium text-gray-700">University email
                    <input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@mail.apu.edu.my" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-gray-500" />
                  </label>
                  <label className="block text-sm font-medium text-gray-700">Display name <span className="font-normal text-gray-400">(optional)</span>
                    <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} placeholder="Your name" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-gray-500" />
                  </label>
                </>
              ) : (
                <label className="block text-sm font-medium text-gray-700">6-digit email code
                  <input inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={(event) => setOtp(event.target.value)} placeholder="Enter your code" className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-gray-500" />
                </label>
              )}
              {errorText && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorText}</p>}
              <div className="flex justify-between gap-3">
                <Button variant="quiet" onClick={() => setAuthStep(authStep === "otp" ? "email" : "role")}>Back</Button>
                <Button type="submit" disabled={authBusy}>{authBusy ? "Please wait…" : authStep === "email" ? "Send verification code" : "Verify and continue"}</Button>
              </div>
            </form>
          )}
        </Dialog>
      )}

      {showAssistant && (
        <Dialog
          title="Campus mobility assistant"
          subtitle="Describe your destination, access needs and timing. AI can suggest next steps; review every detail before acting."
          onClose={() => { setShowAssistant(false); setErrorText(""); }}
        >
          <div className="space-y-4">
            <textarea
              value={assistantText}
              onChange={(event) => setAssistantText(event.target.value)}
              placeholder="I’m at Block C Level 9 and need a step-free route to the shuttle bay."
              rows={4}
              className="w-full resize-y rounded-xl border border-gray-200 p-4 text-sm leading-6 outline-none focus:border-gray-500"
            />
            {errorText && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorText}</p>}
            <div className="flex justify-end">
              <Button onClick={() => void askMobilityAssistant()} disabled={assistantBusy}>{assistantBusy ? "Analyzing…" : "Analyze request"}</Button>
            </div>
            {assistantResult?.data && (
              <div className="rounded-2xl border border-gray-200 bg-gray-50 p-4">
                <div className="mb-3 flex flex-wrap items-center gap-2">
                  <h3 className="font-semibold">{assistantResult.data.title}</h3>
                  <Badge tone={assistantResult.source === "live" ? "green" : "amber"}>{assistantResult.source === "live" ? "Live model response" : "Demo snapshot"}</Badge>
                </div>
                <p className="text-sm leading-6 text-gray-600">{assistantResult.data.summary}</p>
                <ul className="mt-3 space-y-2 text-sm text-gray-700">
                  {assistantResult.data.nextActions.map((action, index) => <li key={`${index}-${action}`} className="flex gap-2"><span className="text-blue-600">→</span>{action}</li>)}
                </ul>
                {assistantResult.fallbackReason && <p className="mt-3 text-xs text-amber-800">{assistantResult.fallbackReason}</p>}
                <p className="mt-3 border-t border-gray-200 pt-3 text-[11px] leading-5 text-gray-500">Suggestions are not live routing or shuttle data. Confirm the route and accessibility needs with campus staff.</p>
              </div>
            )}
          </div>
        </Dialog>
      )}
    </div>
  );
}

function OverviewPage({
  platform,
  student,
  onNavigate,
  onAssistant,
}: {
  platform: PlatformState;
  student: StudentProfile | null;
  onNavigate: (section: string) => void;
  onAssistant: () => void;
}) {
  const activeOrders = platform.orders.filter((order) => !["Completed", "Cancelled"].includes(order.status));
  return (
    <div className="space-y-8">
      <div className="grid gap-6 xl:grid-cols-[1.55fr_0.85fr]">
        <section className="st-hero-rise-1 relative overflow-hidden rounded-[28px] bg-[#101114] p-7 text-white sm:p-9">
          <div className="st-glow-drift absolute -right-20 -top-32 h-80 w-80 rounded-full bg-blue-500/30 blur-3xl" />
          <div className="st-glow-drift absolute bottom-[-140px] right-[22%] h-72 w-72 rounded-full bg-cyan-300/15 blur-3xl [animation-delay:-1.2s]" />
          <div className="relative z-10 max-w-2xl">
            <div className="mb-5 flex flex-wrap items-center gap-2">
              <Badge tone="blue">SMART MOBILITY & CAMPUS LIFE</Badge>
              <span className="text-[11px] text-white/55">APU · Bukit Jalil · demo data</span>
            </div>
            <GhostTitle delayMs={100}>
              <h1 className="max-w-xl text-[36px] font-semibold leading-[1.08] tracking-[-0.05em] sm:text-[48px]">Campus life, <span className="text-[#8ee7ff]">without the friction.</span></h1>
            </GhostTitle>
            <p className="mt-5 max-w-xl text-sm leading-7 text-white/70">Find an accessible way across campus, coordinate a shared ride, meet your community, and keep the details in one place.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button onClick={() => onNavigate("rides")} variant="secondary" className="st-cta-pill border-white !bg-white !text-gray-950 hover:!bg-gray-100">Plan a campus trip <span aria-hidden>↗</span></Button>
              <Button onClick={onAssistant} variant="secondary" className="st-cta-pill border-white/25 !bg-white/10 !text-white hover:!bg-white/15">Ask mobility AI</Button>
            </div>
            <div className="mt-9 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/15 pt-5 text-[11px] text-white/65">
              <span><strong className="text-white">Step-free</strong> route guidance</span>
              <span><strong className="text-white">Top 3</strong> ride matches</span>
              <span><strong className="text-white">5 tabs</strong> for student life</span>
            </div>
          </div>
          <div className="pointer-events-none absolute bottom-7 right-7 hidden h-48 w-48 items-center justify-center rounded-full border border-white/15 lg:flex">
            <div className="st-orbit-rotate absolute h-32 w-32 rounded-full border border-dashed border-white/25" />
            <div className="absolute h-20 w-20 rounded-full border border-white/20" />
            <div className="st-marker-pulse relative flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-xl text-gray-950 shadow-[0_0_48px_rgba(90,200,255,.5)]">↗</div>
            <span className="absolute right-0 top-9 rounded-full bg-white px-3 py-1 text-[10px] font-semibold text-gray-900">APU · Block C</span>
            <span className="absolute bottom-7 left-[-10px] rounded-full border border-white/20 bg-white/10 px-3 py-1 text-[10px] text-white">Shuttle bay</span>
          </div>
        </section>

        <div className="st-hero-rise-2 h-full">
          <TiltCard className="st-tilt-card h-full overflow-hidden rounded-2xl">
            <Panel className="flex h-full flex-col p-6 sm:p-7">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">CAMPUS ACCESS</p>
                    <h2 className="mt-2 text-xl font-semibold tracking-tight">Step-free route</h2>
                  </div>
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-xl text-blue-700">♿</span>
                </div>
                <div className="mt-5 rounded-xl bg-[#f5f7fb] p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-gray-700">
                    <span>Block C · Level 9</span><span className="text-gray-400">→</span><span>Shuttle bay</span>
                  </div>
                  <div className="my-4 flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full bg-blue-600" />
                    <span className="h-[2px] flex-1 bg-blue-200" />
                    <span className="rounded bg-white px-2 py-1 text-[10px] font-semibold text-gray-600">Lift core B</span>
                    <span className="h-[2px] flex-1 bg-blue-200" />
                    <span className="h-3 w-3 rounded-full bg-emerald-500" />
                  </div>
                  <p className="text-[11px] leading-5 text-gray-500">Lift → covered concourse → marked boarding area. Route details are a campus demo, not live navigation.</p>
                </div>
              </div>
              <div className="mt-auto pt-5">
                <div className="flex items-center justify-between border-t border-gray-100 pt-4">
                  <span className="text-xs text-gray-500">Shuttle queue: <strong className="text-amber-700">sample only</strong></span>
                  <button onClick={() => onNavigate("rides")} className="text-xs font-semibold text-blue-700 hover:underline">View mobility desk →</button>
                </div>
              </div>
            </Panel>
          </TiltCard>
        </div>
      </div>

      <section>
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold tracking-[0.2em] text-gray-400">YOUR CAMPUS DESK</p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">{student ? `Welcome back, ${student.name}` : "A clearer way to move through campus"}</h2>
          </div>
          <button onClick={() => onNavigate("profile")} className="text-xs font-semibold text-gray-500 hover:text-gray-900">Manage profile →</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <QuickCard icon="↗" title="Campus rides" detail="Match nearby journeys" count={`${platform.rides.filter((ride) => ride.status === "Recruiting").length} demo rooms`} onClick={() => onNavigate("rides")} color="blue" />
          <QuickCard icon="◉" title="Meal sharing" detail="Three ways to dine" count="Group · delivery · dine" onClick={() => onNavigate("meals")} color="amber" />
          <QuickCard icon="▤" title="Campus feed" detail="People, events and reuse" count={`${platform.posts.length} sample posts`} onClick={() => onNavigate("feed")} color="green" />
          <QuickCard icon="✉" title="Messages" detail="One place for conversations" count={`${platform.chats.length} demo threads`} onClick={() => onNavigate("messages")} color="purple" />
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel className="p-6">
          <div className="mb-5 flex items-center justify-between">
            <div><p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">CONTINUE WHERE YOU LEFT OFF</p><h2 className="mt-1 text-lg font-semibold">Active requests</h2></div>
            <Badge tone="amber">{activeOrders.length} open</Badge>
          </div>
          <div className="divide-y divide-gray-100">
            {activeOrders.slice(0, 3).map((order) => <OrderRow key={order.id} order={order} />)}
            {activeOrders.length === 0 && <p className="py-5 text-sm text-gray-500">No active requests. Start a ride or join a meal group.</p>}
          </div>
          <button onClick={() => onNavigate("profile")} className="mt-4 text-xs font-semibold text-blue-700 hover:underline">Open all orders →</button>
        </Panel>
        <Panel className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
            <div><p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">CAMPUS PULSE</p><h2 className="mt-1 text-lg font-semibold">Around your community</h2></div>
            <button onClick={() => onNavigate("feed")} className="text-xs font-semibold text-blue-700">Open feed</button>
          </div>
          <div className="divide-y divide-gray-100">
            {platform.posts.slice(0, 2).map((post) => (
              <div key={post.id} className="px-6 py-4">
                <div className="flex items-center justify-between gap-3"><Badge tone={post.category === "Ride buddy" ? "blue" : "gray"}>{post.category}</Badge><span className="text-[10px] text-gray-400">{post.time}</span></div>
                <h3 className="mt-3 text-sm font-semibold">{post.title}</h3>
                <p className="mt-1 line-clamp-2 text-xs leading-5 text-gray-500">{post.body}</p>
              </div>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}

function QuickCard({
  icon,
  title,
  detail,
  count,
  onClick,
  color,
}: {
  icon: string;
  title: string;
  detail: string;
  count: string;
  onClick: () => void;
  color: "blue" | "amber" | "green" | "purple";
}) {
  const iconTone = {
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-800",
    green: "bg-emerald-50 text-emerald-700",
    purple: "bg-violet-50 text-violet-700",
  };
  return (
    <button onClick={onClick} className="group rounded-2xl border border-gray-200 bg-white p-5 text-left shadow-[0_8px_28px_-24px_rgba(0,0,0,.28)] transition hover:-translate-y-0.5 hover:border-gray-300 hover:shadow-lg">
      <span className={classNames("mb-5 flex h-10 w-10 items-center justify-center rounded-xl text-lg", iconTone[color])}>{icon}</span>
      <span className="block text-sm font-semibold">{title}</span>
      <span className="mt-1 block text-xs text-gray-500">{detail}</span>
      <span className="mt-4 block text-[10px] font-semibold text-gray-400 group-hover:text-gray-700">{count} <span aria-hidden>↗</span></span>
    </button>
  );
}

function OrderRow({ order }: { order: PlatformOrder }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gray-50 text-sm">{order.type === "ride" ? "↗" : order.type === "meal" ? "◉" : "⌖"}</span>
        <div className="min-w-0"><p className="truncate text-sm font-semibold">{order.title}</p><p className="mt-0.5 text-[11px] text-gray-500">{order.subtitle}</p></div>
      </div>
      <div className="flex items-center gap-3"><Badge tone={formatStatusTone(order.status)}>{order.status}</Badge><span className="text-[10px] text-gray-400">{order.updatedAt}</span></div>
    </div>
  );
}

function RidesPage({
  platform,
  updatePlatform,
  onToast,
  onAssistant,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onToast: (message: string) => void;
  onAssistant: () => void;
}) {
  const [origin, setOrigin] = useState("APU Block C Level 9");
  const [destination, setDestination] = useState("Bukit Jalil LRT");
  const [mode, setMode] = useState<"Live" | "Scheduled">("Live");
  const [departureDate, setDepartureDate] = useState("2026-12-06");
  const [departure, setDeparture] = useState("10:30");
  const [passengers, setPassengers] = useState(1);
  const [smallBags, setSmallBags] = useState(0);
  const [largeBags, setLargeBags] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const [selectedRide, setSelectedRide] = useState<RideRoom | null>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [createTitle, setCreateTitle] = useState("");
  const [createCapacity, setCreateCapacity] = useState(3);
  const [showMap, setShowMap] = useState(false);

  const candidates = useMemo(() => {
    const from = origin.toLowerCase().trim();
    const to = destination.toLowerCase().trim();
    const targetMinutes = minutesFromClock(departure);
    if (targetMinutes === null) return [];
    return platform.rides
      .filter((ride) => ride.status === "Recruiting" && ride.seats >= passengers)
      .filter((ride) => ride.host !== "You · demo")
      .filter((ride) => ride.departureDate === departureDate)
      .filter((ride) => ride.smallBags >= smallBags && ride.largeBags >= largeBags)
      .map((ride) => {
        const rideMinutes = minutesFromClock(ride.departure);
        const timeDifference = rideMinutes === null
          ? Number.POSITIVE_INFINITY
          : mode === "Live"
            ? rideMinutes - targetMinutes
            : Math.abs(rideMinutes - targetMinutes);
        const routeMatch = Number(ride.origin.toLowerCase().includes(from.split(" ").slice(-2).join(" ")) || from.includes(ride.origin.toLowerCase())) +
          Number(ride.destination.toLowerCase().includes(to) || to.includes(ride.destination.toLowerCase()));
        const routeScore = routeMatch > 0 ? ride.routeScore : Math.max(50, ride.routeScore - 20);
        const timeScore = Math.max(0, 100 * (1 - timeDifference / 15));
        return { ride, timeDifference, score: 0.7 * routeScore + 0.3 * timeScore };
      })
      .filter((candidate) => candidate.timeDifference >= 0 && candidate.timeDifference <= 15)
      .sort((a, b) => b.score - a.score || a.timeDifference - b.timeDifference);
  }, [platform.rides, origin, destination, mode, departureDate, departure, passengers, smallBags, largeBags]);

  function applyForRide(ride: RideRoom) {
    if (platform.joinedRideIds.includes(ride.id)) {
      onToast("You already have an active request for this demo room.");
      setSelectedRide(null);
      return;
    }
    updatePlatform((current) => ({
      ...current,
      joinedRideIds: [...current.joinedRideIds, ride.id],
      orders: [
        {
          id: `order-${Date.now()}`,
          type: "ride",
          title: ride.title,
          subtitle: `${ride.departure} · ${passengers} passenger${passengers > 1 ? "s" : ""} · request sent`,
          status: "Pending confirmation",
          updatedAt: "Just now",
          relatedId: ride.id,
          requestedPassengers: passengers,
          demo: true,
        },
        ...current.orders,
      ],
    }));
    onToast("Demo join request created. The host must confirm before a seat is reserved.");
    setSelectedRide(null);
  }

  function respondToRideRequest(orderId: string, accept: boolean) {
    let seatsUnavailable = false;
    updatePlatform((current) => {
      const request = current.orders.find((order) => order.id === orderId);
      const room = request?.relatedId ? current.rides.find((ride) => ride.id === request.relatedId) : undefined;
      const requestedPassengers = request?.requestedPassengers ?? 1;
      if (!request || !room || request.status !== "Pending confirmation") return current;
      if (accept && (room.status !== "Recruiting" || room.seats < requestedPassengers)) {
        seatsUnavailable = true;
        return current;
      }
      const nextOrders = current.orders.map((order) => order.id === orderId
        ? { ...order, status: accept ? "Confirmed" as const : "Cancelled" as const, subtitle: `${order.subtitle} · ${accept ? "host accepted" : "host declined"}` }
        : order);
      const nextRides = accept
        ? current.rides.map((ride) => ride.id === room.id ? {
          ...ride,
          seats: ride.seats - requestedPassengers,
          status: ride.seats - requestedPassengers === 0 ? "Confirmed" as const : ride.status,
        } : ride)
        : current.rides;
      const nextChats = accept ? [{
        id: `chat-${Date.now()}`,
        title: room.title,
        context: `Ride · ${room.origin} → ${room.destination}`,
        category: "Ride" as const,
        roles: ["student"] as PlatformRole[],
        unread: 0,
        updatedAt: "Just now",
        messages: [{ id: `message-${Date.now()}`, sender: "other" as const, text: "Your join request was accepted. Confirm the public pickup point together.", time: "Now" }],
        demo: true as const,
      }, ...current.chats] : current.chats;
      return { ...current, orders: nextOrders, rides: nextRides, chats: nextChats };
    });
    onToast(seatsUnavailable ? "The room no longer has enough seats. The request remains pending for review." : accept ? "Request accepted, seats updated, and a demo room chat was created." : "Request declined. No seat was reserved.");
  }

  function addSampleRideRequest(room: RideRoom) {
    updatePlatform((current) => {
      if (current.orders.some((order) => order.relatedId === room.id && order.status === "Pending confirmation")) return current;
      return {
        ...current,
        orders: [{
          id: `order-${Date.now()}`,
          type: "ride",
          title: room.title,
          subtitle: `${room.departure} · 1 passenger · synthetic sample request`,
          status: "Pending confirmation",
          updatedAt: "Just now",
          relatedId: room.id,
          requestedPassengers: 1,
          demo: true,
        }, ...current.orders],
      };
    });
    onToast("Synthetic sample request added for the host-review demo.");
  }

  function publishRide(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const capacity = Math.max(passengers, createCapacity);
    const room: RideRoom = {
      id: `ride-${Date.now()}`,
      title: createTitle.trim() || `${origin} → ${destination}`,
      origin,
      destination,
      departureDate,
      departure,
      mode,
      host: "You · demo",
      university: "APU",
      seats: Math.max(0, capacity - passengers),
      capacity,
      smallBags: Math.max(smallBags, 2),
      largeBags: Math.max(largeBags, 1),
      routeScore: 100,
      timeDifference: 0,
      status: "Recruiting",
      demo: true,
    };
    updatePlatform((current) => ({
      ...current,
      rides: [room, ...current.rides],
      orders: [
        {
          id: `order-${Date.now()}`,
          type: "ride",
          title: room.title,
          subtitle: `${departure} · host · ${capacity} total seats`,
          status: "Confirmed",
          updatedAt: "Just now",
          demo: true,
        },
        ...current.orders,
      ],
    }));
    setShowCreate(false);
    setCreateTitle("");
    onToast("Demo ride room published and linked to your order list.");
  }

  return (
    <div>
      <PageTitle eyebrow="STUDENT · SMART MOBILITY" title="Campus rides" description="Find people going your way, compare the route and time, then request to join. No seat is reserved until the host accepts." action={<Button variant="secondary" onClick={onAssistant}>✦ Ask mobility AI</Button>} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(310px,.65fr)]">
        <div className="space-y-5">
          <Panel className="p-5 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <div><h2 className="text-lg font-semibold">Find a ride</h2><p className="mt-1 text-xs text-gray-500">A match is a suggestion, not an automatic booking.</p></div>
              <div className="flex rounded-xl bg-gray-100 p-1">
                {(["Live", "Scheduled"] as const).map((item) => <button key={item} onClick={() => setMode(item)} className={classNames("rounded-lg px-3 py-2 text-xs font-semibold transition", mode === item ? "bg-white text-gray-900 shadow-sm" : "text-gray-500")}>{item === "Live" ? "Leave now" : "Schedule"}</button>)}
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-semibold text-gray-600">From
                <input value={origin} onChange={(event) => setOrigin(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-900 outline-none focus:border-blue-400" />
              </label>
              <label className="text-xs font-semibold text-gray-600">To
                <input value={destination} onChange={(event) => setDestination(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-3 text-sm font-normal text-gray-900 outline-none focus:border-blue-400" />
              </label>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-5">
                <label className="text-xs font-semibold text-gray-600">Date
                  <input type="date" value={departureDate} onChange={(event) => setDepartureDate(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal" />
                </label>
                <label className="text-xs font-semibold text-gray-600">{mode === "Scheduled" ? "Departure" : "Search time"}
                <input type="time" value={departure} onChange={(event) => setDeparture(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal" />
                </label>
              <label className="text-xs font-semibold text-gray-600">Passengers
                <select value={passengers} onChange={(event) => setPassengers(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal">
                  {[1, 2, 3, 4].map((value) => <option key={value} value={value}>{value} {value === 1 ? "person" : "people"}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-gray-600">Small bags
                <select value={smallBags} onChange={(event) => setSmallBags(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal">
                  {[0, 1, 2, 3].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
              <label className="text-xs font-semibold text-gray-600">Large bags
                <select value={largeBags} onChange={(event) => setLargeBags(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal">
                  {[0, 1, 2].map((value) => <option key={value} value={value}>{value}</option>)}
                </select>
              </label>
            </div>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[11px] text-gray-500">Scheduled matching uses a ±15 minute window. Bag and seat checks happen before ranking.</p>
              <Button onClick={() => onToast(`${candidates.length} eligible demo rooms found using capacity-first matching.`)}>Find matches <span aria-hidden>→</span></Button>
            </div>
          </Panel>

          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4 sm:px-6">
              <div><p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">MATCH OVERVIEW</p><h2 className="mt-1 text-base font-semibold">Top {Math.min(3, candidates.length)} matches</h2></div>
              <div className="flex gap-2"><Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => setShowMap((value) => !value)}>{showMap ? "Hide map" : "Open map"}</Button><Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => setShowCreate(true)}>Start my ride</Button></div>
            </div>
            {showMap && <RideMap origin={origin} destination={destination} rides={candidates.slice(0, 3).map((item) => item.ride)} />}
            <div className="divide-y divide-gray-100">
              {candidates.slice(0, showAll ? undefined : 3).map(({ ride, score, timeDifference }) => (
                <div key={ride.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className={classNames("mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-sm font-bold", ride.mode === "Live" ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-700")}>{ride.mode === "Live" ? "●" : "◷"}</span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-semibold">{ride.title}</h3><Badge tone={ride.mode === "Live" ? "amber" : "green"}>{ride.mode}</Badge><Badge>{ride.seats} seats left</Badge></div>
                      <p className="mt-1 text-xs text-gray-500">{ride.origin} <span className="px-1 text-gray-300">→</span> {ride.destination} · {ride.departure} · {ride.host}</p>
                      <p className="mt-2 text-[11px] text-gray-600">Rule match <strong>{Math.round(score)}/100</strong> · {timeDifference} min difference · {ride.largeBags} large-bag spaces</p>
                    </div>
                  </div>
                  <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => setSelectedRide(ride)}>View ride</Button>
                </div>
              ))}
              {candidates.length === 0 && <div className="px-6 py-12 text-center"><div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-xl">⌖</div><h3 className="font-semibold">No eligible rides found</h3><p className="mx-auto mt-2 max-w-md text-sm text-gray-500">Try changing the time, passenger count or luggage. You can still start a new ride below.</p></div>}
            </div>
            {candidates.length > 3 && <div className="border-t border-gray-100 px-6 py-3 text-center"><button onClick={() => setShowAll((value) => !value)} className="text-xs font-semibold text-blue-700">{showAll ? "Show top three" : `View all ${candidates.length} matches`}</button></div>}
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel className="overflow-hidden">
            <div className="bg-[#111318] p-5 text-white">
              <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.18em] text-white/50">ACCESSIBLE CAMPUS ROUTE</p><h2 className="mt-2 text-lg font-semibold">Block C → Shuttle bay</h2></div><span className="text-2xl">♿</span></div>
            </div>
            <div className="space-y-4 p-5">
              <div className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">1</span><div><p className="text-sm font-semibold">Take Lift Core B</p><p className="mt-1 text-xs leading-5 text-gray-500">From Auditorium 3, Level 9 to the ground concourse.</p></div></div>
              <div className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">2</span><div><p className="text-sm font-semibold">Follow the covered walkway</p><p className="mt-1 text-xs leading-5 text-gray-500">Use the step-free concourse toward the main pickup area.</p></div></div>
              <div className="flex gap-3"><span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-xs font-bold text-emerald-700">3</span><div><p className="text-sm font-semibold">Check the marked boarding point</p><p className="mt-1 text-xs leading-5 text-gray-500">Ask campus staff to confirm today&apos;s accessible boarding arrangements.</p></div></div>
              <div className="rounded-xl border border-amber-100 bg-amber-50 p-3 text-[11px] leading-5 text-amber-900">Illustrative campus route only. Lift availability, shuttle timing and queue status are not connected to live services.</div>
            </div>
          </Panel>
          <Panel className="p-5">
            <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">SHUTTLE INFO</p><h3 className="mt-1 font-semibold">Campus service desk</h3></div><Badge tone="amber">Sample status</Badge></div>
            <div className="mt-4 space-y-3 text-xs">
              <div className="flex justify-between"><span className="text-gray-500">Next update</span><strong>Not connected</strong></div>
              <div className="flex justify-between"><span className="text-gray-500">Queue estimate</span><strong>Not available</strong></div>
              <div className="flex justify-between"><span className="text-gray-500">Access support</span><strong>Ask campus staff</strong></div>
            </div>
            <p className="mt-4 border-t border-gray-100 pt-3 text-[10px] leading-5 text-gray-400">No live bus, queue or service feed is available in this prototype.</p>
          </Panel>
          <Panel className="p-5">
            <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">My ride requests</h3><Badge>{platform.orders.filter((order) => order.type === "ride").length}</Badge></div>
            {platform.orders.filter((order) => order.type === "ride").slice(0, 2).map((order) => <div key={order.id} className="border-t border-gray-100 py-3"><p className="text-xs font-semibold">{order.title}</p><div className="mt-1 flex justify-between text-[10px] text-gray-500"><span>{order.subtitle}</span><span>{order.status}</span></div></div>)}
          </Panel>
          <Panel className="p-5">
            <div className="mb-3 flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">HOST CONTROLS</p><h3 className="mt-1 font-semibold">Requests for my rooms</h3></div><Badge>{platform.rides.filter((ride) => ride.host === "You · demo").length} rooms</Badge></div>
            {platform.rides.filter((ride) => ride.host === "You · demo").map((room) => {
              const requests = platform.orders.filter((order) => order.type === "ride" && order.relatedId === room.id && order.status === "Pending confirmation");
              return <div key={room.id} className="border-t border-gray-100 py-3"><p className="text-xs font-semibold">{room.title}</p><p className="mt-1 text-[10px] text-gray-500">{room.seats} seats left · {room.departure}</p>
                {requests.map((request) => <div key={request.id} className="mt-3 rounded-xl bg-gray-50 p-3"><p className="text-[11px] font-medium">{request.requestedPassengers ?? 1} passenger · synthetic demo request</p><div className="mt-2 flex gap-2"><Button className="min-h-8 px-3 text-[10px]" onClick={() => respondToRideRequest(request.id, true)}>Accept</Button><Button variant="secondary" className="min-h-8 px-3 text-[10px]" onClick={() => respondToRideRequest(request.id, false)}>Decline</Button></div></div>)}
                {requests.length === 0 && <button onClick={() => addSampleRideRequest(room)} className="mt-2 text-[10px] font-semibold text-blue-700 hover:underline">Add synthetic request for demo review →</button>}
              </div>;
            })}
            {platform.rides.filter((ride) => ride.host === "You · demo").length === 0 && <p className="border-t border-gray-100 py-3 text-[11px] text-gray-500">Start a ride to manage join requests here.</p>}
            <p className="mt-2 text-[10px] leading-5 text-gray-400">Pending requests do not reserve seats. Acceptance rechecks capacity before updating this demo room.</p>
          </Panel>
        </div>
      </div>

      {selectedRide && <Dialog title={selectedRide.title} subtitle="Ride details · no live vehicle or price information" onClose={() => setSelectedRide(null)}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Detail label="Pickup area" value={selectedRide.origin} />
            <Detail label="Drop-off area" value={selectedRide.destination} />
            <Detail label="Departure" value={`${selectedRide.departureDate} · ${selectedRide.departure} · ${selectedRide.mode}`} />
            <Detail label="Available seats" value={`${selectedRide.seats} of ${selectedRide.capacity}`} />
            <Detail label="Luggage" value={`${selectedRide.smallBags} small · ${selectedRide.largeBags} large`} />
            <Detail label="Estimated cost" value="To be confirmed" />
          </div>
          <div className="rounded-xl bg-blue-50 p-3 text-xs leading-5 text-blue-900">The host reviews your request. It does not reserve a seat or start a chat until accepted.</div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setSelectedRide(null)}>Back to matches</Button><Button onClick={() => applyForRide(selectedRide)}>Request to join</Button></div>
        </div>
      </Dialog>}

      {showCreate && <Dialog title="Start your ride" subtitle="Review the route, time and capacity. This creates a demo room and a linked order." onClose={() => setShowCreate(false)}>
        <form onSubmit={publishRide} className="space-y-4">
          <label className="block text-xs font-semibold text-gray-600">Room name
            <input value={createTitle} onChange={(event) => setCreateTitle(event.target.value)} placeholder={`${origin} → ${destination}`} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-gray-600">Departure
              <div className="mt-2 grid grid-cols-2 gap-2"><input type="date" value={departureDate} onChange={(event) => setDepartureDate(event.target.value)} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal" /><input type="time" value={departure} onChange={(event) => setDeparture(event.target.value)} className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal" /></div>
            </label>
            <label className="block text-xs font-semibold text-gray-600">Total passenger capacity
              <select value={createCapacity} onChange={(event) => setCreateCapacity(Number(event.target.value))} className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-normal">
                {[1, 2, 3, 4, 5, 6].map((value) => <option key={value} value={value}>{value} incl. you</option>)}
              </select>
            </label>
          </div>
          <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">The organizer is not assumed to be the driver. Vehicle, fare and meetup details remain to be confirmed.</p>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setShowCreate(false)}>Cancel</Button><Button type="submit">Publish demo room</Button></div>
        </form>
      </Dialog>}
    </div>
  );
}

function RideMap({ origin, destination, rides }: { origin: string; destination: string; rides: RideRoom[] }) {
  return (
    <div className="border-b border-gray-100 bg-[#f4f7fb] p-5">
      <div className="relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-5">
        <div className="absolute inset-0 opacity-60" aria-hidden>
          <div className="absolute left-[8%] top-[25%] h-px w-[84%] rotate-[7deg] bg-blue-100" />
          <div className="absolute left-[14%] top-[70%] h-px w-[72%] -rotate-[11deg] bg-gray-200" />
          <div className="absolute left-[45%] top-[5%] h-[90%] w-px rotate-[13deg] bg-gray-100" />
        </div>
        <div className="relative z-10 flex min-h-[140px] flex-col justify-between sm:flex-row sm:items-center">
          <div className="text-xs font-semibold"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white">A</span>{origin}</div>
          <div className="my-4 flex flex-wrap items-center justify-center gap-2 sm:my-0">
            {rides.map((ride) => <span key={ride.id} className={classNames("rounded-full border px-3 py-1.5 text-[10px] font-semibold shadow-sm", ride.mode === "Scheduled" ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800")}>{ride.mode === "Scheduled" ? "◷" : "●"} {ride.host} · {ride.departure}</span>)}
            {rides.length === 0 && <span className="text-[11px] text-gray-400">No eligible room markers</span>}
          </div>
          <div className="text-xs font-semibold"><span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-white">B</span>{destination}</div>
        </div>
        <div className="relative z-10 mt-3 flex flex-wrap justify-between gap-2 border-t border-gray-100 pt-3 text-[10px] text-gray-500"><span>Map preview uses illustrative route lines only.</span><span><span className="text-emerald-700">◷ Scheduled</span> · <span className="text-amber-700">● Live</span></span></div>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl bg-gray-50 p-3"><p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">{label}</p><p className="mt-1 text-sm font-medium text-gray-800">{value}</p></div>;
}

function MealsPage({
  platform,
  updatePlatform,
  onNavigate,
  onToast,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onNavigate: (section: string) => void;
  onToast: (message: string) => void;
}) {
  const [mode, setMode] = useState<"Group Buying" | "Delivery Sharing" | "Dine Together">("Group Buying");
  const [showNeedForm, setShowNeedForm] = useState(false);
  const [needText, setNeedText] = useState("");

  function joinDeal(deal: MerchantDeal) {
    if (platform.orders.some((order) => order.title === deal.title && order.status !== "Cancelled")) {
      onToast("You already have an active demo order for this group.");
      return;
    }
    const now = createDemoId("meal");
    updatePlatform((current) => ({
      ...current,
      orders: [{
        id: `order-${now}`,
        type: "meal",
        title: deal.title,
        subtitle: `${deal.price} · request to join · merchant confirmation required`,
        status: "Pending confirmation",
        updatedAt: "Just now",
        relatedId: deal.id,
        demo: true,
      }, ...current.orders],
      chats: [{
        id: `chat-${now}`,
        title: `${deal.title} · group`,
        context: `Meal · ${deal.price} · group batch`,
        category: "Meal",
        roles: ["student", "merchant"],
        unread: 0,
        updatedAt: "Just now",
        messages: [{ id: `message-${now}`, sender: "you", text: "I’d like to join this batch. Please confirm pickup details.", time: "Now" }],
        demo: true,
      }, ...current.chats],
    }));
    onToast("Demo request added to your orders. This does not process a payment.");
  }

  function sendMealRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const title = mode === "Delivery Sharing" ? "Delivery share request" : "Dine together request";
    updatePlatform((current) => ({
      ...current,
      orders: [{
        id: `order-${Date.now()}`,
        type: "meal",
        title,
        subtitle: `${needText.trim()} · waiting for members`,
        status: "Pending confirmation",
        updatedAt: "Just now",
        demo: true,
      }, ...current.orders],
      chats: [{
        id: `chat-${Date.now()}`,
        title: "Your meal group",
        context: `Meal · ${mode}`,
        category: "Meal",
        roles: ["student"],
        unread: 0,
        updatedAt: "Just now",
        messages: [{ id: `message-${Date.now()}`, sender: "you", text: needText.trim(), time: "Now" }],
        demo: true,
      }, ...current.chats],
    }));
    setShowNeedForm(false);
    setNeedText("");
    onToast("Demo meal request created with a linked conversation. No external order was placed.");
    onNavigate("messages");
  }

  const modeDescriptions = {
    "Group Buying": "Browse merchant batches and join once you understand the price and pickup plan.",
    "Delivery Sharing": "Find people ordering nearby around the same time; split delivery costs only after confirming them together.",
    "Dine Together": "Meet campus dining companions. Each person settles their own bill at the venue.",
  };

  return (
    <div>
      <PageTitle eyebrow="STUDENT · MEAL SHARING" title="Find your way to a good meal" description="Three distinct ways to share a meal — with separate cost and confirmation rules." action={<Button variant="secondary" onClick={() => onNavigate("profile")}>My meal orders</Button>} />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        {(["Group Buying", "Delivery Sharing", "Dine Together"] as const).map((item, index) => (
          <button key={item} onClick={() => setMode(item)} className={classNames("rounded-2xl border p-4 text-left transition", mode === item ? "border-gray-900 bg-gray-900 text-white shadow-lg" : "border-gray-200 bg-white hover:border-gray-400")}>
            <div className="flex items-center justify-between"><span className="text-[10px] font-bold tracking-[0.16em] opacity-60">0{index + 1}</span><span className="text-lg">{["▦", "◉", "☕"][index]}</span></div>
            <h2 className="mt-4 text-base font-semibold">{item}</h2>
            <p className={classNames("mt-2 text-xs leading-5", mode === item ? "text-white/65" : "text-gray-500")}>{modeDescriptions[item]}</p>
          </button>
        ))}
      </div>

      {mode === "Group Buying" ? (
        <div className="grid gap-5 xl:grid-cols-[1fr_320px]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">OPEN BATCHES · APU</p><h2 className="mt-1 text-lg font-semibold">Merchant group deals</h2></div><Badge tone="amber">Sample menu</Badge></div>
            {platform.deals.filter((deal) => deal.status !== "Draft").map((deal) => (
              <Panel key={deal.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-[220px] flex-1">
                    <div className="flex flex-wrap items-center gap-2"><h3 className="text-base font-semibold">{deal.title}</h3><Badge tone={formatStatusTone(deal.status)}>{deal.status}</Badge></div>
                    <p className="mt-2 text-sm leading-6 text-gray-500">{deal.description}</p>
                    <div className="mt-4 flex flex-wrap gap-4 text-xs text-gray-500"><span>Pickup · campus meeting point</span><span>{deal.joined}/{deal.minimum} minimum portions</span></div>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${Math.min(100, (deal.joined / deal.minimum) * 100)}%` }} /></div>
                  </div>
                  <div className="min-w-[128px] text-right"><p className="text-lg font-semibold">{deal.price}</p><p className="mt-1 text-[10px] text-gray-400">price shown in sample data</p><Button className="mt-4 w-full" onClick={() => joinDeal(deal)}>Request to join</Button></div>
                </div>
              </Panel>
            ))}
          </div>
          <Panel className="h-fit p-5">
            <p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">BEFORE YOU JOIN</p>
            <h3 className="mt-2 font-semibold">Confirm the batch details</h3>
            <ul className="mt-4 space-y-3 text-xs leading-5 text-gray-600">
              <li>• A minimum order count does not mean the merchant has confirmed.</li>
              <li>• The merchant confirms availability and the pickup time.</li>
              <li>• This prototype does not collect payment or place an external food order.</li>
            </ul>
            <p className="mt-5 border-t border-gray-100 pt-4 text-[10px] leading-5 text-amber-800">Sample prices and batches are illustrative demo records.</p>
          </Panel>
        </div>
      ) : (
        <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
          <Panel className="p-6 sm:p-8">
            <p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">{mode === "Delivery Sharing" ? "DELIVERY SHARING" : "DINE TOGETHER"} · APU</p>
            <h2 className="mt-2 text-xl font-semibold">{mode === "Delivery Sharing" ? "Share the delivery, not the order." : "Make a plan to eat together."}</h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-500">{modeDescriptions[mode]}</p>
            <div className="mt-6 grid gap-3 md:grid-cols-2">
              <button onClick={() => { setShowNeedForm(true); setNeedText(mode === "Delivery Sharing" ? "Ordering lunch near APU around 12:30. Looking for nearby orders to share delivery." : "Looking for lunch companions near APU around 12:30. Budget RM 20 per person."); }} className="rounded-2xl border border-gray-200 bg-gray-50 p-4 text-left hover:border-gray-400">
                <span className="text-xs font-semibold text-gray-400">OPTION A</span><h3 className="mt-2 font-semibold">Describe what you need</h3><p className="mt-1 text-xs leading-5 text-gray-500">Share timing, area and budget preferences; review a match before joining.</p>
              </button>
              <button onClick={() => setShowNeedForm(true)} className="rounded-2xl border border-gray-200 p-4 text-left hover:border-gray-400">
                <span className="text-xs font-semibold text-gray-400">OPTION B</span><h3 className="mt-2 font-semibold">Start a new group</h3><p className="mt-1 text-xs leading-5 text-gray-500">Post your own request and invite others to coordinate.</p>
              </button>
            </div>
            <div className="mt-6 rounded-xl border border-amber-100 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
              {mode === "Delivery Sharing" ? "Delivery fee allocation is agreed by participants; no third-party ordering or payment is connected." : "Diners pay the venue themselves. A group post is not a restaurant reservation."}
            </div>
          </Panel>
          <Panel className="p-5">
            <p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">YOUR CURRENT MEAL ORDERS</p>
            <div className="mt-3 divide-y divide-gray-100">
              {platform.orders.filter((order) => order.type === "meal").slice(0, 4).map((order) => <div key={order.id} className="py-3"><p className="text-sm font-semibold">{order.title}</p><p className="mt-1 text-[11px] text-gray-500">{order.subtitle}</p><Badge tone={formatStatusTone(order.status)}>{order.status}</Badge></div>)}
              {platform.orders.filter((order) => order.type === "meal").length === 0 && <p className="py-5 text-sm text-gray-500">No meal requests yet.</p>}
            </div>
          </Panel>
        </div>
      )}

      {showNeedForm && <Dialog title={mode === "Delivery Sharing" ? "Delivery-share request" : "Dine-together request"} subtitle="Set your own terms. A match is not a confirmed order." onClose={() => setShowNeedForm(false)}>
        <form onSubmit={sendMealRequest} className="space-y-4">
          <label className="block text-xs font-semibold text-gray-600">What are you looking for?
            <textarea required value={needText} onChange={(event) => setNeedText(event.target.value)} rows={4} className="mt-2 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal leading-6" placeholder="Timing, area, dietary preferences or budget…" />
          </label>
          <div className="rounded-xl bg-gray-50 p-3 text-xs leading-5 text-gray-500">Your request and conversation will be stored as local demo data in this browser.</div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setShowNeedForm(false)}>Cancel</Button><Button type="submit">Create request</Button></div>
        </form>
      </Dialog>}
    </div>
  );
}

function FeedPage({
  platform,
  updatePlatform,
  role,
  onNavigate,
  onToast,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  role: PlatformRole;
  onNavigate: (section: string) => void;
  onToast: (message: string) => void;
}) {
  const [category, setCategory] = useState<string>("All");
  const [search, setSearch] = useState("");
  const [showComposer, setShowComposer] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [newCategory, setNewCategory] = useState<CampusPost["category"]>("Campus life");
  const [reported, setReported] = useState<string | null>(null);

  const isTraveler = role === "traveler";
  const posts = useMemo(() => platform.posts
    .filter((post) => post.audience === (isTraveler ? "travelers" : "students"))
    .filter((post) => !isTraveler || post.category !== "Second-hand")
    .filter((post) => category === "All" || post.category === category)
    .filter((post) => `${post.title} ${post.body} ${post.author}`.toLowerCase().includes(search.toLowerCase())),
  [platform.posts, isTraveler, category, search]);

  function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const post: CampusPost = {
      id: `post-${Date.now()}`,
      category: newCategory,
      audience: isTraveler ? "travelers" : "students",
      title: title.trim(),
      body: body.trim(),
      author: "You · demo",
      school: "APU · demo identity",
      time: "Just now",
      replies: 0,
      ...(newCategory === "Second-hand" ? { status: "Available" as const } : {}),
      demo: true,
    };
    updatePlatform((current) => ({ ...current, posts: [post, ...current.posts] }));
    setShowComposer(false);
    setTitle("");
    setBody("");
    onToast("Demo post published. It is not visible to other users or a shared server.");
  }

  function updatePost(postId: string, updater: (post: CampusPost) => CampusPost) {
    updatePlatform((current) => ({ ...current, posts: current.posts.map((post) => post.id === postId ? updater(post) : post) }));
  }

  function startConversation(post: CampusPost) {
    updatePlatform((current) => ({
      ...current,
      chats: [{
        id: `chat-${Date.now()}`,
        title: post.author,
        context: `Campus feed · ${post.title}`,
        category: post.category === "Second-hand" ? "Marketplace" : post.category === "Ride buddy" ? "Ride" : "Meal",
        roles: [role],
        unread: 0,
        updatedAt: "Just now",
        messages: [{ id: `message-${Date.now()}`, sender: "you", text: `Hi, I saw your post: ${post.title}`, time: "Now" }],
        demo: true,
      }, ...current.chats],
    }));
    onNavigate("messages");
  }

  return (
    <div>
      <PageTitle eyebrow={isTraveler ? "TRAVELER · PUBLIC STORIES" : "STUDENT · CAMPUS COMMUNITY"} title={isTraveler ? "Travel stories" : "Campus feed"} description={isTraveler ? "Public travel tips and events only. Student-only campus and marketplace posts are not shown to traveler accounts." : "Find activities, practical skills, ride companions and items being reused around campus."} action={<Button onClick={() => setShowComposer(true)}>＋ Create post</Button>} />
      <Panel className="mb-5 p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5">
            {(isTraveler ? ["All", "Events", "Campus life"] : [...CATEGORIES]).map((item) => <button key={item} onClick={() => setCategory(item)} className={classNames("rounded-lg px-3 py-2 text-xs font-semibold", category === item ? "bg-gray-900 text-white" : "text-gray-500 hover:bg-gray-100")}>{item}</button>)}
          </div>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search posts…" className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs outline-none focus:border-gray-500 lg:max-w-[220px]" />
        </div>
      </Panel>
      <div className="grid gap-4 lg:grid-cols-2">
        {posts.map((post, index) => (
          <Panel key={post.id} className="overflow-hidden">
            <div className={classNames("h-1.5", ["bg-[#111318]", "bg-blue-500", "bg-emerald-500", "bg-amber-400"][index % 4])} />
            <div className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2"><Badge tone={post.category === "Ride buddy" ? "blue" : post.category === "Second-hand" ? "green" : "gray"}>{post.category}</Badge>{post.status && <Badge tone={post.status === "Available" ? "green" : "amber"}>{post.status}</Badge>}</div>
                <span className="text-[10px] text-gray-400">{post.time}</span>
              </div>
              <h2 className="mt-4 text-lg font-semibold tracking-tight">{post.title}</h2>
              <p className="mt-2 text-sm leading-6 text-gray-600">{post.body}</p>
              {post.price && <p className="mt-3 text-sm font-semibold">{post.price} <span className="text-[10px] font-normal text-gray-400">· seller-stated demo price</span></p>}
              <div className="mt-5 flex items-center justify-between border-t border-gray-100 pt-4">
                <div><p className="text-xs font-semibold">{post.author}</p><p className="mt-1 text-[10px] text-gray-400">{post.school} · {post.replies} replies</p></div>
                <div className="flex gap-1">
                  <button onClick={() => updatePlatform((current) => ({ ...current, savedPostIds: current.savedPostIds.includes(post.id) ? current.savedPostIds.filter((id) => id !== post.id) : [...current.savedPostIds, post.id] }))} className="rounded-lg px-2.5 py-2 text-xs text-gray-500 hover:bg-gray-100" aria-label="Save post">{platform.savedPostIds.includes(post.id) ? "★ Saved" : "☆ Save"}</button>
                  {post.category === "Second-hand" && post.status === "Available" && !isTraveler && <button onClick={() => startConversation(post)} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50">Request item</button>}
                  {post.category === "Second-hand" && post.status === "Available" && post.author === "You · demo" && <button onClick={() => { updatePost(post.id, (current) => ({ ...current, status: "Sold" })); onToast("Your demo listing is marked sold. The post remains available for review history."); }} className="rounded-lg px-2.5 py-2 text-xs font-semibold text-emerald-700 hover:bg-emerald-50">Mark sold</button>}
                  {!isTraveler && <button onClick={() => startConversation(post)} className="rounded-lg bg-gray-900 px-3 py-2 text-xs font-semibold text-white hover:bg-gray-700">Message</button>}
                  <button onClick={() => setReported(post.id)} className="rounded-lg px-2.5 py-2 text-xs text-gray-400 hover:bg-gray-100" aria-label="Report post">⋯</button>
                </div>
              </div>
              {reported === post.id && <div className="mt-4 rounded-xl border border-amber-100 bg-amber-50 p-3 text-xs text-amber-900"><p className="font-semibold">Report this post?</p><p className="mt-1 leading-5">A report creates a local demo note only. It is not sent to an organizer or shared review queue, and does not automatically penalize anyone.</p><div className="mt-2 flex gap-2"><button onClick={() => { setReported(null); onToast("Demo report acknowledged locally; no shared review queue is connected."); }} className="font-semibold underline">Submit demo report</button><button onClick={() => setReported(null)}>Cancel</button></div></div>}
            </div>
          </Panel>
        ))}
      </div>
      {posts.length === 0 && <Panel className="p-12 text-center"><h2 className="font-semibold">No posts match this view</h2><p className="mt-2 text-sm text-gray-500">Try another category or search term.</p></Panel>}

      {showComposer && <Dialog title={isTraveler ? "Share a travel story" : "Create a campus post"} subtitle="Posts are local demo content. Don't include private contact details or account credentials." onClose={() => setShowComposer(false)}>
        <form onSubmit={publish} className="space-y-4">
          <label className="block text-xs font-semibold text-gray-600">Category
            <select value={newCategory} onChange={(event) => setNewCategory(event.target.value as CampusPost["category"])} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal">
              {(isTraveler ? ["Events", "Campus life"] : CATEGORIES.slice(1)).map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block text-xs font-semibold text-gray-600">Title
            <input required maxLength={100} value={title} onChange={(event) => setTitle(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" />
          </label>
          <label className="block text-xs font-semibold text-gray-600">Details
            <textarea required maxLength={1000} rows={4} value={body} onChange={(event) => setBody(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal leading-6" />
          </label>
          {newCategory === "Second-hand" && <p className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">State condition and pickup area clearly. This platform does not process payments.</p>}
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setShowComposer(false)}>Cancel</Button><Button type="submit">Publish demo post</Button></div>
        </form>
      </Dialog>}
    </div>
  );
}

function MessagesPage({
  platform,
  role,
  updatePlatform,
  onToast,
}: {
  platform: PlatformState;
  role: PlatformRole;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onToast: (message: string) => void;
}) {
  const [selectedId, setSelectedId] = useState(platform.chats.find((thread) => thread.roles.includes(role))?.id ?? "");
  const [query, setQuery] = useState("");
  const [message, setMessage] = useState("");
  const [blockedIds, setBlockedIds] = useState<string[]>([]);
  const [reportId, setReportId] = useState<string | null>(null);
  const visibleThreads = platform.chats.filter((thread) => thread.roles.includes(role));
  const selectedThread = visibleThreads.find((thread) => thread.id === selectedId) ?? visibleThreads[0];
  const threads = visibleThreads.filter((thread) => `${thread.title} ${thread.context}`.toLowerCase().includes(query.toLowerCase()));

  useEffect(() => {
    if (selectedThread && selectedThread.unread > 0) {
      updatePlatform((current) => ({ ...current, chats: current.chats.map((thread) => thread.id === selectedThread.id ? { ...thread, unread: 0 } : thread) }));
    }
  }, [selectedThread, updatePlatform]);

  function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedThread || !message.trim()) return;
    if (blockedIds.includes(selectedThread.id)) {
      onToast("This demo conversation is blocked. Unblock it to continue.");
      return;
    }
    const nextMessage: ChatMessage = { id: createDemoId("message"), sender: "you", text: message.trim(), time: "Now" };
    updatePlatform((current) => ({
      ...current,
      chats: current.chats.map((thread) => thread.id === selectedThread.id ? { ...thread, messages: [...thread.messages, nextMessage], updatedAt: "Just now" } : thread),
    }));
    setMessage("");
  }

  return (
    <div>
      <PageTitle eyebrow="SHARED PLATFORM · C01" title="Messages" description="One inbox for ride rooms, meal groups, marketplace conversations and travel coordination." />
      <Panel className="grid min-h-[620px] overflow-hidden lg:grid-cols-[320px_1fr]">
        <div className="border-b border-gray-200 lg:border-b-0 lg:border-r">
          <div className="border-b border-gray-100 p-4"><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search messages…" className="w-full rounded-xl bg-gray-100 px-3 py-2.5 text-xs outline-none focus:bg-white focus:ring-1 focus:ring-gray-300" /></div>
          <div className="max-h-[520px] overflow-y-auto">
            {threads.map((thread) => <button key={thread.id} onClick={() => setSelectedId(thread.id)} className={classNames("flex w-full items-start gap-3 border-b border-gray-100 px-4 py-4 text-left hover:bg-gray-50", selectedThread?.id === thread.id && "bg-blue-50/60")}>
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-100 text-sm font-semibold">{thread.title.slice(0, 1)}</span>
              <span className="min-w-0 flex-1"><span className="flex items-center justify-between gap-2"><strong className="truncate text-xs">{thread.title}</strong><span className="text-[9px] text-gray-400">{thread.updatedAt}</span></span><span className="mt-1 block truncate text-[10px] text-gray-500">{thread.context}</span><span className="mt-1 block truncate text-[10px] text-gray-400">{thread.messages[thread.messages.length - 1]?.text}</span></span>
              {thread.unread > 0 && <span className="mt-1 h-2 w-2 rounded-full bg-blue-600" />}
            </button>)}
            {threads.length === 0 && <p className="p-6 text-center text-xs text-gray-400">No matching conversations.</p>}
          </div>
        </div>
        {selectedThread ? (
          <div className="flex min-h-[620px] flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 px-5 py-4">
              <div className="flex items-center gap-3"><span className="flex h-9 w-9 items-center justify-center rounded-full bg-gray-100 font-semibold">{selectedThread.title.slice(0, 1)}</span><div><h2 className="text-sm font-semibold">{selectedThread.title}</h2><p className="text-[10px] text-gray-500">{selectedThread.context}</p></div></div>
              <div className="flex gap-1"><button onClick={() => setReportId(selectedThread.id)} className="rounded-lg px-3 py-2 text-[10px] font-semibold text-gray-500 hover:bg-gray-100">Report</button><button onClick={() => { setBlockedIds((ids) => ids.includes(selectedThread.id) ? ids.filter((id) => id !== selectedThread.id) : [...ids, selectedThread.id]); onToast(blockedIds.includes(selectedThread.id) ? "Conversation unblocked in this demo." : "Conversation blocked in this demo."); }} className="rounded-lg px-3 py-2 text-[10px] font-semibold text-gray-500 hover:bg-gray-100">{blockedIds.includes(selectedThread.id) ? "Unblock" : "Block"}</button></div>
            </div>
            <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-[#fafbfc] p-5">
              {selectedThread.category === "Ride" && <div className="mx-auto max-w-lg rounded-xl border border-amber-100 bg-amber-50 px-4 py-3 text-[10px] leading-5 text-amber-900">Safety reminder: verify pickup and price directly. Never share passwords or verification codes. No risk status is inferred by this demo chat.</div>}
              {selectedThread.messages.map((item) => <div key={item.id} className={classNames("max-w-[82%] rounded-2xl px-4 py-3 text-xs leading-5", item.sender === "you" ? "ml-auto bg-[#111318] text-white" : "mr-auto border border-gray-200 bg-white text-gray-700")}>
                <p>{item.text}</p><p className={classNames("mt-1 text-[9px]", item.sender === "you" ? "text-white/50" : "text-gray-400")}>{item.time} · demo message</p>
              </div>)}
              {blockedIds.includes(selectedThread.id) && <div className="mx-auto rounded-full bg-gray-200 px-4 py-2 text-[10px] text-gray-600">This conversation is blocked in the demo.</div>}
            </div>
            <form onSubmit={sendMessage} className="flex gap-2 border-t border-gray-100 p-4">
              <input value={message} onChange={(event) => setMessage(event.target.value)} disabled={blockedIds.includes(selectedThread.id)} maxLength={1000} placeholder="Write a message…" className="min-w-0 flex-1 rounded-xl border border-gray-200 px-4 py-3 text-xs outline-none focus:border-gray-400 disabled:bg-gray-100" />
              <Button type="submit" disabled={!message.trim() || blockedIds.includes(selectedThread.id)}>Send</Button>
            </form>
            {reportId === selectedThread.id && <div className="border-t border-amber-100 bg-amber-50 px-5 py-3 text-xs text-amber-900"><span className="font-semibold">Report conversation?</span> This creates a demo review record, not an automatic penalty. <button onClick={() => { setReportId(null); onToast("Demo report recorded for human review."); }} className="ml-2 font-semibold underline">Submit</button><button onClick={() => setReportId(null)} className="ml-2">Cancel</button></div>}
          </div>
        ) : <div className="flex items-center justify-center p-8 text-sm text-gray-500">Select a conversation to view messages.</div>}
      </Panel>
      <p className="mt-4 text-[10px] leading-5 text-gray-400">Messages are local demo data. The prototype does not send communications to other users.</p>
    </div>
  );
}

function ProfilePage({
  platform,
  role,
  student,
  updatePlatform,
  onNavigate,
  onSignOut,
  onToast,
}: {
  platform: PlatformState;
  role: PlatformRole;
  student: StudentProfile | null;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  onNavigate: (section: string) => void;
  onSignOut: () => void;
  onToast: (message: string) => void;
}) {
  const [privacy, setPrivacy] = useState({ discoverable: true, messages: true, publicTravel: false });
  const [merchantDraft, setMerchantDraft] = useState(platform.merchantProfile);
  const orders = platform.orders.filter((order) => role !== "traveler" || order.type === "travel");
  const roleTitle = role === "traveler" ? "My journey" : role === "merchant" ? "Store settings" : "My profile";

  function saveMerchantProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updatePlatform((current) => ({ ...current, merchantProfile: merchantDraft }));
    onToast("Store profile saved in this browser only. Merchant verification and publishing are not connected.");
  }

  return (
    <div>
      <PageTitle eyebrow={role === "merchant" ? "MERCHANT · DEMO WORKSPACE" : "ACCOUNT · PRIVATE TO YOU"} title={roleTitle} description={role === "merchant" ? "Edit sample store details and pickup information. Saved values stay in this browser and do not verify or publish a real merchant account." : "Manage your identity, activity, privacy and open requests. Profile and order records shown here are not shared beyond this demo browser."} action={student ? <Button variant="secondary" onClick={onSignOut}>Sign out</Button> : undefined} />
      {role === "merchant" ? (
        <Panel className="max-w-3xl p-5 sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div><h2 className="font-semibold">Store profile</h2><p className="mt-1 text-xs leading-5 text-gray-500">Share clear, merchant-provided pickup and contact information with campus customers.</p></div>
            <Badge tone="amber">Not verified</Badge>
          </div>
          <form onSubmit={saveMerchantProfile} className="space-y-4">
            <label className="block text-xs font-semibold text-gray-600">Store name
              <input required maxLength={100} value={merchantDraft.storeName} onChange={(event) => setMerchantDraft((current) => ({ ...current, storeName: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" />
            </label>
            <label className="block text-xs font-semibold text-gray-600">Campus pickup location
              <input required maxLength={160} value={merchantDraft.pickupLocation} onChange={(event) => setMerchantDraft((current) => ({ ...current, pickupLocation: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-semibold text-gray-600">Operating hours
                <input maxLength={120} value={merchantDraft.operatingHours} onChange={(event) => setMerchantDraft((current) => ({ ...current, operatingHours: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" />
              </label>
              <label className="block text-xs font-semibold text-gray-600">Public contact
                <input maxLength={120} value={merchantDraft.contact} onChange={(event) => setMerchantDraft((current) => ({ ...current, contact: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" />
              </label>
            </div>
            <label className="block text-xs font-semibold text-gray-600">Store description and service notes
              <textarea rows={4} maxLength={500} value={merchantDraft.description} onChange={(event) => setMerchantDraft((current) => ({ ...current, description: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal leading-6" />
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">
              <p className="max-w-lg text-[10px] leading-5 text-gray-400">Do not claim ingredient, halal, or safety certifications unless independently verified. Live onboarding and store publishing are not enabled.</p>
              <Button type="submit">Save store profile</Button>
            </div>
          </form>
        </Panel>
      ) : (
      <div className="grid gap-5 xl:grid-cols-[320px_1fr]">
        <div className="space-y-5">
          <Panel className="p-6">
            <div className="flex items-center gap-4"><span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111318] text-xl font-semibold text-white">{student?.name.slice(0, 1) ?? "D"}</span><div><h2 className="font-semibold">{student?.name ?? (role === "student" ? "Demo Student" : `${ROLE_LABELS[role]} Demo`)}</h2><p className="mt-1 text-xs text-gray-500">{student?.university ?? "Asia Pacific University · demo"}</p></div></div>
            <div className="mt-5 border-t border-gray-100 pt-4">
              {student ? <div className="flex items-center justify-between"><span className="text-xs text-gray-500">University email</span><Badge tone="green">Verified</Badge></div> : <div className="flex items-center justify-between"><span className="text-xs text-gray-500">Identity status</span><Badge tone="amber">Demo · unverified</Badge></div>}
              <p className="mt-2 break-all text-xs text-gray-600">{student?.email ?? "demo.student@mail.apu.edu.my"}</p>
            </div>
            {!student && <button onClick={() => onToast("Use Sign in to send a real email OTP. Demo identities are not verified accounts.")} className="mt-4 text-xs font-semibold text-blue-700 hover:underline">Why am I not verified? →</button>}
          </Panel>
          <Panel className="p-5">
            <h3 className="font-semibold">Privacy controls</h3>
            <div className="mt-3 space-y-1">
              <PrivacyToggle label="Discoverable to campus peers" checked={privacy.discoverable} onChange={() => setPrivacy((value) => ({ ...value, discoverable: !value.discoverable }))} />
              <PrivacyToggle label="Allow new messages" checked={privacy.messages} onChange={() => setPrivacy((value) => ({ ...value, messages: !value.messages }))} />
              <PrivacyToggle label="Share stories with travelers" checked={privacy.publicTravel} onChange={() => setPrivacy((value) => ({ ...value, publicTravel: !value.publicTravel }))} />
            </div>
            <p className="mt-3 text-[10px] leading-5 text-gray-400">These switches are saved for this screen only; shared server-side access control is not configured.</p>
          </Panel>
        </div>
        <div className="space-y-5">
          <Panel className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">ORDER CENTRE · P03</p><h2 className="mt-1 text-lg font-semibold">My orders & requests</h2></div><Badge>{orders.length} records</Badge></div>
            <div className="divide-y divide-gray-100">
              {orders.map((order) => <OrderRow key={order.id} order={order} />)}
              {orders.length === 0 && <p className="py-7 text-sm text-gray-500">No demo orders in this account yet.</p>}
            </div>
          </Panel>
          <Panel className="p-5 sm:p-6">
            <div className="mb-4 flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">MY ACTIVITY</p><h2 className="mt-1 text-lg font-semibold">Published & saved</h2></div><button onClick={() => onNavigate(role === "traveler" ? "travel-feed" : "feed")} className="text-xs font-semibold text-blue-700">View feed</button></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">My posts</p><p className="mt-2 text-2xl font-semibold">{platform.posts.filter((post) => post.author === "You · demo").length}</p><p className="mt-1 text-[10px] text-gray-400">Local demo items</p></div>
              <div className="rounded-xl bg-gray-50 p-4"><p className="text-xs text-gray-500">Saved posts</p><p className="mt-2 text-2xl font-semibold">{platform.savedPostIds.length}</p><p className="mt-1 text-[10px] text-gray-400">Private to this browser</p></div>
            </div>
          </Panel>
          <Panel className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-semibold">Account & safety</h3><p className="mt-1 text-xs text-gray-500">Verification, blocked conversations and reports.</p></div><Button variant="secondary" onClick={() => onToast("This demo keeps settings locally. Server-enforced privacy controls are not connected.")}>Review settings</Button></div>
          </Panel>
        </div>
      </div>
      )}
    </div>
  );
}

function PrivacyToggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <button onClick={onChange} className="flex w-full items-center justify-between gap-3 rounded-lg px-1 py-2 text-left text-xs hover:bg-gray-50">
      <span>{label}</span><span className={classNames("relative h-5 w-9 rounded-full transition", checked ? "bg-emerald-500" : "bg-gray-300")}><span className={classNames("absolute top-0.5 h-4 w-4 rounded-full bg-white transition", checked ? "left-[18px]" : "left-0.5")} /></span>
    </button>
  );
}

function MerchantPage({
  platform,
  updatePlatform,
  section,
  onToast,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  section: string;
  onToast: (message: string) => void;
}) {
  const [showDealForm, setShowDealForm] = useState(false);
  const [dealTitle, setDealTitle] = useState("");
  const [dealDescription, setDealDescription] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [selectedOrders, setSelectedOrders] = useState<string[]>([]);

  function createDeal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const deal: MerchantDeal = {
      id: `deal-${Date.now()}`,
      title: dealTitle.trim(),
      description: dealDescription.trim(),
      price: dealPrice.trim() || "Price to confirm",
      joined: 0,
      minimum: 10,
      status: "Draft",
      demo: true,
    };
    updatePlatform((current) => ({ ...current, deals: [deal, ...current.deals] }));
    setShowDealForm(false);
    setDealTitle("");
    setDealDescription("");
    setDealPrice("");
    onToast("Deal saved as a demo draft. Review all product and ingredient facts before publishing.");
  }

  function changeDealStatus(dealId: string, status: MerchantDeal["status"]) {
    updatePlatform((current) => ({ ...current, deals: current.deals.map((deal) => deal.id === dealId ? { ...deal, status } : deal) }));
    onToast(`Demo deal status changed to “${status}”.`);
  }

  function confirmOrder(orderId: string) {
    updatePlatform((current) => ({ ...current, orders: current.orders.map((order) => order.id === orderId ? { ...order, status: "Confirmed" } : order) }));
    setSelectedOrders((current) => current.includes(orderId) ? current : [...current, orderId]);
    onToast("Demo order confirmed. No external fulfilment or payment was initiated.");
  }

  const merchantOrders = platform.orders.filter((order) => order.type === "meal");
  const pageTitle = section === "deals" ? "Deals & batches" : section === "merchant-orders" ? "Merchant orders" : "Merchant workspace";
  return (
    <div>
      <PageTitle eyebrow="MERCHANT · DEMO WORKSPACE" title={pageTitle} description="Manage sample campus meal batches and student requests. Merchant approval, shared backend and real payment are not connected." action={<Button onClick={() => setShowDealForm(true)}>＋ Create deal</Button>} />
      {section === "merchant" && <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <MetricCard label="Open meal batches" value={String(platform.deals.filter((deal) => deal.status === "Recruiting").length)} detail="sample records" />
        <MetricCard label="Student requests" value={String(merchantOrders.length)} detail="stored in this browser" />
        <MetricCard label="Store verification" value="Demo" detail="not approved for live sales" />
      </div>}
      {section !== "merchant-orders" ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {platform.deals.map((deal) => (
            <Panel key={deal.id} className="p-5">
              <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">{deal.title}</h2><p className="mt-2 text-sm leading-6 text-gray-500">{deal.description}</p></div><Badge tone={formatStatusTone(deal.status)}>{deal.status}</Badge></div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4"><div><strong className="text-sm">{deal.price}</strong><span className="ml-2 text-[10px] text-gray-400">{deal.joined}/{deal.minimum} portions</span></div><div className="flex gap-2">
                {deal.status === "Draft" ? <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => changeDealStatus(deal.id, "Recruiting")}>Publish sample</Button> : deal.status === "Recruiting" ? <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => changeDealStatus(deal.id, "Ready for merchant confirmation")}>Close batch</Button> : <Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => changeDealStatus(deal.id, "Completed")}>Mark fulfilled</Button>}
              </div></div>
              {deal.status === "Ready for merchant confirmation" && <p className="mt-3 rounded-lg bg-amber-50 p-3 text-[11px] leading-5 text-amber-900">The minimum is reached, but the merchant has not yet confirmed availability or pickup details.</p>}
            </Panel>
          ))}
          <Panel className="flex min-h-[220px] flex-col justify-center border-dashed p-6 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-gray-100 text-xl">＋</span><h2 className="mt-4 font-semibold">Create a new batch</h2><p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-gray-500">Save a draft, check every detail, then publish. AI text drafting is not connected in this build.</p><Button variant="secondary" className="mx-auto mt-4" onClick={() => setShowDealForm(true)}>Create a draft</Button>
          </Panel>
        </div>
      ) : (
        <Panel className="overflow-hidden">
          <div className="border-b border-gray-100 px-5 py-4"><h2 className="font-semibold">Student meal requests</h2><p className="mt-1 text-xs text-gray-500">A demo merchant view of meal group requests; no live student/merchant shared database.</p></div>
          <div className="divide-y divide-gray-100">
            {merchantOrders.map((order) => <div key={order.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4"><div><h3 className="text-sm font-semibold">{order.title}</h3><p className="mt-1 text-xs text-gray-500">{order.subtitle}</p></div><div className="flex items-center gap-3"><Badge tone={formatStatusTone(order.status)}>{order.status}</Badge>{order.status !== "Confirmed" && <Button className="min-h-9 px-3 text-xs" onClick={() => confirmOrder(order.id)}>Confirm sample</Button>}{selectedOrders.includes(order.id) && <span className="text-[10px] text-gray-400">Updated here</span>}</div></div>)}
            {merchantOrders.length === 0 && <p className="p-8 text-center text-sm text-gray-500">No meal requests yet.</p>}
          </div>
        </Panel>
      )}
      <div className="mt-5 rounded-2xl border border-amber-100 bg-amber-50 p-4 text-xs leading-5 text-amber-900">Merchant account onboarding, platform approval, shared backend access, inventory concurrency and payments are not connected. Do not treat demo status changes as real fulfilment.</div>

      {showDealForm && <Dialog title="Create a meal deal" subtitle="Save a draft with merchant-provided facts. Don't claim a halal certification or ingredient detail that has not been verified." onClose={() => setShowDealForm(false)}>
        <form onSubmit={createDeal} className="space-y-4">
          <label className="block text-xs font-semibold text-gray-600">Deal title<input required maxLength={90} value={dealTitle} onChange={(event) => setDealTitle(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" /></label>
          <label className="block text-xs font-semibold text-gray-600">Description and pickup facts<textarea required maxLength={500} rows={4} value={dealDescription} onChange={(event) => setDealDescription(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" /></label>
          <label className="block text-xs font-semibold text-gray-600">Price stated by merchant<input value={dealPrice} onChange={(event) => setDealPrice(event.target.value)} placeholder="e.g. RM 12.00" className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" /></label>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setShowDealForm(false)}>Cancel</Button><Button type="submit">Save draft</Button></div>
        </form>
      </Dialog>}
    </div>
  );
}

function MetricCard({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <Panel className="p-5"><p className="text-[10px] font-bold tracking-[0.14em] text-gray-400">{label}</p><p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p><p className="mt-1 text-xs text-gray-500">{detail}</p></Panel>;
}

function TravelPage({
  platform,
  updatePlatform,
  section,
  onNavigate,
  onToast,
}: {
  platform: PlatformState;
  updatePlatform: (updater: (current: PlatformState) => PlatformState) => void;
  section: string;
  onNavigate: (section: string) => void;
  onToast: (message: string) => void;
}) {
  const [showTransfer, setShowTransfer] = useState(false);
  const [travelInput, setTravelInput] = useState("I have one free afternoon in Kuala Lumpur. I like architecture and local food, and prefer step-free places.");
  const [itineraryResult, setItineraryResult] = useState<AnalyzeResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const isDiscover = section === "discover";

  async function draftItinerary() {
    if (travelInput.trim().length < 3) {
      setError("Enter a few details about your trip first.");
      return;
    }
    setLoading(true);
    setError("");
    setItineraryResult(null);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ input: travelInput, scenario: "Malaysia visitor itinerary draft" }),
      });
      const result = (await response.json()) as AnalyzeResponse;
      if (!response.ok || !result.ok) throw new Error(result.error ?? "Could not draft itinerary.");
      setItineraryResult(result);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The itinerary request failed.");
    } finally {
      setLoading(false);
    }
  }

  function joinTravelListing(listingId: string) {
    const listing = platform.travelListings.find((item) => item.id === listingId);
    if (!listing) return;
    if (platform.orders.some((order) => order.title === listing.title && order.status !== "Cancelled")) {
      onToast("You already have a demo request for this listing.");
      return;
    }
    updatePlatform((current) => ({
      ...current,
      orders: [{
        id: `order-${Date.now()}`,
        type: "travel",
        title: listing.title,
        subtitle: `${listing.route} · ${listing.when} · request pending`,
        status: "Pending confirmation",
        updatedAt: "Just now",
        demo: true,
      }, ...current.orders],
      chats: [{
        id: `chat-${Date.now()}`,
        title: listing.title,
        context: `Travel · ${listing.route}`,
        category: "Travel",
        roles: ["traveler"],
        unread: 0,
        updatedAt: "Just now",
        messages: [{ id: `message-${Date.now()}`, sender: "you", text: "I’m interested in coordinating this plan. Please confirm timing and costs.", time: "Now" }],
        demo: true,
      }, ...current.chats],
    }));
    onToast("Travel interest added as a demo request. Confirm plans and costs directly; no booking is made.");
  }

  return (
    <div>
      <PageTitle eyebrow="TRAVELER · PUBLIC SERVICES" title={isDiscover ? "Discover Malaysia" : "Travel together"} description="Public travel discovery and companion requests. The traveler role is separate from student identity; trips and prices are sample data." action={<Button variant="secondary" onClick={() => onNavigate("travel-feed")}>Travel stories</Button>} />
      {isDiscover && <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[["Kuala Lumpur", "City guides · public info"], ["Bukit Jalil", "Campus-area orientation"], ["First time here?", "Travel basics · sample guide"]].map(([title, detail], index) => <Panel key={title} className="overflow-hidden"><div className={classNames("h-28", ["st-mesh-cobalt", "st-mesh-cyan", "st-mesh-mint"][index])} /><div className="p-4"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-xs text-gray-500">{detail}</p><Badge className="mt-3">Public demo content</Badge></div></Panel>)}
      </div>}

      <div className="grid items-start gap-5 xl:grid-cols-[1.05fr_.95fr]">
        <Panel className="p-5 sm:p-6">
          <div className="flex items-start justify-between"><div><p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">TRIP COMPANIONS</p><h2 className="mt-1 text-lg font-semibold">Meet up, not book through us</h2><p className="mt-2 text-xs leading-5 text-gray-500">Choose a shared public plan and agree on details directly. This is not a ticket or transport marketplace.</p></div><span className="text-xl">⌖</span></div>
          <div className="mt-5 space-y-3">
            {platform.travelListings.map((listing) => <div key={listing.id} className="rounded-xl border border-gray-200 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><Badge tone="blue">{listing.category}</Badge><h3 className="mt-2 text-sm font-semibold">{listing.title}</h3></div><Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => joinTravelListing(listing.id)}>Express interest</Button></div>
              <p className="mt-2 text-xs text-gray-500">{listing.route} · {listing.when} · {listing.people} interested</p>
            </div>)}
          </div>
          <Button variant="secondary" className="mt-4" onClick={() => setShowTransfer(true)}>＋ Create an airport / activity request</Button>
        </Panel>

        <Panel className="p-5 sm:p-6">
          <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.18em] text-gray-400">AI ITINERARY WORKSPACE · P2</p><h2 className="mt-1 text-lg font-semibold">Plan a day in Malaysia</h2></div><Badge tone="purple">Editable draft</Badge></div>
          <label className="mt-4 block text-xs font-semibold text-gray-600">Dates, interests, access needs and budget
            <textarea rows={4} value={travelInput} onChange={(event) => setTravelInput(event.target.value)} className="mt-2 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal leading-6" />
          </label>
          {error && <p role="alert" className="mt-3 text-xs text-red-700">{error}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-[10px] text-gray-400">AI suggestions can be inaccurate; verify opening hours, transport and prices.</p><Button onClick={() => void draftItinerary()} disabled={loading}>{loading ? "Drafting…" : "Draft itinerary"}</Button></div>
          {itineraryResult?.data && <div className="mt-5 rounded-xl border border-gray-200 bg-gray-50 p-4"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{itineraryResult.data.title}</h3><Badge tone={itineraryResult.source === "live" ? "green" : "amber"}>{itineraryResult.source === "live" ? "Live response" : "Demo snapshot"}</Badge></div><p className="mt-2 text-xs leading-5 text-gray-600">{itineraryResult.data.summary}</p><div className="mt-3 space-y-2">{itineraryResult.data.nextActions.map((action, index) => <p key={`${index}-${action}`} className="text-xs text-gray-700">Day idea {index + 1}: {action}</p>)}</div><button onClick={() => onToast("Draft saved in this view. The trip is not booked and is not saved to a shared server.")} className="mt-3 text-xs font-semibold text-blue-700 hover:underline">Keep this draft locally →</button>{itineraryResult.fallbackReason && <p className="mt-2 text-[10px] text-amber-800">{itineraryResult.fallbackReason}</p>}</div>}
        </Panel>
      </div>
      <Panel className="mt-5 p-5">
        <div className="flex items-center justify-between"><div><p className="text-[10px] font-bold tracking-[0.16em] text-gray-400">MY TRAVEL REQUESTS</p><h2 className="mt-1 font-semibold">Journey activity</h2></div><Badge>{platform.orders.filter((order) => order.type === "travel").length}</Badge></div>
        <div className="mt-3 divide-y divide-gray-100">{platform.orders.filter((order) => order.type === "travel").map((order) => <OrderRow key={order.id} order={order} />)}{platform.orders.filter((order) => order.type === "travel").length === 0 && <p className="py-4 text-xs text-gray-500">No travel plans yet.</p>}</div>
      </Panel>
      <p className="mt-4 text-[10px] leading-5 text-gray-400">Flights, live traffic, weather, event inventory, tickets, payment and transport operators are not connected.</p>

      {showTransfer && <Dialog title="Create a travel request" subtitle="This is a companion request, not a confirmed transport booking." onClose={() => setShowTransfer(false)}>
        <form onSubmit={(event) => { event.preventDefault(); const title = (event.currentTarget.elements.namedItem("title") as HTMLInputElement).value; const route = (event.currentTarget.elements.namedItem("route") as HTMLInputElement).value; const listing = { id: `trip-${Date.now()}`, title, route, when: "Time to confirm", people: 1, category: "Airport transfer" as const, demo: true as const }; updatePlatform((current) => ({ ...current, travelListings: [listing, ...current.travelListings] })); setShowTransfer(false); onToast("Demo travel request posted. No transport provider was contacted."); }} className="space-y-4">
          <label className="block text-xs font-semibold text-gray-600">Request title<input name="title" required placeholder="Airport ride companion" className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" /></label>
          <label className="block text-xs font-semibold text-gray-600">Route or public meeting area<input name="route" required placeholder="Bukit Jalil → KLIA" className="mt-2 w-full rounded-xl border border-gray-200 px-3.5 py-3 text-sm font-normal" /></label>
          <div className="rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-900">Don&apos;t share an exact home address, passport number or other unnecessary sensitive information.</div>
          <div className="flex justify-end gap-2"><Button variant="secondary" onClick={() => setShowTransfer(false)}>Cancel</Button><Button type="submit">Post demo request</Button></div>
        </form>
      </Dialog>}
    </div>
  );
}

function ReviewerPage({ section, onToast }: { section: string; onToast: (message: string) => void }) {
  const [cases, setCases] = useState([
    { id: "case-501", type: "Reported campus post", level: "L1 · suggested", reason: "Possible repetitive promotion; evidence and context need review.", status: "Needs review" },
    { id: "case-502", type: "Ride-room conversation", level: "L2 · suggested", reason: "Reported payment request; no automatic conclusion.", status: "Needs review" },
    { id: "case-503", type: "Marketplace listing", level: "No decision", reason: "Insufficient evidence. Do not infer risk from report count alone.", status: "Waiting for evidence" },
  ]);
  const title = section === "audit" ? "Audit log" : section === "risk-cases" ? "Risk cases" : "Internal review queue";
  return (
    <div>
      <PageTitle eyebrow="INTERNAL · NOT A PUBLIC ROLE" title={title} description="Review evidence, model output and policy references separately. This local review console cannot enforce real account restrictions." />
      <div className="mb-5 grid gap-4 sm:grid-cols-3"><MetricCard label="Awaiting review" value={String(cases.filter((item) => item.status !== "Reviewed").length)} detail="demo cases" /><MetricCard label="Automatic L3 restrictions" value="0" detail="not enabled" /><MetricCard label="Evidence integrity" value="Manual" detail="no evidence service connected" /></div>
      <Panel className="overflow-hidden">
        <div className="border-b border-gray-100 px-5 py-4"><h2 className="font-semibold">Case queue</h2><p className="mt-1 text-xs text-gray-500">Synthetic examples only. A model suggestion is not a verified fact or final penalty.</p></div>
        <div className="divide-y divide-gray-100">
          {cases.map((item) => <article key={item.id} className="grid gap-4 px-5 py-5 lg:grid-cols-[150px_1fr_180px] lg:items-center">
            <div><p className="text-[10px] font-semibold text-gray-400">{item.id}</p><Badge tone={item.level.startsWith("L2") ? "amber" : "gray"}>{item.level}</Badge></div>
            <div><h3 className="text-sm font-semibold">{item.type}</h3><p className="mt-2 text-xs leading-5 text-gray-500">{item.reason}</p><div className="mt-3 rounded-lg bg-gray-50 p-3 text-[10px] leading-5 text-gray-500">Evidence preview: synthetic demo data only. No original user content or identity is available to verify.</div></div>
            <div className="flex flex-wrap items-center gap-2 lg:justify-end"><Badge tone={item.status === "Needs review" ? "amber" : "gray"}>{item.status}</Badge><Button variant="secondary" className="min-h-9 px-3 text-xs" onClick={() => setCases((current) => current.map((record) => record.id === item.id ? { ...record, status: "Reviewed" } : record))}>Mark reviewed</Button></div>
          </article>)}
        </div>
      </Panel>
      <div className="mt-5 rounded-2xl border border-red-100 bg-red-50 p-4 text-xs leading-5 text-red-900">{DEMO_RISK_NOTE} This UI does not issue L1/L2/L3 restrictions, suppress recommendations or change chat permissions.</div>
      <Button variant="secondary" className="mt-4" onClick={() => onToast("Audit action recorded only in this page state; no server audit log is configured.")}>Record demo reviewer action</Button>
    </div>
  );
}
