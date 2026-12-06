"use client";

import { useEffect, useRef, useState } from "react";

interface GhostTitleProps {
  children: React.ReactNode;
  delayMs?: number;
  className?: string;
}

export function GhostTitle({
  children,
  delayMs = 0,
  className = "",
}: GhostTitleProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      const frame = window.requestAnimationFrame(() => setShown(true));
      return () => window.cancelAnimationFrame(frame);
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ "--ghost-delay": `${delayMs}ms` } as React.CSSProperties}
      className={`${shown ? "st-title-ghost" : "opacity-0 translate-y-6"} ${className}`}
    >
      {children}
    </div>
  );
}

interface CountUpMetricProps {
  end: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  className?: string;
}

export function CountUpMetric({
  end,
  prefix = "",
  suffix = "",
  decimals = 0,
  className = "",
}: CountUpMetricProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const [value, setValue] = useState(0);
  const startedRef = useRef(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !startedRef.current) {
          startedRef.current = true;
          if (prefersReduced) {
            setValue(end);
            observer.disconnect();
            return;
          }

          const duration = 1150;
          const start = performance.now();

          function tick(now: number) {
            const p = Math.min(1, (now - start) / duration);
            // Smooth cubic-out curve matching Startale MetricBar
            const eased = 1 - Math.pow(1 - p, 3);
            setValue(end * eased);
            if (p < 1) {
              requestAnimationFrame(tick);
            } else {
              setValue(end);
            }
          }
          requestAnimationFrame(tick);
          observer.disconnect();
        }
      },
      { threshold: 0.3 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [end]);

  const formatted =
    decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();

  return (
    <span ref={ref} className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

interface TiltCardProps {
  children: React.ReactNode;
  className?: string;
}

export function TiltCard({ children, className = "" }: TiltCardProps) {
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 50,
    active: false,
  });

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - rect.left) / rect.width) * 100;
        const y = ((e.clientY - rect.top) / rect.height) * 100;
        setSpot({ x, y, active: true });
      }}
      onMouseLeave={() => setSpot((s) => ({ ...s, active: false }))}
      style={{
        transform: spot.active
          ? `perspective(900px) rotateX(${((50 - spot.y) * 0.045).toFixed(2)}deg) rotateY(${((spot.x - 50) * 0.045).toFixed(2)}deg)`
          : "perspective(900px) rotateX(0deg) rotateY(0deg)",
      }}
      className={`relative transition-transform duration-300 ease-out ${className}`}
    >
      {spot.active && (
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at ${spot.x}% ${spot.y}%, rgba(10, 226, 255, 0.14), transparent 55%)`,
          }}
          className="pointer-events-none absolute inset-0 z-10 rounded-[inherit]"
        />
      )}
      {children}
    </div>
  );
}
