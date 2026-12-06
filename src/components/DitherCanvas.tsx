"use client";

import { useEffect, useRef } from "react";

interface DitherCanvasProps {
  dark?: boolean;
  className?: string;
}

interface ContinentBlob {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  rot?: number;
}

// Stylized world map silhouette zones in normalized [0..1] viewport coordinates
const WORLD_BLOBS: ContinentBlob[] = [
  // North America
  { cx: 0.21, cy: 0.28, rx: 0.13, ry: 0.11, rot: -0.25 },
  { cx: 0.26, cy: 0.41, rx: 0.06, ry: 0.06, rot: -0.35 },
  // South America
  { cx: 0.31, cy: 0.62, rx: 0.065, ry: 0.14, rot: 0.18 },
  // Europe
  { cx: 0.51, cy: 0.26, rx: 0.08, ry: 0.07, rot: -0.1 },
  // Africa
  { cx: 0.52, cy: 0.52, rx: 0.085, ry: 0.15, rot: 0.05 },
  // Eurasia / Asia
  { cx: 0.69, cy: 0.29, rx: 0.17, ry: 0.12, rot: 0.08 },
  // Southeast Asia & Malaysia Focus Cluster
  { cx: 0.77, cy: 0.49, rx: 0.065, ry: 0.06, rot: 0.2 },
  // Australia
  { cx: 0.82, cy: 0.71, rx: 0.075, ry: 0.07, rot: -0.1 },
];

function isLandDot(nx: number, ny: number): number {
  let maxScore = 0;
  for (const b of WORLD_BLOBS) {
    const dx = nx - b.cx;
    const dy = ny - b.cy;
    const cos = Math.cos(b.rot ?? 0);
    const sin = Math.sin(b.rot ?? 0);
    const rx = (dx * cos + dy * sin) / b.rx;
    const ry = (-dx * sin + dy * cos) / b.ry;
    const d2 = rx * rx + ry * ry;
    if (d2 < 1.15) {
      const score = Math.max(0, 1 - d2 / 1.15);
      if (score > maxScore) maxScore = score;
    }
  }
  return maxScore;
}

export function DitherCanvas({ dark = false, className = "" }: DitherCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const darkRef = useRef(dark);
  const mouseRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -9999,
    y: -9999,
    active: false,
  });
  const pulseRef = useRef<{ x: number; y: number; start: number } | null>(null);

  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let rafId = 0;
    let width = 0;
    let height = 0;

    interface DotPoint {
      x: number;
      y: number;
      land: number;
      phase: number;
    }
    let dots: DotPoint[] = [];

    function rebuildGrid() {
      if (!canvas || !ctx) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.parentElement?.clientHeight || window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const step = width >= 1024 ? 14 : 12;
      const nextDots: DotPoint[] = [];
      for (let y = step / 2; y < height; y += step) {
        for (let x = step / 2; x < width; x += step) {
          const nx = x / Math.max(1, width);
          const ny = y / Math.max(1, height);
          const land = isLandDot(nx, ny);
          const phase = ((x * 13 + y * 29) % 100) / 100;
          // Sparse ocean field + dense continent clusters matching Startale's DitherBackground
          if (land > 0.08 || (x + y) % (step * 3) === 0) {
            nextDots.push({ x, y, land, phase: phase * Math.PI * 2 });
          }
        }
      }
      dots = nextDots;
    }

    function onMouseMove(e: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      mouseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        active: true,
      };
    }

    function onMouseLeave() {
      mouseRef.current.active = false;
    }

    function onClick(e: MouseEvent) {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      pulseRef.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        start: performance.now(),
      };
    }

    rebuildGrid();
    window.addEventListener("resize", rebuildGrid);
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("mouseleave", onMouseLeave);
    window.addEventListener("click", onClick, { passive: true });

    let darkMix = darkRef.current ? 1 : 0;

    function draw(now: number) {
      if (!ctx) return;
      const targetDark = darkRef.current ? 1 : 0;
      darkMix += (targetDark - darkMix) * 0.08;

      ctx.clearRect(0, 0, width, height);

      const t = prefersReduced ? 0 : now * 0.0014;
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;
      const mActive = mouseRef.current.active;
      const pulse = pulseRef.current;
      const pulseAge = pulse ? (now - pulse.start) / 1000 : 99;
      const pulseR = pulseAge * 420;

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i];
        const wave = prefersReduced ? 0.5 : (Math.sin(t + d.phase) + 1) * 0.5;
        let radius = d.land > 0 ? 1.3 + d.land * 1.15 : 0.9;
        let alpha =
          d.land > 0
            ? 0.11 + d.land * 0.12 + wave * 0.05
            : 0.045 + wave * 0.02;

        let accentMix = 0;
        if (mActive) {
          const dx = d.x - mx;
          const dy = d.y - my;
          const dist = Math.hypot(dx, dy);
          if (dist < 165) {
            const prox = 1 - dist / 165;
            radius += prox * 1.65;
            alpha += prox * 0.34;
            accentMix = prox;
          }
        }

        if (pulse && pulseAge < 1.3) {
          const pDist = Math.hypot(d.x - pulse.x, d.y - pulse.y);
          const ringDelta = Math.abs(pDist - pulseR);
          if (ringDelta < 52) {
            const ringPower = (1 - ringDelta / 52) * (1 - pulseAge / 1.3);
            radius += ringPower * 1.9;
            alpha += ringPower * 0.45;
            accentMix = Math.max(accentMix, ringPower);
          }
        }

        // Interpolate base RGB between light mode (#111827 dots) and dark mode (#FFFFFF dots)
        const baseR = Math.round(17 + darkMix * (255 - 17));
        const baseG = Math.round(24 + darkMix * (255 - 24));
        const baseB = Math.round(39 + darkMix * (255 - 39));

        // Subtle Startale cyan/cobalt highlight near interactive cursor or click ripple
        const hiR = darkMix > 0.5 ? 10 : 0;
        const hiG = darkMix > 0.5 ? 226 : 102;
        const hiB = 255;

        const r = Math.round(baseR + (hiR - baseR) * accentMix);
        const g = Math.round(baseG + (hiG - baseG) * accentMix);
        const b = Math.round(baseB + (hiB - baseB) * accentMix);

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${Math.min(0.9, alpha).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(d.x, d.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(draw);
      }
    }

    if (prefersReduced) {
      draw(0);
    } else {
      rafId = window.requestAnimationFrame(draw);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", rebuildGrid);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("click", onClick);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
}
