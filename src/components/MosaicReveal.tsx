"use client";

import { useEffect, useRef, useState } from "react";

interface MosaicRevealProps {
  cols?: 6 | 8;
  variant?: "silver" | "mint" | "cyan" | "dark";
  className?: string;
}

const VARIANT_VARS: Record<
  NonNullable<MosaicRevealProps["variant"]>,
  { peak: string; mid: string; end: string }
> = {
  silver: {
    peak: "#ffffff",
    mid: "#d1d5db",
    end: "rgba(17, 24, 39, 0.045)",
  },
  mint: {
    peak: "#a7f3d0",
    mid: "#6ee7b7",
    end: "rgba(16, 185, 129, 0.07)",
  },
  cyan: {
    peak: "#bae6fd",
    mid: "#67e8f9",
    end: "rgba(0, 102, 255, 0.06)",
  },
  dark: {
    peak: "rgba(255,255,255,0.28)",
    mid: "rgba(148,163,184,0.16)",
    end: "rgba(255,255,255,0.05)",
  },
};

export function MosaicReveal({
  cols = 6,
  variant = "silver",
  className = "",
}: MosaicRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [flashKey, setFlashKey] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          setFlashKey((k) => k + 1);
        }
      },
      { threshold: 0.25 }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const palette = VARIANT_VARS[variant];
  const total = cols * cols;

  return (
    <div
      ref={ref}
      onMouseEnter={() => setFlashKey((k) => k + 1)}
      aria-hidden="true"
      style={
        {
          "--tile-peak": palette.peak,
          "--tile-mid": palette.mid,
          "--tile-end": palette.end,
        } as React.CSSProperties
      }
      className={`pointer-events-auto grid rotate-45 select-none gap-1.5 ${
        cols === 8 ? "grid-cols-8" : "grid-cols-6"
      } ${visible ? "st-mosaic-flash" : ""} ${className}`}
    >
      {Array.from({ length: total }).map((_, idx) => {
        const row = Math.floor(idx / cols);
        const col = idx % cols;
        const delayMs = (row + col) * 38;
        return (
          <span
            key={`${flashKey}-${idx}`}
            style={{ "--tile-delay": `${delayMs}ms` } as React.CSSProperties}
            className="st-mosaic-tile h-3.5 w-3.5"
          />
        );
      })}
    </div>
  );
}
