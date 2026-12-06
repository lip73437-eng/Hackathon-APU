"use client";

import { useEffect, useRef, useState } from "react";
import type { AnalysisResult } from "@/lib/rules";
import {
  ALLOWED_STUDENT_SUFFIXES,
  loadCurrentStudentProfile,
  sendStudentEmailOtp,
  signOutStudent,
  validateStudentEmail,
  verifyStudentOtpAndSync,
  type StudentProfile,
} from "@/lib/appwrite";
import { DitherCanvas } from "@/components/DitherCanvas";
import { MosaicReveal } from "@/components/MosaicReveal";
import {
  CountUpMetric,
  GhostTitle,
  TiltCard,
} from "@/components/StartaleEffects";

interface ApiResponse {
  ok: boolean;
  mode?: "live" | "demo";
  source?: "live" | "demo_snapshot" | "demo_fallback";
  model?: string;
  data?: AnalysisResult;
  fallbackReason?: string;
  error?: string;
}

interface HistoryEntry {
  id: string;
  scenario: string;
  input: string;
  response: ApiResponse;
  createdAt: string;
}

interface ModalDetail {
  eyebrow: string;
  title: string;
  summary: string;
  bullets: string[];
  presetId?: string;
}

type DropdownKey = "products" | "infrastructure" | null;
type ServicesTab = "everyday" | "business";
type AccessTab = "student" | "judge";
type OutputView = "formatted" | "json";

const PRESETS = [
  {
    id: "sme",
    shortLabel: "MYR SME Rail",
    eyebrow: "COMMERCE & FX",
    title: "Manglish Order & MYR Guardrail",
    spec: "Normalize WhatsApp orders in Manglish, BM, or Mandarin and verify Ringgit totals deterministically.",
    priceLine: "RM Math Guard",
    scenario: "SMEs & Cross-Border Commerce",
    text: "Boss nak 2 nasi lemak biasa + 1 teh ais, bayar TNG RM15.50, pos ke JB sebelum pukul 5 petang.",
  },
  {
    id: "apu",
    shortLabel: "Campus Mobility",
    eyebrow: "SMART MOBILITY",
    title: "APU Step-Free Routing",
    spec: "Accessible navigation from Block C Level 9 Auditorium to the campus shuttle bay.",
    priceLine: "Node Graph",
    scenario: "Smart Mobility & Campus Life",
    text: "I am at APU Block C Level 9 Auditorium 3 and need a step-free route to the shuttle bus bay.",
  },
  {
    id: "edu",
    shortLabel: "Code Evidence",
    eyebrow: "ENGINEERING",
    title: "Source Evidence Audit",
    spec: "Extract verbatim TypeScript references and surface deterministic API validation gaps.",
    priceLine: "Grounded Spans",
    scenario: "Education, Skills & Employment",
    text: "Review my TypeScript API route for deterministic validation and cite verifiable code evidence.",
  },
  {
    id: "custom",
    shortLabel: "Custom Prompt",
    eyebrow: "OPEN SANDBOX",
    title: "Custom Scenario Sandbox",
    spec: "Blank prompt workspace for testing arbitrary queries against Live Gemini.",
    priceLine: "Direct Model",
    scenario: "Custom Prototype Scenario",
    text: "",
  },
];

const UPDATES = [
  {
    id: "upd-1",
    tag: "Product Update",
    date: "Dec 05, 2026",
    title: "Deterministic Ringgit & Manglish Order Normalization",
    summary:
      "Strict Zod schemas cross-check TNG payment totals, quantities, and delivery windows after Gemini extraction.",
    mesh: "st-mesh-mint",
    presetId: "sme",
    bullets: [
      "Parses Bahasa Melayu, English, Mandarin, and mixed Manglish prompts.",
      "Deterministic regex & numeric boundary checks prevent RM hallucination.",
      "Outputs structured JSON ready for merchant POS webhooks.",
    ],
  },
  {
    id: "upd-2",
    tag: "Architecture",
    date: "Dec 05, 2026",
    title: "Zero-Downtime Snapshot Failover Engine",
    summary:
      "Instant fallback from Live Gemini 2.5 Flash to audited JSON edge snapshots whenever upstream quotas throttle.",
    mesh: "st-mesh-cyan",
    presetId: "apu",
    bullets: [
      "GET /api/analyze surfaces live vs demo telemetry in real time.",
      "Sub-second fallback avoids broken demos during pitch sessions.",
      "Preserves identical response contracts across live and demo modes.",
    ],
  },
  {
    id: "upd-3",
    tag: "Identity",
    date: "Dec 05, 2026",
    title: "Appwrite Cloud .edu.my 6-Digit Email OTP Sync",
    summary:
      "Passwordless university domain verification backed by row-isolated Appwrite TablesDB storage.",
    mesh: "st-mesh-silver",
    presetId: "edu",
    bullets: [
      "Enforces institutional domains (.edu.my / .edu) client & server-side.",
      "Upserts verified campus profiles into atox_db.users cleanly.",
      "Includes zero-friction Judge Demo Pass for instant hackathon scoring.",
    ],
  },
  {
    id: "upd-4",
    tag: "Mobility",
    date: "Dec 05, 2026",
    title: "Grounded APU Block-to-Shuttle Accessibility Routing",
    summary:
      "Replaces fabricated directions with deterministic elevator, tactile corridor, and shuttle bay graphs.",
    mesh: "st-mesh-cobalt",
    presetId: "apu",
    bullets: [
      "Maps Block C Level 9 Auditorium down to ground concourse via Lift Core B.",
      "Highlights step-free ramps and covered walkways during tropical rain.",
      "Returns confidence metrics and actionable waypoint checklists.",
    ],
  },
];

const MARQUEE_PARTNERS = [
  "GEMINI 2.5 FLASH",
  "APPWRITE CLOUD",
  "NEXT.JS 16",
  "ZOD GUARDRAILS",
  "VERCEL EDGE",
  "APU CAMPUS",
  "MYR COMMERCE RAIL",
  "TAMAPUSC 2026",
];

const SERVICE_CARDS: Record<
  ServicesTab,
  { tag: string; title: string; body: string; presetId?: string }[]
> = {
  everyday: [
    {
      tag: "COMMERCE",
      title: "ATOX SME Parser",
      body: "Turn messy WhatsApp orders into verified Ringgit ledgers in under two seconds.",
      presetId: "sme",
    },
    {
      tag: "MOBILITY",
      title: "Campus Navigator",
      body: "Step-free campus directions anchored to real elevators, ramps, and shuttle stops.",
      presetId: "apu",
    },
    {
      tag: "IDENTITY",
      title: "ATOX Campus Pass",
      body: "Instant institutional credentialing for Malaysian university students via Appwrite OTP.",
    },
  ],
  business: [
    {
      tag: "CONTRACTS",
      title: "Deterministic Schemas",
      body: "Enforce strict Zod numeric types, allowed currencies, and evidence-span citations on every call.",
      presetId: "edu",
    },
    {
      tag: "RELIABILITY",
      title: "Dual-Mode Failover",
      body: "Combine live Gemini reasoning with audited static snapshots so customer flows never time out.",
      presetId: "sme",
    },
    {
      tag: "PRIVACY",
      title: "Row-Level Isolation",
      body: "Appwrite TablesDB rowSecurity binds every student session strictly to user:<id> ownership.",
    },
  ],
};

const DEMO_STUDENT: StudentProfile = {
  userId: "demo-student-apu",
  email: "demo.student@mail.apu.edu.my",
  name: "Demo Judge",
  university: "Asia Pacific University (APU)",
  studentDomain: "mail.apu.edu.my",
  isDemo: true,
  lastLoginAt: new Date().toISOString(),
};

const DEMO_STORAGE_KEY = "atox_demo_student";
const HISTORY_STORAGE_KEY = "atox_recent_runs_v1";

function StartaleStarMark({ className = "h-6 w-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 2L19.5 10.5L28 7L21.5 16L28 25L19.5 21.5L16 30L12.5 21.5L4 25L10.5 16L4 7L12.5 10.5L16 2Z"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="16" r="2.6" fill="currentColor" />
    </svg>
  );
}

export default function HomePage() {
  const [openDropdown, setOpenDropdown] = useState<DropdownKey>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [servicesTab, setServicesTab] = useState<ServicesTab>("everyday");
  const [accessTab, setAccessTab] = useState<AccessTab>("student");
  const [outputView, setOutputView] = useState<OutputView>("formatted");
  const [copiedJson, setCopiedJson] = useState(false);
  const [modalDetail, setModalDetail] = useState<ModalDetail | null>(null);
  const [statementLight, setStatementLight] = useState(false);

  // Interactive APU Node selection preview
  const [activeRouteNode, setActiveRouteNode] = useState(0);

  // Appwrite Auth State
  const [authChecking, setAuthChecking] = useState(true);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [authStep, setAuthStep] = useState<"email" | "otp">("email");
  const [emailInput, setEmailInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [otpInput, setOtpInput] = useState("");
  const [pendingUserId, setPendingUserId] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Engine Workspace State
  const [input, setInput] = useState(PRESETS[0].text);
  const [scenario, setScenario] = useState(PRESETS[0].scenario);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [runtimeStatus, setRuntimeStatus] = useState<{
    mode: "live" | "demo";
    model: string;
  } | null>(null);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const learnSentinelRef = useRef<HTMLDivElement | null>(null);
  const headerWrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      const savedDemo =
        typeof window !== "undefined"
          ? window.localStorage.getItem(DEMO_STORAGE_KEY)
          : null;
      const savedHistory =
        typeof window !== "undefined"
          ? window.localStorage.getItem(HISTORY_STORAGE_KEY)
          : null;

      if (savedHistory) {
        try {
          setHistory(JSON.parse(savedHistory) as HistoryEntry[]);
        } catch {
          window.localStorage.removeItem(HISTORY_STORAGE_KEY);
        }
      }

      const profile = await loadCurrentStudentProfile();
      if (!active) return;

      if (profile) {
        setStudent(profile);
      } else if (savedDemo) {
        try {
          setStudent(JSON.parse(savedDemo) as StudentProfile);
        } catch {
          window.localStorage.removeItem(DEMO_STORAGE_KEY);
        }
      }
      setAuthChecking(false);
    }

    bootstrap();

    fetch("/api/analyze")
      .then((res) => res.json())
      .then((payload) => {
        if (active && payload?.ok) {
          setRuntimeStatus({ mode: payload.mode, model: payload.model });
        }
      })
      .catch(() => {
        // Non-blocking telemetry probe
      });

    return () => {
      active = false;
    };
  }, []);

  // Scroll-triggered #000 -> #f3f4f6 transition matching Startale OnchainStatement
  useEffect(() => {
    const sentinel = learnSentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        setStatementLight(entry.isIntersecting || entry.boundingClientRect.top < 360);
      },
      { threshold: 0.15, rootMargin: "-120px 0px 0px 0px" }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Close dropdown tray on Escape or outside click
  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (
        openDropdown &&
        headerWrapRef.current &&
        !headerWrapRef.current.contains(e.target as Node)
      ) {
        setOpenDropdown(null);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setOpenDropdown(null);
        setModalDetail(null);
      }
    }
    window.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKey);
    return () => {
      window.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKey);
    };
  }, [openDropdown]);

  function scrollToSection(id: string) {
    setOpenDropdown(null);
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function loadPresetAndScroll(presetId: string) {
    const preset = PRESETS.find((p) => p.id === presetId) ?? PRESETS[0];
    setInput(preset.text);
    setScenario(preset.scenario);
    setError(null);
    setModalDetail(null);
    scrollToSection("studio");
  }

  function scrollCarousel(dir: -1 | 1) {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({
      left: dir * 380,
      behavior: "smooth",
    });
  }

  async function handleCopyJson() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(result, null, 2));
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  }

  async function handleSendOtp(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading) return;
    setAuthError(null);
    setAuthNotice(null);

    const check = validateStudentEmail(emailInput);
    if (!check.valid) {
      setAuthError(
        check.reason ??
          `Please enter an institutional email ending in ${ALLOWED_STUDENT_SUFFIXES.join(" or ")}.`
      );
      return;
    }

    setAuthLoading(true);
    try {
      const token = await sendStudentEmailOtp(check.normalized);
      setPendingUserId(token.userId);
      setEmailInput(token.email);
      setAuthStep("otp");
      setAuthNotice(`6-digit verification code dispatched to ${token.email}`);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Failed to dispatch verification code. Please retry."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleVerifyOtp(e: React.FormEvent) {
    e.preventDefault();
    if (authLoading || !pendingUserId) return;
    setAuthError(null);

    setAuthLoading(true);
    try {
      const profile = await verifyStudentOtpAndSync({
        userId: pendingUserId,
        otp: otpInput,
        email: emailInput,
        name: nameInput,
      });
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
      setStudent(profile);
      setOtpInput("");
      setAuthNotice(null);
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : "Invalid or expired verification code."
      );
    } finally {
      setAuthLoading(false);
    }
  }

  function handleDemoSignIn() {
    const demoProfile: StudentProfile = {
      ...DEMO_STUDENT,
      lastLoginAt: new Date().toISOString(),
    };
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoProfile));
    setAuthError(null);
    setStudent(demoProfile);
  }

  async function handleSignOut() {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
    await signOutStudent();
    setStudent(null);
    setAuthStep("email");
    setOtpInput("");
    setPendingUserId("");
    setAuthNotice(null);
    setAuthError(null);
  }

  async function handleAnalyzeSubmit(e: React.FormEvent) {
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
        setError(payload.error ?? "Analysis request failed. Verify input.");
        return;
      }

      setResult(payload);
      if (payload.mode && payload.model) {
        setRuntimeStatus({ mode: payload.mode, model: payload.model });
      }

      const nextEntry: HistoryEntry = {
        id: `${Date.now()}`,
        scenario: scenario || "General",
        input: input.trim(),
        response: payload,
        createdAt: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      };

      setHistory((prev) => {
        const updated = [nextEntry, ...prev].slice(0, 5);
        window.localStorage.setItem(
          HISTORY_STORAGE_KEY,
          JSON.stringify(updated)
        );
        return updated;
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Network connection error."
      );
    } finally {
      setLoading(false);
    }
  }

  const isLive = runtimeStatus?.mode === "live";

  return (
    <div className="min-h-screen bg-white text-black">
      {/* STARTALE FULL-WIDTH ANNOUNCEMENT BAR */}
      <button
        type="button"
        onClick={() => scrollToSection("studio")}
        className="flex h-[52px] w-full cursor-pointer items-center justify-center gap-3 bg-black px-6 text-white transition hover:bg-[#111827]"
      >
        <span className="truncate text-[13px] font-medium tracking-[0.01em]">
          ATOX × TAMAPUSC Malaysia AI Hackathon 2026 — Live Gemini 2.5 +
          Deterministic Zod Guardrails
        </span>
        <span
          aria-hidden="true"
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/25 bg-white/10 font-mono text-[12px]"
        >
          ↗
        </span>
      </button>

      {/* STARTALE STICKY FROSTED DESKTOP HEADER + FULL-WIDTH MEGA DROPDOWNS */}
      <div ref={headerWrapRef} className="sticky top-0 z-50">
        <header className="st-header-glass border-b border-[#e5e7eb]/80">
          <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between px-6 lg:px-10">
            {/* Left: Brand + Desktop Nav */}
            <div className="flex items-center gap-9">
              <button
                type="button"
                onClick={() => scrollToSection("top")}
                className="flex cursor-pointer items-center gap-2.5 text-black"
              >
                <StartaleStarMark className="h-6 w-6 text-black" />
                <span className="text-[19px] font-bold tracking-[-0.03em]">
                  ATOX
                </span>
              </button>

              <nav
                aria-label="Primary desktop navigation"
                className="hidden items-center gap-7 md:flex"
              >
                <button
                  type="button"
                  data-text="Products"
                  onClick={() =>
                    setOpenDropdown((d) =>
                      d === "products" ? null : "products"
                    )
                  }
                  className={`st-nav-item cursor-pointer text-[14px] transition ${
                    openDropdown === "products"
                      ? "font-semibold text-black"
                      : "font-normal text-[#111827] hover:font-semibold"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>Products</span>
                    <span
                      className={`text-[10px] transition-transform duration-200 ${
                        openDropdown === "products" ? "rotate-180" : ""
                      }`}
                    >
                      ⌄
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  data-text="Infrastructure"
                  onClick={() =>
                    setOpenDropdown((d) =>
                      d === "infrastructure" ? null : "infrastructure"
                    )
                  }
                  className={`st-nav-item cursor-pointer text-[14px] transition ${
                    openDropdown === "infrastructure"
                      ? "font-semibold text-black"
                      : "font-normal text-[#111827] hover:font-semibold"
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <span>Infrastructure</span>
                    <span
                      className={`text-[10px] transition-transform duration-200 ${
                        openDropdown === "infrastructure" ? "rotate-180" : ""
                      }`}
                    >
                      ⌄
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  data-text="Studio"
                  onClick={() => scrollToSection("studio")}
                  className="st-nav-item cursor-pointer text-[14px] text-[#111827] hover:font-semibold"
                >
                  Studio
                </button>

                <button
                  type="button"
                  data-text="Updates"
                  onClick={() => scrollToSection("updates")}
                  className="st-nav-item cursor-pointer text-[14px] text-[#111827] hover:font-semibold"
                >
                  Updates
                </button>

                <button
                  type="button"
                  data-text="Campus Pass"
                  onClick={() => scrollToSection("pass")}
                  className="st-nav-item cursor-pointer text-[14px] text-[#111827] hover:font-semibold"
                >
                  Campus Pass
                </button>
              </nav>
            </div>

            {/* Right: Runtime Badge + English Locale + Quick Launch */}
            <div className="flex shrink-0 items-center gap-2.5">
              <button
                type="button"
                onClick={() => scrollToSection("studio")}
                className="hidden shrink-0 cursor-pointer items-center gap-2 whitespace-nowrap rounded-full border border-[#e5e7eb] bg-white px-3.5 py-1.5 font-mono text-[11px] font-medium text-[#111827] transition hover:border-black sm:inline-flex"
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    isLive ? "bg-[#10b981]" : "bg-[#0066ff]"
                  }`}
                />
                {isLive ? "LIVE GEMINI" : "DEMO SNAPSHOT"}
              </button>

              <button
                type="button"
                onClick={() => scrollToSection("pass")}
                className="st-cta-pill st-cta-pill-dark hidden h-[36px] shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-full bg-black px-4 text-[12px] font-semibold tracking-[0.02em] text-white md:inline-flex"
              >
                {student
                  ? student.isDemo
                    ? "Demo Pass"
                    : "Verified"
                  : "Student Sign In"}
              </button>

              <span className="hidden shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[#e5e7eb] bg-white/80 px-3 py-1.5 text-[12px] font-medium text-[#4b5563] xl:inline-flex">
                <span aria-hidden="true">◎</span> English
              </span>

              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle menu"
                className="flex h-10 w-10 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-[8px] border border-[#e5e7eb] bg-white md:hidden"
              >
                <span className="h-[1.5px] w-4 bg-black" />
                <span className="h-[1.5px] w-4 bg-black" />
              </button>
            </div>
          </div>
        </header>

        {/* FULL-WIDTH STARTALE DROPDOWN TRAY: PRODUCTS */}
        {openDropdown === "products" && (
          <div className="st-dropdown-tray border-b border-[#e5e7eb]">
            <div className="mx-auto grid max-w-[1280px] grid-cols-3 divide-x divide-[#e5e7eb] px-10 py-8">
              <div className="pr-8">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  ECOSYSTEM
                </p>
                <div className="mt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("sme")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    MYR SME Settlement
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("apu")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Campus Mobility Kit
                  </button>
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("edu")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Evidence Audit Layer
                  </button>
                </div>
              </div>

              <div className="px-8">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  APPLICATION
                </p>
                <div className="mt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection("studio")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    ATOX Inference Studio
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection("pass")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Student Campus Pass
                  </button>
                </div>
              </div>

              <div className="pl-8">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  GUARDRAILS
                </p>
                <div className="mt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection("statement")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Deterministic Zod Rules
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection("updates")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Snapshot Failover Spec
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* FULL-WIDTH STARTALE DROPDOWN TRAY: INFRASTRUCTURE */}
        {openDropdown === "infrastructure" && (
          <div className="st-dropdown-tray border-b border-[#e5e7eb]">
            <div className="mx-auto grid max-w-[1280px] grid-cols-12 divide-x divide-[#e5e7eb] px-10 py-8">
              <div className="col-span-4 pr-8">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  RESOURCES
                </p>
                <div className="mt-4 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenDropdown(null);
                      setModalDetail({
                        eyebrow: "ARCHITECTURE BRIEF",
                        title: "Deterministic Post-Inference Guardrails",
                        summary:
                          "Every LLM response passes strict Zod contracts and localized business logic rules before reaching the UI.",
                        bullets: [
                          "Validates Ringgit totals, quantities, and non-negative numeric invariants.",
                          "Extracts verbatim evidence spans directly tied to user input tokens.",
                          "Automatically fails over to pre-verified edge JSON under quota stress.",
                        ],
                        presetId: "sme",
                      });
                    }}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Learn: Deterministic Guardrails
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection("numbers")}
                    className="block cursor-pointer text-left text-[15px] font-semibold text-black hover:underline"
                  >
                    Runtime Telemetry Metrics
                  </button>
                </div>
              </div>

              <div className="col-span-8 pl-8">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  PLATFORM STACK
                </p>
                <div className="mt-4 grid grid-cols-3 gap-4">
                  <button
                    type="button"
                    onClick={() => scrollToSection("suite")}
                    className="cursor-pointer rounded-[8px] border border-[#e5e7eb] p-4 text-left hover:border-black"
                  >
                    <p className="text-[14px] font-semibold text-black">
                      Product Bento Suite
                    </p>
                    <p className="mt-1 text-[12px] text-[#6b7280]">
                      Explore core engines & rails
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection("services")}
                    className="cursor-pointer rounded-[8px] border border-[#e5e7eb] p-4 text-left hover:border-black"
                  >
                    <p className="text-[14px] font-semibold text-black">
                      Everyday &amp; Business
                    </p>
                    <p className="mt-1 text-[12px] text-[#6b7280]">
                      Segmented capability views
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection("about")}
                    className="cursor-pointer rounded-[8px] border border-[#e5e7eb] p-4 text-left hover:border-black"
                  >
                    <p className="text-[14px] font-semibold text-black">
                      About ATOX
                    </p>
                    <p className="mt-1 text-[12px] text-[#6b7280]">
                      Hackathon mission &amp; stack
                    </p>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* MOBILE DRAWER FALLBACK */}
        {mobileMenuOpen && (
          <div className="st-dropdown-tray border-b border-[#e5e7eb] px-6 py-4 md:hidden">
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Suite", id: "suite" },
                { label: "Studio", id: "studio" },
                { label: "Updates", id: "updates" },
                { label: "Campus Pass", id: "pass" },
              ].map((nav) => (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => scrollToSection(nav.id)}
                  className="rounded-[8px] border border-[#e5e7eb] bg-white px-3 py-2.5 text-left text-[13px] font-semibold text-black"
                >
                  {nav.label} →
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* HERO + BENTO CARDGRID ON INTERACTIVE CANVAS DITHER WORLD MAP */}
      <div className="relative overflow-hidden bg-white">
        {/* Interactive Canvas Halftone Dotted World Map (Tracks Cursor & Click Ripples) */}
        <div className="pointer-events-none absolute inset-0 z-0">
          <DitherCanvas dark={false} />
        </div>

        {/* TOP HERO */}
        <section
          id="top"
          className="relative z-10 mx-auto flex max-w-[1280px] flex-col items-center justify-end px-6 pt-20 pb-12 text-center lg:px-10 lg:pt-28 lg:pb-14"
        >
          <span className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white/90 px-4 py-1.5 font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#6b7280] backdrop-blur-sm">
            <span
              className={`h-2 w-2 rounded-full ${
                isLive ? "bg-[#10b981]" : "bg-[#0066ff]"
              }`}
            />
            MALAYSIA AI INFRASTRUCTURE · {isLive ? "LIVE GEMINI 2.5" : "EDGE SNAPSHOT"}
          </span>

          <h1 className="mt-6 max-w-[820px] text-[42px] font-bold leading-[1.11] tracking-[-0.025em] text-black sm:text-[52px] lg:text-[62px]">
            Grounded Intelligence
          </h1>

          <p className="mt-5 max-w-[600px] text-[16px] leading-[1.65] text-[#6b7280] lg:text-[18px]">
            Verifiable AI infrastructure for Malaysian commerce, accessible campus
            routing, and passwordless Appwrite university authentication.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => scrollToSection("studio")}
              className="st-cta-pill st-cta-pill-dark inline-flex h-[44px] min-w-[164px] cursor-pointer items-center justify-center rounded-full bg-black px-7 text-[14px] font-semibold tracking-[0.02em] text-white"
            >
              Launch Studio
            </button>
            <button
              type="button"
              onClick={() => scrollToSection("pass")}
              className="st-cta-pill st-cta-pill-light inline-flex h-[44px] min-w-[164px] cursor-pointer items-center justify-center rounded-full border border-[#e5e7eb] bg-white px-7 text-[14px] font-semibold tracking-[0.02em] text-black hover:border-black"
            >
              {authChecking
                ? "Checking..."
                : student
                  ? "View Campus Pass"
                  : "Verify Student ID"}
            </button>
          </div>

          <p className="mt-4 font-mono text-[11px] text-[#9ca3af]">
            Interactive map canvas — move cursor or click anywhere to pulse nodes
          </p>

          {/* STARTALE PARTNER MARQUEE WITH EDGE ALPHA FADE */}
          <div className="st-marquee-mask mt-14 w-full overflow-hidden py-3">
            <div className="st-marquee-track items-center gap-14 px-6">
              {[...MARQUEE_PARTNERS, ...MARQUEE_PARTNERS].map((item, idx) => (
                <button
                  key={`partner-${idx}`}
                  type="button"
                  onClick={() => scrollToSection("studio")}
                  className="shrink-0 cursor-pointer font-mono text-[12px] font-medium tracking-[0.16em] text-[#6b7280] transition hover:text-black"
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* STARTALE 12-COLUMN DESKTOP BENTO CARD GRID */}
        <section
          id="suite"
          className="relative z-10 mx-auto max-w-[1280px] space-y-6 px-6 pb-24 lg:px-10"
        >
          {/* BENTO ROW 1: 6 + 6 Split */}
          <div className="st-hero-rise-1 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Span 6: ATOX Core Card (Startale Card style + Interactive Tilt & Mosaic) */}
            <TiltCard className="st-bento-card st-bento-card-shadow relative border border-[#e5e7eb] bg-white p-8 lg:col-span-6 lg:min-h-[460px]">
              <div className="pointer-events-none absolute -top-6 -right-6 z-0">
                <MosaicReveal cols={6} variant="silver" />
              </div>

              <div className="relative z-10 flex h-full flex-col justify-between gap-6">
                <div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#6b7280]">
                    FLAGSHIP PIPELINE
                  </span>
                  <h2 className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-black">
                    ATOX Core Card
                  </h2>
                  <p className="mt-2 max-w-[420px] text-[15px] leading-[1.6] text-[#6b7280]">
                    Structured Gemini inference guarded by deterministic TypeScript
                    rules and strict JSON schema verification.
                  </p>
                </div>

                {/* Angled Metallic Card Graphic (Zooms softly on hover) */}
                <div className="st-bento-visual mx-auto my-2 w-full max-w-[360px] -rotate-2 rounded-[12px] border border-[#d1d5db] bg-gradient-to-br from-white via-[#f3f4f6] to-[#e5e7eb] p-6 shadow-md">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] font-medium tracking-[0.14em] text-[#6b7280]">
                      ATOX VERIFIED
                    </span>
                    <StartaleStarMark className="h-6 w-6 text-black" />
                  </div>
                  <div className="mt-8 flex items-end justify-between">
                    <div>
                      <p className="text-[18px] font-semibold text-black">
                        Zod Contract Engine
                      </p>
                      <p className="font-mono text-[11px] text-[#6b7280]">
                        CONFIDENCE GUARD · 100% TYPED
                      </p>
                    </div>
                    <span className="rounded-full bg-black px-2.5 py-0.5 font-mono text-[10px] font-semibold text-white">
                      LIVE
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("sme")}
                    className="st-cta-pill st-cta-pill-dark inline-flex h-[42px] min-w-[130px] cursor-pointer items-center justify-center rounded-full bg-black px-5 text-[13px] font-semibold text-white"
                  >
                    Open Studio
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setModalDetail({
                        eyebrow: "FLAGSHIP PIPELINE",
                        title: "ATOX Core Deterministic Engine",
                        summary:
                          "Combines Gemini 2.5 Flash reasoning with post-inference deterministic validation.",
                        bullets: [
                          "Strictly typed AnalyzeRequestSchema and AnalysisResultSchema.",
                          "Verified Ringgit parsing and non-fabricated route invariants.",
                          "Seamless switching between Live API calls and Demo Snapshots.",
                        ],
                        presetId: "sme",
                      })
                    }
                    className="st-cta-pill st-cta-pill-light inline-flex h-[42px] min-w-[130px] cursor-pointer items-center justify-center rounded-full border border-[#e5e7eb] bg-white px-5 text-[13px] font-semibold text-black hover:border-black"
                  >
                    Learn more
                  </button>
                </div>
              </div>
            </TiltCard>

            {/* Span 6: JPYSC-Style Cobalt Gradient Card (MYR SME Rail) */}
            <TiltCard className="st-bento-card st-cobalt-card relative p-8 text-white lg:col-span-6 lg:min-h-[460px]">
              <div className="pointer-events-none absolute -top-6 -right-6 z-0">
                <MosaicReveal cols={6} variant="dark" />
              </div>

              <div className="relative z-10 flex h-full flex-col justify-between gap-6">
                <div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-white/75">
                    MALAYSIA COMMERCE RAIL
                  </span>
                  <h2 className="mt-2 text-[28px] font-semibold leading-[1.2] tracking-[-0.02em] text-white">
                    MYR SME Settlement
                  </h2>
                  <p className="mt-2 max-w-[420px] text-[15px] leading-[1.6] text-white/85">
                    Normalize informal WhatsApp orders across Manglish, Bahasa
                    Melayu, and Chinese with deterministic RM checks.
                  </p>
                </div>

                {/* Floating Receipt Preview */}
                <div className="st-bento-visual rounded-[10px] border border-white/25 bg-white/10 p-5 backdrop-blur-md">
                  <div className="flex items-center justify-between font-mono text-[11px] text-white/80">
                    <span>PARSED ORDER LEDGER</span>
                    <span>TNG · MYR 15.50</span>
                  </div>
                  <p className="mt-2 text-[14px] font-medium text-white">
                    &ldquo;Boss nak 2 nasi lemak biasa + 1 teh ais, bayar TNG
                    RM15.50, pos ke JB sebelum pukul 5 petang.&rdquo;
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 font-mono text-[10px]">
                    <span className="rounded bg-white/15 px-2 py-0.5">
                      QTY: 3 ITEMS
                    </span>
                    <span className="rounded bg-white/15 px-2 py-0.5">
                      CITY: JOHOR BAHRU
                    </span>
                    <span className="rounded bg-[#10b981] px-2 py-0.5 font-bold text-black">
                      MATH VERIFIED
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("sme")}
                    className="st-cta-pill st-cta-pill-light inline-flex h-[42px] min-w-[144px] cursor-pointer items-center justify-center rounded-full bg-white px-5 text-[13px] font-semibold text-black"
                  >
                    Load SME preset
                  </button>
                </div>
              </div>
            </TiltCard>
          </div>

          {/* BENTO ROW 2: 3 (Paired Stack) + 9 (Wide Feature Card) */}
          <div className="st-hero-rise-2 grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Span 3: Stacked Careers & Mission Pair */}
            <div className="flex flex-col gap-6 lg:col-span-3">
              <button
                type="button"
                onClick={() => scrollToSection("pass")}
                className="st-bento-card group flex flex-1 cursor-pointer flex-col justify-between border border-[#e5e7eb] bg-[#111827] p-6 text-left text-white hover:border-black"
              >
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#9ca3af]">
                  IDENTITY
                </span>
                <div className="mt-8">
                  <h3 className="text-[20px] font-semibold text-white">
                    Campus Pass
                  </h3>
                  <p className="mt-1 text-[13px] text-[#9ca3af] group-hover:text-white">
                    .edu.my OTP Access →
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection("statement")}
                className="st-bento-card group relative flex flex-1 cursor-pointer flex-col justify-between overflow-hidden border border-[#e5e7eb] bg-white p-6 text-left hover:border-black"
              >
                <div className="pointer-events-none absolute -top-4 -right-4">
                  <MosaicReveal cols={6} variant="mint" />
                </div>
                <span className="relative z-10 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  MISSION
                </span>
                <div className="relative z-10 mt-8">
                  <h3 className="text-[20px] font-semibold text-black">
                    Zero Hallucination
                  </h3>
                  <p className="mt-1 text-[13px] text-[#6b7280] group-hover:text-black">
                    Read philosophy →
                  </p>
                </div>
              </button>
            </div>

            {/* Span 9: Wide Startale App Showcase Style */}
            <TiltCard className="st-bento-card st-app-green-card relative p-8 text-white lg:col-span-9 lg:min-h-[420px]">
              <div className="relative z-10 grid h-full grid-cols-1 items-center gap-8 lg:grid-cols-12">
                <div className="lg:col-span-7">
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#6ee7b7]">
                    INTERACTIVE WORKBENCH
                  </span>
                  <h2 className="mt-2 text-[32px] font-semibold leading-[1.18] tracking-[-0.02em] text-white">
                    ATOX Inference Studio
                  </h2>
                  <p className="mt-3 max-w-[440px] text-[15px] leading-[1.65] text-white/80">
                    Test real prompts across commerce, accessible routing, and
                    TypeScript code auditing with live confidence scores and
                    one-click JSON inspection.
                  </p>

                  <div className="mt-7 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => scrollToSection("studio")}
                      className="st-cta-pill st-cta-pill-light inline-flex h-[42px] min-w-[140px] cursor-pointer items-center justify-center rounded-full bg-white px-6 text-[13px] font-semibold text-black"
                    >
                      Get Started
                    </button>
                    <button
                      type="button"
                      onClick={() => loadPresetAndScroll("edu")}
                      className="st-cta-pill inline-flex h-[42px] min-w-[140px] cursor-pointer items-center justify-center rounded-full border border-white/35 bg-transparent px-6 text-[13px] font-semibold text-white hover:bg-white/10"
                    >
                      Audit Code Sample
                    </button>
                  </div>
                </div>

                {/* Live Telemetry Wireframe Preview */}
                <div className="st-bento-visual rounded-[10px] border border-white/15 bg-black/55 p-5 font-mono text-[12px] text-white/90 backdrop-blur-md lg:col-span-5">
                  <div className="flex items-center justify-between border-b border-white/10 pb-2.5 text-[11px] text-[#6ee7b7]">
                    <span>POST /api/analyze</span>
                    <span>200 OK</span>
                  </div>
                  <pre className="mt-3 overflow-x-auto text-[11px] leading-[1.6] text-[#d1d5db]">
{`{
  "mode": "${isLive ? "live" : "demo"}",
  "confidence": 0.96,
  "rulesPassed": true,
  "evidenceCount": 4
}`}
                  </pre>
                </div>
              </div>
            </TiltCard>
          </div>

          {/* BENTO ROW 3: 6 (OFK Dark Slate) + 6 (USDSC Light Stipple) */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Span 6: OFK Dark Slate Card (#1d1f23) with Interactive Route Graph */}
            <TiltCard className="st-bento-card relative bg-[#1d1f23] p-8 text-white lg:col-span-6 lg:min-h-[410px]">
              <div className="relative z-10 flex h-full flex-col justify-between gap-6">
                <div>
                  <span className="inline-block rounded-[4px] bg-white px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.1em] text-black">
                    CAMPUS KIT
                  </span>
                  <h2 className="mt-3 text-[26px] font-semibold leading-[1.25] tracking-[-0.02em] text-white">
                    Step-Free Mobility Graph for APU
                  </h2>
                  <p className="mt-2 text-[14px] leading-[1.6] text-[#b6bcc5]">
                    Grounded accessibility navigation connecting lecture halls,
                    elevators, and campus shuttle drop-offs. Click a node below
                    to inspect waypoints:
                  </p>
                </div>

                {/* Interactive Route Stepper */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { step: "01", label: "Block C L9", meta: "Auditorium 3" },
                    { step: "02", label: "Lift Core B", meta: "Level 9 → G" },
                    { step: "03", label: "Shuttle Bay", meta: "Covered ramp" },
                  ].map((node, idx) => (
                    <button
                      key={node.step}
                      type="button"
                      onClick={() => setActiveRouteNode(idx)}
                      className={`cursor-pointer rounded-[8px] border p-3 text-left transition ${
                        activeRouteNode === idx
                          ? "border-[#0ae2ff] bg-white/10"
                          : "border-white/15 bg-black/30 hover:border-white/40"
                      }`}
                    >
                      <span className="font-mono text-[10px] text-[#0ae2ff]">
                        NODE {node.step}
                      </span>
                      <p className="mt-1 text-[13px] font-semibold text-white">
                        {node.label}
                      </p>
                      <p className="text-[11px] text-[#9ca3af]">{node.meta}</p>
                    </button>
                  ))}
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("apu")}
                    className="st-cta-pill st-cta-pill-light inline-flex h-[42px] min-w-[144px] cursor-pointer items-center justify-center rounded-full bg-white px-5 text-[13px] font-semibold text-black"
                  >
                    Load APU route
                  </button>
                </div>
              </div>
            </TiltCard>

            {/* Span 6: USDSC-Style Light Card with Stipple Particle Art */}
            <TiltCard className="st-bento-card relative border border-[#e5e7eb] bg-white p-8 lg:col-span-6 lg:min-h-[410px]">
              <div className="relative z-10 flex h-full flex-col justify-between gap-6">
                <div>
                  <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#6b7280]">
                    VERIFIABLE EVIDENCE
                  </span>
                  <h2 className="mt-2 text-[26px] font-semibold leading-[1.25] tracking-[-0.02em] text-black">
                    ATOX Evidence Contract
                  </h2>
                  <p className="mt-2 text-[14px] leading-[1.6] text-[#6b7280]">
                    Audits TypeScript API handlers and business documents while
                    pinning every claim to extracted evidence spans.
                  </p>
                </div>

                {/* Stippled Radial Token Graphic */}
                <div className="st-bento-visual flex items-center justify-between rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] p-5">
                  <div>
                    <p className="font-mono text-[11px] font-medium text-[#6b7280]">
                      CONTRACT CHECK
                    </p>
                    <p className="mt-1 text-[16px] font-semibold text-black">
                      Grounded Code &amp; Text Citations
                    </p>
                  </div>
                  <div
                    aria-hidden="true"
                    className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-[#6b7280] bg-white font-mono text-[22px] font-semibold text-black shadow-sm"
                  >
                    {`{ }`}
                  </div>
                </div>

                <div>
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll("edu")}
                    className="st-cta-pill st-cta-pill-dark inline-flex h-[42px] min-w-[152px] cursor-pointer items-center justify-center gap-1.5 rounded-full bg-black px-5 text-[13px] font-semibold text-white"
                  >
                    Audit Code <span>↗</span>
                  </button>
                </div>
              </div>
            </TiltCard>
          </div>

          {/* BENTO ROW 4: 4 + 4 + 4 Ecosystem Cards */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            <button
              type="button"
              onClick={() =>
                setModalDetail({
                  eyebrow: "ECOSYSTEM LAYER 01",
                  title: "Gemini 2.5 Reasoning Layer",
                  summary:
                    "Structured generation with enforced JSON schema constraints powered by @google/genai.",
                  bullets: [
                    "Handles multilingual Malaysian prompts seamlessly.",
                    "Temperature and response schema locked on the server.",
                    "Zero API key exposure to browser clients.",
                  ],
                  presetId: "sme",
                })
              }
              className="st-bento-card group flex min-h-[250px] cursor-pointer flex-col justify-between border border-[#e5e7eb] bg-white p-7 text-left hover:border-black"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  INFERENCE
                </span>
                <div className="st-iridescent-orb st-bento-visual h-11 w-11 rounded-full opacity-90" />
              </div>
              <div>
                <h3 className="text-[22px] font-semibold text-black">
                  Gemini 2.5
                </h3>
                <p className="mt-1.5 text-[13px] text-[#6b7280]">
                  Multilingual neural reasoning &rarr;
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                setModalDetail({
                  eyebrow: "ECOSYSTEM LAYER 02",
                  title: "Zod Deterministic Guardrails",
                  summary:
                    "Post-inference TypeScript checks ensuring domain invariants never break.",
                  bullets: [
                    "Validates numeric RM currency values and item totals.",
                    "Clamps confidence intervals and requires non-empty findings.",
                    "Guaranteed clean output shapes for downstream apps.",
                  ],
                  presetId: "edu",
                })
              }
              className="st-bento-card group flex min-h-[250px] cursor-pointer flex-col justify-between border border-[#e5e7eb] bg-white p-7 text-left hover:border-black"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  VERIFICATION
                </span>
                <div
                  aria-hidden="true"
                  className="st-bento-visual h-11 w-11 rounded-full border-2 border-dotted border-[#0066ff] bg-[#eff6ff]"
                />
              </div>
              <div>
                <h3 className="text-[22px] font-semibold text-black">
                  Zod Rules
                </h3>
                <p className="mt-1.5 text-[13px] text-[#6b7280]">
                  Deterministic math &amp; schema checks &rarr;
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => scrollToSection("pass")}
              className="st-bento-card group flex min-h-[250px] cursor-pointer flex-col justify-between border border-[#e5e7eb] bg-white p-7 text-left hover:border-black"
            >
              <div className="flex items-start justify-between">
                <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                  IDENTITY
                </span>
                <div
                  aria-hidden="true"
                  className="st-bento-visual flex h-11 w-11 items-center justify-center rounded-[8px] bg-black font-mono text-[13px] font-semibold text-white"
                >
                  ID
                </div>
              </div>
              <div>
                <h3 className="text-[22px] font-semibold text-black">
                  Appwrite Auth
                </h3>
                <p className="mt-1.5 text-[13px] text-[#6b7280]">
                  Passwordless .edu.my verification &rarr;
                </p>
              </div>
            </button>
          </div>
        </section>
      </div>

      {/* DESKTOP 2-COLUMN LIVE INTERACTIVE INFERENCE STUDIO */}
      <section
        id="studio"
        className="border-y border-[#e5e7eb] bg-[#f9fafb] py-24"
      >
        <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                INTERACTIVE WORKBENCH
              </span>
              <h2 className="mt-2 text-[32px] font-semibold leading-[1.2] tracking-[-0.02em] text-black lg:text-[40px]">
                ATOX Inference Studio
              </h2>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-white px-4 py-1.5 font-mono text-[12px] text-black">
                <span
                  className={`h-2 w-2 rounded-full ${
                    isLive ? "bg-[#10b981]" : "bg-[#0066ff]"
                  }`}
                />
                {isLive
                  ? `Model: ${runtimeStatus?.model ?? "Live Gemini"}`
                  : "Snapshot Standby Ready"}
              </span>
            </div>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* LEFT 5 COLS: Scenario Selector + Prompt Input + Recent History */}
            <div className="space-y-5 lg:col-span-5">
              <div className="grid grid-cols-2 gap-3">
                {PRESETS.map((preset) => {
                  const selected = scenario === preset.scenario;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setInput(preset.text);
                        setScenario(preset.scenario);
                        setError(null);
                      }}
                      className={`cursor-pointer rounded-[8px] bg-white p-4 text-left transition ${
                        selected
                          ? "border-2 border-black shadow-sm"
                          : "border border-[#e5e7eb] hover:border-[#9ca3af]"
                      }`}
                    >
                      <p className="text-[14px] font-semibold text-black">
                        {preset.shortLabel}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#6b7280]">
                        {preset.priceLine}
                      </p>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={handleAnalyzeSubmit}
                className="rounded-[8px] border border-[#e5e7eb] bg-white p-6"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <label
                    htmlFor="desktop-studio-input"
                    className="font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-black"
                  >
                    Prompt Payload
                  </label>
                  <span className="font-mono text-[11px] text-[#6b7280]">
                    {input.length} chars
                  </span>
                </div>

                <textarea
                  id="desktop-studio-input"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Enter an English, Bahasa Melayu, Chinese, or Manglish query..."
                  rows={5}
                  className="w-full resize-y rounded-[8px] border border-[#d1d5db] bg-[#f9fafb] p-4 text-[15px] leading-[1.6] text-black placeholder:text-[#9ca3af] focus:border-black focus:bg-white focus:outline-none"
                />

                {error && (
                  <p className="mt-3 rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] font-medium text-red-700">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="st-cta-pill st-cta-pill-dark mt-4 flex h-[48px] w-full cursor-pointer items-center justify-center rounded-full bg-black px-6 text-[14px] font-semibold tracking-[0.02em] text-white disabled:cursor-not-allowed disabled:bg-[#d1d5db] disabled:text-[#6b7280]"
                >
                  {loading
                    ? "Running Structured Inference..."
                    : "Run Structured Inference"}
                </button>
              </form>

              {/* Recent Session Runs */}
              <div className="rounded-[8px] border border-[#e5e7eb] bg-white p-5">
                <div className="flex items-center justify-between">
                  <h3 className="text-[14px] font-semibold text-black">
                    Recent Runs
                  </h3>
                  <span className="font-mono text-[11px] text-[#6b7280]">
                    SESSION HISTORY
                  </span>
                </div>

                {history.length === 0 ? (
                  <p className="mt-3 text-[13px] text-[#6b7280]">
                    No runs yet. Execute an inference query to inspect history.
                  </p>
                ) : (
                  <div className="mt-3 divide-y divide-[#e5e7eb]">
                    {history.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setInput(item.input);
                          setScenario(item.scenario);
                          setResult(item.response);
                        }}
                        className="flex w-full cursor-pointer items-center justify-between gap-3 py-2.5 text-left transition hover:bg-[#f9fafb]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13px] font-semibold text-black">
                            {item.response.data?.title ?? item.scenario}
                          </p>
                          <p className="truncate text-[12px] text-[#6b7280]">
                            {item.input}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[12px] font-semibold text-black">
                          {item.response.data
                            ? `${Math.round(item.response.data.confidence * 100)}%`
                            : "--"}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT 7 COLS: Formatted Spec Sheet + Raw JSON Inspector */}
            <div className="lg:col-span-7">
              <div className="flex h-full flex-col rounded-[8px] border border-[#e5e7eb] bg-white p-7">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#e5e7eb] pb-4">
                  <div className="flex items-center gap-2 rounded-full border border-[#e5e7eb] bg-[#f9fafb] p-1">
                    <button
                      type="button"
                      onClick={() => setOutputView("formatted")}
                      className={`cursor-pointer rounded-full px-4 py-1 text-[12px] font-semibold transition ${
                        outputView === "formatted"
                          ? "bg-black text-white"
                          : "text-[#6b7280] hover:text-black"
                      }`}
                    >
                      Spec Output
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutputView("json")}
                      className={`cursor-pointer rounded-full px-4 py-1 text-[12px] font-semibold transition ${
                        outputView === "json"
                          ? "bg-black text-white"
                          : "text-[#6b7280] hover:text-black"
                      }`}
                    >
                      Raw JSON
                    </button>
                  </div>

                  {result && (
                    <button
                      type="button"
                      onClick={handleCopyJson}
                      className="cursor-pointer rounded-full border border-[#e5e7eb] px-3.5 py-1 font-mono text-[11px] font-medium text-black transition hover:border-black"
                    >
                      {copiedJson ? "Copied ✓" : "Copy JSON"}
                    </button>
                  )}
                </div>

                {!result?.data ? (
                  <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                    <StartaleStarMark className="h-10 w-10 text-[#d1d5db]" />
                    <h3 className="mt-4 text-[18px] font-semibold text-black">
                      Ready for Structured Inference
                    </h3>
                    <p className="mt-1.5 max-w-[380px] text-[14px] text-[#6b7280]">
                      Select a preset on the left or type any Malaysian scenario,
                      then click &ldquo;Run Structured Inference&rdquo;.
                    </p>
                  </div>
                ) : outputView === "json" ? (
                  <pre className="mt-5 flex-1 overflow-auto rounded-[8px] bg-[#111827] p-5 font-mono text-[12px] leading-[1.65] text-[#e5e7eb]">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                ) : (
                  <div className="mt-5 space-y-5">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <span className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#0066ff]">
                          {result.source === "live"
                            ? "LIVE GEMINI OUTPUT"
                            : "AUDITED DEMO SNAPSHOT"}
                        </span>
                        <h3 className="mt-1 text-[22px] font-semibold leading-snug text-black">
                          {result.data.title}
                        </h3>
                      </div>
                      <span className="shrink-0 rounded-full bg-black px-3.5 py-1 font-mono text-[13px] font-semibold text-white">
                        {Math.round(result.data.confidence * 100)}%
                      </span>
                    </div>

                    <p className="text-[15px] leading-[1.65] text-[#374151]">
                      {result.data.summary}
                    </p>

                    <div>
                      <h4 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">
                        Key Findings
                      </h4>
                      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {result.data.keyPoints.map((pt, idx) => (
                          <div
                            key={`dkp-${idx}`}
                            className="rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] px-4 py-3 text-[13px] leading-[1.55] text-black"
                          >
                            {pt}
                          </div>
                        ))}
                      </div>
                    </div>

                    {result.data.evidenceRefs.length > 0 && (
                      <div>
                        <h4 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">
                          Evidence Spans
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {result.data.evidenceRefs.map((ev, idx) => (
                            <span
                              key={`dev-${idx}`}
                              className="rounded-[6px] border border-[#d1d5db] bg-white px-3 py-1 font-mono text-[12px] text-black"
                            >
                              {ev}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {result.data.nextActions.length > 0 && (
                      <div>
                        <h4 className="font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-[#6b7280]">
                          Recommended Actions
                        </h4>
                        <div className="mt-2 space-y-2">
                          {result.data.nextActions.map((act, idx) => (
                            <div
                              key={`dna-${idx}`}
                              className="rounded-[8px] border border-[#e5e7eb] bg-white px-4 py-2.5 text-[13px] text-[#111827]"
                            >
                              {act}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* STARTALE NEWS CAROUSEL WITH WORKING PREV / NEXT CONTROLS */}
      <section id="updates" className="bg-white py-28">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[30px] font-semibold tracking-[-0.02em] text-black lg:text-[36px]">
                Product updates
              </h2>
              <p className="mt-1 text-[15px] text-[#6b7280]">
                Inspect recent platform capabilities or load directly into Studio.
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Scroll updates left"
                onClick={() => scrollCarousel(-1)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#f3f4f6] text-[16px] text-black transition hover:bg-[#e5e7eb]"
              >
                &larr;
              </button>
              <button
                type="button"
                aria-label="Scroll updates right"
                onClick={() => scrollCarousel(1)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-[#f3f4f6] text-[16px] text-black transition hover:bg-[#e5e7eb]"
              >
                &rarr;
              </button>
            </div>
          </div>

          <div ref={carouselRef} className="st-news-track mt-8">
            {UPDATES.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setModalDetail({
                    eyebrow: `${item.tag} · ${item.date}`,
                    title: item.title,
                    summary: item.summary,
                    bullets: item.bullets,
                    presetId: item.presetId,
                  })
                }
                className="group flex snap-start cursor-pointer flex-col overflow-hidden rounded-[8px] border border-[#e5e7eb] bg-white text-left transition hover:border-black"
              >
                <div
                  className={`${item.mesh} st-bento-visual flex h-[176px] w-full flex-col justify-between p-5`}
                >
                  <span className="inline-flex w-fit rounded-full bg-black px-3 py-1 font-mono text-[10px] font-medium uppercase tracking-[0.08em] text-white">
                    {item.tag}
                  </span>
                  <span className="font-mono text-[12px] font-medium text-[#111827]">
                    {item.date} &rarr;
                  </span>
                </div>

                <div className="flex flex-1 flex-col justify-between p-5">
                  <h3 className="text-[18px] font-semibold leading-snug text-black underline-offset-4 group-hover:underline">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-[14px] leading-[1.55] text-[#6b7280]">
                    {item.summary}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* STARTALE DESKTOP 2-COLUMN METRIC BAR WITH COUNT-UP ANIMATION */}
      <section
        id="numbers"
        className="relative overflow-hidden border-t border-[#e5e7eb] bg-white py-28"
      >
        <div className="pointer-events-none absolute inset-0 z-0 opacity-70">
          <DitherCanvas dark={false} />
        </div>

        <div className="relative z-10 mx-auto flex max-w-[1280px] flex-col gap-16 px-6 lg:flex-row lg:items-start lg:gap-20 lg:px-10">
          <div className="flex-1 text-center lg:sticky lg:top-32 lg:text-left">
            <h2 className="text-[36px] font-semibold leading-[1.2] tracking-[-0.02em] text-black lg:text-[44px]">
              ATOX in numbers
            </h2>
            <p className="mt-3 max-w-[380px] text-[15px] text-[#6b7280]">
              Live verification benchmarks powering commerce, campus routing,
              and institutional authentication.
            </p>
          </div>

          <div className="flex-1 space-y-16">
            <div className="border-b border-[#d1d5db] pb-10">
              <p className="text-[48px] font-bold tracking-[-0.03em] text-black lg:text-[60px]">
                <CountUpMetric end={100} suffix="%" />
              </p>
              <p className="mt-2 text-[15px] text-[#6b7280]">
                Schema-validated structured JSON contracts enforced via Zod
              </p>
            </div>

            <div className="border-b border-[#d1d5db] pb-10">
              <p className="text-[48px] font-bold tracking-[-0.03em] text-black lg:text-[60px]">
                <CountUpMetric end={6} suffix="-Digit" />
              </p>
              <p className="mt-2 text-[15px] text-[#6b7280]">
                Passwordless Appwrite institutional verification for .edu.my
              </p>
            </div>

            <div className="border-b border-[#d1d5db] pb-10">
              <p className="text-[48px] font-bold tracking-[-0.03em] text-black lg:text-[60px]">
                <CountUpMetric end={0.8} decimals={1} prefix="< " suffix="s" />
              </p>
              <p className="mt-2 text-[15px] text-[#6b7280]">
                Deterministic edge snapshot fallback latency under quota load
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* STARTALE DARK-TO-LIGHT SCROLLING STATEMENT + LEARN + SERVICES + CAMPUS PASS */}
      <div
        id="statement"
        className={`st-statement-panel relative overflow-hidden ${
          statementLight ? "bg-[#f3f4f6] text-black" : "bg-black text-white"
        }`}
      >
        <div className="pointer-events-none fixed-inside absolute inset-0 z-0">
          <DitherCanvas dark={!statementLight} />
        </div>

        {/* Sticky 2-Column Statement Band */}
        <section className="relative z-10 mx-auto max-w-[1280px] px-6 py-32 lg:px-10">
          <div className="grid grid-cols-1 gap-16 lg:grid-cols-2 lg:gap-20">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <GhostTitle>
                <h2 className="text-[36px] font-semibold leading-[1.18] tracking-[-0.02em] lg:text-[48px]">
                  <span
                    className={
                      statementLight
                        ? "text-black"
                        : "bg-gradient-to-l from-[#748193] via-white to-[#8b9cb5] bg-clip-text text-transparent"
                    }
                  >
                    Deterministic AI
                  </span>
                  <br />
                  Do more with verifiable outputs.
                </h2>
              </GhostTitle>
              <p
                className={`mt-4 max-w-[420px] text-[16px] leading-[1.65] ${
                  statementLight ? "text-[#4b5563]" : "text-[#9ca3af]"
                }`}
              >
                Neural speed paired with deterministic engineering guarantees.
              </p>
            </div>

            <div className="space-y-10">
              {[
                {
                  title: "01. Deterministic Currency Guardrails",
                  body: "Every Ringgit amount extracted from informal WhatsApp orders undergoes deterministic validation rules to guarantee zero arithmetic drift.",
                },
                {
                  title: "02. Verifiable Code & Text Spans",
                  body: "ATOX refuses floating claims—each insight surfaces exact evidence tokens traceable back to the source input.",
                },
                {
                  title: "03. Accessible Graph Pathfinding",
                  body: "Campus mobility routes are constrained to audited physical nodes—elevators, covered walkways, and shuttle bays.",
                },
                {
                  title: "04. Instant Snapshot Failover",
                  body: "Whenever live Gemini quotas throttle or offline demo conditions occur, deterministic snapshots maintain uninterrupted UI response.",
                },
                {
                  title: "05. Appwrite Institutional Identity",
                  body: "6-digit Email OTP ensures campus participants verify under legitimate .edu.my and .edu domains with isolated user profiles.",
                },
                {
                  title: "06. Zero-Latency Desktop & Edge Delivery",
                  body: "Compiled on Next.js 16 Turbopack and deployed globally on Vercel Edge.",
                },
              ].map((pillar) => (
                <div
                  key={pillar.title}
                  className={`border-b pb-8 ${
                    statementLight ? "border-[#d1d5db]" : "border-white/15"
                  }`}
                >
                  <h3 className="text-[20px] font-semibold">{pillar.title}</h3>
                  <p
                    className={`mt-2 text-[15px] leading-[1.65] ${
                      statementLight ? "text-[#4b5563]" : "text-[#9ca3af]"
                    }`}
                  >
                    {pillar.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* LEARN SENTINEL (Triggers Smooth 0.9s Dark -> Light Transition) */}
        <div ref={learnSentinelRef} className="relative z-10 mx-auto max-w-[1280px] px-6 py-20 lg:px-10">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            <button
              type="button"
              onClick={() =>
                setModalDetail({
                  eyebrow: "LEARN · GUARDRAILS",
                  title: "What are deterministic guardrails?",
                  summary:
                    "Code-enforced invariants running immediately after LLM generation to verify sums, currencies, and allowed route nodes.",
                  bullets: [
                    "LLM handles fuzzy human intent across languages.",
                    "TypeScript + Zod validates mathematical & structural accuracy.",
                    "Confidence scores adjust automatically based on verification hits.",
                  ],
                  presetId: "sme",
                })
              }
              className="group cursor-pointer overflow-hidden rounded-[8px] border border-[#e5e7eb] bg-white p-8 text-left text-black transition hover:border-black"
            >
              <div className="st-bento-visual mb-6 grid grid-cols-4 gap-2 rounded-[8px] bg-[#f9fafb] p-5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div
                    key={`lc-${i}`}
                    className="flex h-10 items-center justify-center rounded-full border border-[#d1d5db] bg-white font-mono text-[12px] font-semibold"
                  >
                    RM
                  </div>
                ))}
              </div>
              <h3 className="text-[22px] font-semibold group-hover:underline">
                What are deterministic guardrails?
              </h3>
              <p className="mt-2 text-[14px] text-[#6b7280]">
                Learn how Zod contracts prevent LLM hallucination in financial
                and commerce workflows &rarr;
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                setModalDetail({
                  eyebrow: "LEARN · AUTHENTICATION",
                  title: "How Appwrite Campus Auth works",
                  summary:
                    "Serverless passwordless 6-digit OTP paired with rowSecurity TablesDB storage.",
                  bullets: [
                    "Validates .edu.my or .edu domain prior to token dispatch.",
                    "Creates short-lived Appwrite Account email tokens securely.",
                    "Maintains instant Judge Demo fallback for live evaluations.",
                  ],
                })
              }
              className="group cursor-pointer overflow-hidden rounded-[8px] border border-[#e5e7eb] bg-white p-8 text-left text-black transition hover:border-black"
            >
              <div className="st-bento-visual mb-6 flex h-[124px] items-center justify-around rounded-[8px] bg-[#f9fafb] p-5">
                {["OTP", "→", "SESSION", "→", "DB"].map((node, i) => (
                  <span
                    key={`ln-${i}`}
                    className={
                      node === "→"
                        ? "font-mono text-[#6b7280]"
                        : "rounded-[6px] border border-[#d1d5db] bg-white px-3 py-1.5 font-mono text-[11px] font-semibold"
                    }
                  >
                    {node}
                  </span>
                ))}
              </div>
              <h3 className="text-[22px] font-semibold group-hover:underline">
                Grounded Identity &amp; Campus Sync
              </h3>
              <p className="mt-2 text-[14px] text-[#6b7280]">
                Explore passwordless institutional auth backed by Appwrite Cloud
                &rarr;
              </p>
            </button>
          </div>
        </div>

        {/* STARTALE SERVICES SEGMENTED TABS (Everyday vs Business) */}
        <section id="services" className="relative z-10 mx-auto max-w-[1280px] px-6 py-24 lg:px-10">
          <div className="text-center">
            <h2 className="text-[36px] font-semibold tracking-[-0.02em]">
              Services
            </h2>

            <div className="mt-6 inline-flex rounded-full border border-[#d1d5db] bg-white/95 p-1.5 backdrop-blur-md">
              <button
                type="button"
                onClick={() => setServicesTab("everyday")}
                className={`cursor-pointer rounded-full px-7 py-2 text-[13px] font-semibold transition duration-300 ${
                  servicesTab === "everyday"
                    ? "bg-black text-white"
                    : "text-[#6b7280] hover:text-black"
                }`}
              >
                Everyday
              </button>
              <button
                type="button"
                onClick={() => setServicesTab("business")}
                className={`cursor-pointer rounded-full px-7 py-2 text-[13px] font-semibold transition duration-300 ${
                  servicesTab === "business"
                    ? "bg-black text-white"
                    : "text-[#6b7280] hover:text-black"
                }`}
              >
                Business
              </button>
            </div>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            {SERVICE_CARDS[servicesTab].map((card) => (
              <div
                key={card.title}
                className="flex min-h-[280px] flex-col justify-between rounded-[8px] border border-[#e5e7eb] bg-white p-8 text-black shadow-sm transition hover:-translate-y-1 hover:border-black"
              >
                <div>
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#6b7280]">
                    {card.tag}
                  </span>
                  <h3 className="mt-3 text-[24px] font-semibold">{card.title}</h3>
                  <p className="mt-2.5 text-[14px] leading-[1.6] text-[#6b7280]">
                    {card.body}
                  </p>
                </div>

                {card.presetId ? (
                  <button
                    type="button"
                    onClick={() => loadPresetAndScroll(card.presetId!)}
                    className="mt-6 w-fit cursor-pointer font-mono text-[12px] font-semibold text-black underline-offset-4 hover:underline"
                  >
                    Load in Studio &rarr;
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => scrollToSection("pass")}
                    className="mt-6 w-fit cursor-pointer font-mono text-[12px] font-semibold text-black underline-offset-4 hover:underline"
                  >
                    Open Access Panel &rarr;
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* DESKTOP 2-COLUMN CAMPUS PASS & APPWRITE AUTH */}
        <section id="pass" className="relative z-10 mx-auto max-w-[1280px] px-6 pb-28 lg:px-10">
          <div className="grid grid-cols-1 items-stretch gap-8 rounded-[8px] border border-[#e5e7eb] bg-white p-8 text-black lg:grid-cols-12 lg:p-12">
            {/* Left 7 Cols: Auth Controls */}
            <div className="lg:col-span-7">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#0066ff]">
                APPWRITE INSTITUTIONAL AUTH
              </span>
              <h2 className="mt-2 text-[30px] font-semibold tracking-[-0.02em] text-black">
                Campus Pass &amp; Judge Access
              </h2>
              <p className="mt-2 text-[15px] text-[#6b7280]">
                Sign in with an institutional email ({ALLOWED_STUDENT_SUFFIXES.join(", ")})
                using 6-digit Appwrite OTP, or activate Judge Demo mode.
              </p>

              {!student && (
                <div className="mt-6 inline-flex rounded-full border border-[#e5e7eb] bg-[#f9fafb] p-1">
                  <button
                    type="button"
                    onClick={() => setAccessTab("student")}
                    className={`cursor-pointer rounded-full px-5 py-1.5 text-[12px] font-semibold transition ${
                      accessTab === "student"
                        ? "bg-black text-white"
                        : "text-[#6b7280] hover:text-black"
                    }`}
                  >
                    Student OTP
                  </button>
                  <button
                    type="button"
                    onClick={() => setAccessTab("judge")}
                    className={`cursor-pointer rounded-full px-5 py-1.5 text-[12px] font-semibold transition ${
                      accessTab === "judge"
                        ? "bg-black text-white"
                        : "text-[#6b7280] hover:text-black"
                    }`}
                  >
                    Judge Demo
                  </button>
                </div>
              )}

              {student ? (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => scrollToSection("studio")}
                    className="st-cta-pill st-cta-pill-dark inline-flex h-[44px] cursor-pointer items-center justify-center rounded-full bg-black px-6 text-[13px] font-semibold text-white"
                  >
                    Launch Inference Studio
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="st-cta-pill st-cta-pill-light inline-flex h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#d1d5db] bg-white px-6 text-[13px] font-semibold text-black hover:border-black"
                  >
                    Sign Out
                  </button>
                </div>
              ) : accessTab === "student" ? (
                authStep === "email" ? (
                  <form onSubmit={handleSendOtp} className="mt-6 max-w-[480px] space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Full name (optional)"
                        className="h-[46px] rounded-[8px] border border-[#d1d5db] bg-[#f9fafb] px-4 text-[15px] text-black placeholder:text-[#9ca3af] focus:border-black focus:bg-white focus:outline-none"
                      />
                      <input
                        type="email"
                        required
                        value={emailInput}
                        onChange={(e) => setEmailInput(e.target.value)}
                        placeholder="tp012345@mail.apu.edu.my"
                        className="h-[46px] rounded-[8px] border border-[#d1d5db] bg-[#f9fafb] px-4 text-[15px] text-black placeholder:text-[#9ca3af] focus:border-black focus:bg-white focus:outline-none"
                      />
                    </div>

                    {authError && (
                      <p className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] text-red-700">
                        {authError}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={authLoading || !emailInput.trim()}
                      className="st-cta-pill st-cta-pill-dark inline-flex h-[46px] cursor-pointer items-center justify-center rounded-full bg-black px-7 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#d1d5db] disabled:text-[#6b7280]"
                    >
                      {authLoading ? "Dispatching Code..." : "Send 6-Digit OTP"}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleVerifyOtp} className="mt-6 max-w-[420px] space-y-3">
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      maxLength={6}
                      required
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      className="h-[48px] w-full rounded-[8px] border border-[#d1d5db] bg-[#f9fafb] px-4 font-mono text-[16px] tracking-[0.25em] text-black focus:border-black focus:bg-white focus:outline-none"
                    />

                    {authNotice && (
                      <p className="rounded-[8px] border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-[13px] text-emerald-800">
                        {authNotice}
                      </p>
                    )}
                    {authError && (
                      <p className="rounded-[8px] border border-red-200 bg-red-50 px-3.5 py-2 text-[13px] text-red-700">
                        {authError}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="submit"
                        disabled={authLoading || otpInput.trim().length < 4}
                        className="st-cta-pill st-cta-pill-dark inline-flex h-[44px] cursor-pointer items-center justify-center rounded-full bg-black px-6 text-[13px] font-semibold text-white disabled:cursor-not-allowed disabled:bg-[#d1d5db]"
                      >
                        {authLoading ? "Verifying..." : "Verify & Sync"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAuthStep("email");
                          setAuthError(null);
                          setOtpInput("");
                        }}
                        className="inline-flex h-[44px] cursor-pointer items-center justify-center rounded-full border border-[#d1d5db] px-5 text-[13px] font-semibold text-black hover:border-black"
                      >
                        Change Email
                      </button>
                    </div>
                  </form>
                )
              ) : (
                <div className="mt-6 max-w-[460px]">
                  <p className="text-[14px] text-[#6b7280]">
                    Activate an instant sandbox evaluation pass without email
                    verification for live hackathon judging.
                  </p>
                  <button
                    type="button"
                    onClick={handleDemoSignIn}
                    className="st-cta-pill st-cta-pill-dark mt-4 inline-flex h-[46px] cursor-pointer items-center justify-center rounded-full bg-black px-7 text-[13px] font-semibold text-white"
                  >
                    Activate Judge Demo Pass
                  </button>
                </div>
              )}
            </div>

            {/* Right 5 Cols: Interactive 3D Campus Pass Card */}
            <div className="flex items-center lg:col-span-5">
              <TiltCard className="w-full rounded-[12px] bg-[#1d1f23] p-7 text-white shadow-xl">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-[#9ca3af]">
                    ATOX CAMPUS PASS
                  </span>
                  <span
                    className={`rounded-full px-3 py-0.5 font-mono text-[10px] font-bold ${
                      student
                        ? "bg-[#10b981] text-black"
                        : "bg-white/15 text-white"
                    }`}
                  >
                    {student
                      ? student.isDemo
                        ? "DEMO PASS"
                        : "VERIFIED"
                      : "UNAUTHENTICATED"}
                  </span>
                </div>

                <h3 className="mt-6 text-[24px] font-semibold text-white">
                  {student ? student.name : "Guest Reviewer"}
                </h3>
                <p className="mt-1 text-[13px] text-[#b6bcc5]">
                  {student
                    ? student.university
                    : "Sign in via Student OTP or Judge Demo"}
                </p>

                <div className="mt-6 space-y-2 border-t border-white/15 pt-4 font-mono text-[12px]">
                  <div className="flex justify-between gap-3">
                    <span className="text-[#9ca3af]">EMAIL</span>
                    <span className="truncate text-white">
                      {student ? student.email : "—"}
                    </span>
                  </div>
                  <div className="flex justify-between gap-3">
                    <span className="text-[#9ca3af]">DOMAIN</span>
                    <span className="text-white">
                      {student ? student.studentDomain : ".edu.my / .edu"}
                    </span>
                  </div>
                </div>
              </TiltCard>
            </div>
          </div>
        </section>
      </div>

      {/* STARTALE ABOUT LINKS 3-COLUMN BAND */}
      <section id="about" className="bg-white py-28">
        <div className="mx-auto max-w-[1280px] px-6 lg:px-10">
          <h2 className="text-center text-[32px] font-semibold tracking-[-0.02em] text-black lg:text-[40px]">
            About ATOX
          </h2>

          <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                caption: "CULTURE & PRINCIPLES",
                title: "Deterministic First",
                detail: {
                  eyebrow: "ENGINEERING CULTURE",
                  title: "Deterministic First Engineering",
                  summary:
                    "We treat LLM output as untrusted input until typed contracts verify every field.",
                  bullets: [
                    "Strict TypeScript & Zod runtime boundaries.",
                    "Automated edge snapshot safety net.",
                    "Transparent runtime status telemetry.",
                  ],
                },
              },
              {
                caption: "ABOUT ATOX",
                title: "Malaysia AI Track 2026",
                detail: {
                  eyebrow: "HACKATHON 2026",
                  title: "Built for ATOX × TAMAPUSC Malaysia",
                  summary:
                    "Tailored to real Malaysian SME commerce, university mobility, and institutional identity.",
                  bullets: [
                    "Supports Manglish, Bahasa Melayu, Mandarin, and English.",
                    "Deployed on Vercel Edge at atox.blockchainbyhusky.tech.",
                    "Backed by Appwrite Cloud Singapore region.",
                  ],
                },
              },
              {
                caption: "WORKBENCH",
                title: "Launch Live Studio",
                detail: null,
              },
            ].map((card) => (
              <button
                key={card.title}
                type="button"
                onClick={() =>
                  card.detail
                    ? setModalDetail(card.detail)
                    : scrollToSection("studio")
                }
                className="st-about-card flex h-[165px] cursor-pointer flex-col justify-between rounded-[8px] border border-[#d1d5db] bg-white p-7 text-left"
              >
                <span className="font-mono text-[11px] font-medium uppercase tracking-[0.06em] text-[#6b7280]">
                  {card.caption}
                </span>
                <div className="flex items-center justify-between">
                  <span className="text-[22px] font-semibold text-black">
                    {card.title}
                  </span>
                  <span className="text-[18px] text-[#6b7280]">&rarr;</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* STARTALE FULL-BLEED 5-COLUMN BLACK FOOTER */}
      <footer className="bg-black px-6 pt-28 pb-12 text-white lg:px-10">
        <div className="mx-auto max-w-[1280px]">
          <div className="flex items-center gap-3">
            <StartaleStarMark className="h-9 w-9 text-white" />
            <span className="text-[32px] font-bold tracking-[-0.03em]">
              ATOX
            </span>
          </div>

          <p className="mt-4 max-w-[520px] text-[18px] font-medium leading-[1.5] text-white">
            Build grounded Malaysian AI workflows with deterministic certainty.
          </p>

          {/* 5 Startale FooterNav Columns */}
          <div className="mt-16 grid grid-cols-2 gap-10 border-t border-white/15 pt-14 text-[14px] md:grid-cols-5">
            <div className="space-y-3">
              <p className="text-[13px] font-medium text-[#9ca3af]">
                Ecosystem
              </p>
              <button
                type="button"
                onClick={() => loadPresetAndScroll("sme")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                MYR SME Rail &rarr;
              </button>
              <button
                type="button"
                onClick={() => loadPresetAndScroll("apu")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Campus Mobility &rarr;
              </button>
              <button
                type="button"
                onClick={() => loadPresetAndScroll("edu")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Evidence Audit &rarr;
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-[13px] font-medium text-[#9ca3af]">
                Application
              </p>
              <button
                type="button"
                onClick={() => scrollToSection("studio")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Inference Studio
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("pass")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Campus Pass
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-[13px] font-medium text-[#9ca3af]">
                Guardrails
              </p>
              <button
                type="button"
                onClick={() => scrollToSection("statement")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Zod Schema Checks
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("updates")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Snapshot Failover
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-[13px] font-medium text-[#9ca3af]">Platform</p>
              <button
                type="button"
                onClick={() => scrollToSection("numbers")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                ATOX in Numbers
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("services")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                Everyday &amp; Business
              </button>
              <button
                type="button"
                onClick={() => scrollToSection("about")}
                className="block cursor-pointer text-left text-white/90 hover:text-white"
              >
                About ATOX
              </button>
            </div>

            <div className="space-y-8">
              <div className="space-y-3">
                <p className="text-[13px] font-medium text-[#9ca3af]">
                  Resources
                </p>
                <button
                  type="button"
                  onClick={() => scrollToSection("statement")}
                  className="block cursor-pointer text-left text-white/90 hover:text-white"
                >
                  Architecture
                </button>
              </div>
              <div className="space-y-3">
                <p className="text-[13px] font-medium text-[#9ca3af]">
                  Hackathon
                </p>
                <span className="block text-white/80">
                  ATOX × TAMAPUSC 2026
                </span>
              </div>
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 items-center gap-4 border-t border-white/15 pt-8 md:grid-cols-3">
            <p className="text-[13px] text-[#9ca3af]">
              &copy; 2026 ATOX Intelligence. All rights reserved.
            </p>
            <div className="flex items-center gap-4 md:justify-center">
              <span className="rounded-full border border-white/20 px-3 py-1 font-mono text-[11px] text-[#9ca3af]">
                VERCEL EDGE
              </span>
              <span className="rounded-full border border-white/20 px-3 py-1 font-mono text-[11px] text-[#9ca3af]">
                GEMINI + APPWRITE
              </span>
            </div>
            <div className="flex md:justify-end">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-3.5 py-1 text-[12px] text-white/90">
                ◎ English
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* INTERACTIVE DETAIL MODAL FOR UPDATES / LEARN / ECOSYSTEM CARDS */}
      {modalDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-6 backdrop-blur-sm"
          onClick={() => setModalDetail(null)}
        >
          <div
            className="w-full max-w-[540px] rounded-[12px] border border-[#e5e7eb] bg-white p-8 text-black shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-medium uppercase tracking-[0.1em] text-[#0066ff]">
                {modalDetail.eyebrow}
              </span>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setModalDetail(null)}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#e5e7eb] text-[14px] hover:border-black"
              >
                ✕
              </button>
            </div>

            <h3 className="mt-3 text-[24px] font-semibold leading-tight text-black">
              {modalDetail.title}
            </h3>
            <p className="mt-2.5 text-[15px] leading-[1.6] text-[#4b5563]">
              {modalDetail.summary}
            </p>

            <ul className="mt-5 space-y-2.5">
              {modalDetail.bullets.map((b, i) => (
                <li
                  key={`mb-${i}`}
                  className="rounded-[8px] border border-[#e5e7eb] bg-[#f9fafb] px-4 py-2.5 text-[13px] text-black"
                >
                  {b}
                </li>
              ))}
            </ul>

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModalDetail(null)}
                className="inline-flex h-[40px] cursor-pointer items-center justify-center rounded-full border border-[#d1d5db] px-5 text-[13px] font-semibold text-black hover:border-black"
              >
                Close
              </button>
              {modalDetail.presetId && (
                <button
                  type="button"
                  onClick={() => loadPresetAndScroll(modalDetail.presetId!)}
                  className="st-cta-pill st-cta-pill-dark inline-flex h-[40px] cursor-pointer items-center justify-center rounded-full bg-black px-5 text-[13px] font-semibold text-white"
                >
                  Open in Studio &rarr;
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
