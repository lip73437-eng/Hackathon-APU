"use client";

import { type ButtonHTMLAttributes, type ReactNode, useEffect, useRef } from "react";
import { GhostTitle } from "./StartaleEffects";

export function classNames(...values: Array<string | false | undefined | null>) {
  return values.filter(Boolean).join(" ");
}

export function Button({
  children,
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger";
}) {
  const base =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2";
  const styles = {
    primary: "bg-[#111318] text-white hover:bg-[#232732]",
    secondary: "border border-gray-300 bg-white text-gray-900 hover:bg-gray-50",
    quiet: "bg-transparent text-gray-700 hover:bg-gray-100 hover:text-gray-950",
    danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
  };
  return (
    <button type={type} className={classNames(base, styles[variant], className)} {...props}>
      {children}
    </button>
  );
}

export function Badge({
  children,
  tone = "gray",
  className = "",
}: {
  children: ReactNode;
  tone?: "gray" | "green" | "blue" | "amber" | "red" | "purple";
  className?: string;
}) {
  const styles = {
    gray: "bg-gray-100 text-gray-700",
    green: "bg-emerald-50 text-emerald-800 border border-emerald-200/70",
    blue: "bg-blue-50 text-blue-800 border border-blue-200/70",
    amber: "bg-amber-50 text-amber-900 border border-amber-200/70",
    red: "bg-red-50 text-red-800 border border-red-200/70",
    purple: "bg-violet-50 text-violet-800 border border-violet-200/70",
  };
  return (
    <span
      className={classNames(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold leading-none",
        styles[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function Panel({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={classNames(
        "rounded-2xl border border-gray-200 bg-white shadow-[0_8px_28px_-24px_rgba(0,0,0,.28)]",
        className
      )}
    >
      {children}
    </section>
  );
}

export function PageTitle({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <GhostTitle className="min-w-0">
        <p className="mb-2 text-[10px] font-bold tracking-[0.2em] text-gray-500">{eyebrow}</p>
        <h1 className="text-3xl font-semibold tracking-[-0.04em] text-[#111318] sm:text-[38px]">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-600">{description}</p>
      </GhostTitle>
      {action && (
        <GhostTitle delayMs={120} className="shrink-0">
          {action}
        </GhostTitle>
      )}
    </div>
  );
}

export function Dialog({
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
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      prevActive?.focus?.();
    };
  }, [onClose]);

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
          <div className="min-w-0">
            <h2 className="text-xl font-semibold tracking-tight text-gray-950">{title}</h2>
            {subtitle && <p className="mt-1 text-sm leading-6 text-gray-600">{subtitle}</p>}
          </div>
          <button
            ref={closeBtnRef}
            onClick={onClose}
            className="shrink-0 rounded-full p-2 text-xl leading-none text-gray-600 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-label="Close dialog"
          >
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-[#f5f7fb] p-3">
      <p className="text-[10px] font-bold tracking-[0.14em] text-gray-500 uppercase">{label}</p>
      <p className="mt-1 text-sm font-medium text-gray-900">{value}</p>
    </div>
  );
}

export function MetricCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Panel className="p-5">
      <p className="text-[10px] font-bold tracking-[0.16em] text-gray-500 uppercase">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-gray-950">{value}</p>
      <p className="mt-1 text-xs text-gray-600">{detail}</p>
    </Panel>
  );
}

export function AiSourceBadge({
  source,
}: {
  source: "live_ai" | "rule_fallback" | "demo_simulation" | "manual_required";
}) {
  if (source === "live_ai") return <Badge tone="green">Live AI</Badge>;
  if (source === "demo_simulation") return <Badge tone="purple">Demo simulation</Badge>;
  if (source === "manual_required") return <Badge tone="amber">Manual review required</Badge>;
  return <Badge tone="amber">Rule-based fallback</Badge>;
}
