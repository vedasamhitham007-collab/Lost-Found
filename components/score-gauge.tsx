"use client";

import React, { useEffect, useId, useState } from "react";
import { animate, motion, useReducedMotion } from "framer-motion";
import type { ScoreBreakdown } from "@/lib/types/domain";

export function CircularScoreGauge({ score }: { score: number }) {
  const target = Math.round(Math.max(0, Math.min(100, score)));
  const prefersReducedMotion = useReducedMotion();
  const [animatedScore, setAnimatedScore] = useState(0);
  const gradId = useId();

  useEffect(() => {
    if (prefersReducedMotion) return;
    const controls = animate(0, target, {
      duration: 1.05,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setAnimatedScore(Math.round(latest)),
    });
    return () => controls.stop();
  }, [target, prefersReducedMotion]);

  const displayScore = prefersReducedMotion ? target : animatedScore;

  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference - (displayScore / 100) * circumference;

  return (
    <div
      className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full border border-[var(--border)] bg-gradient-to-br from-white/10 to-black/20 shadow-[inset_0_2px_6px_rgba(255,255,255,0.12),0_10px_28px_-8px_rgba(45,212,191,0.35)]"
      style={{ perspective: "500px" }}
    >
      <svg
        className="h-22 w-22 -rotate-90 drop-shadow-[0_0_10px_rgba(45,212,191,0.45)]"
        viewBox="0 0 80 80"
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2dd4bf" />
            <stop offset="55%" stopColor="#38bdf8" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>
        </defs>
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          strokeWidth="7"
          className="stroke-[var(--muted)]"
        />
        <circle
          cx="40"
          cy="40"
          r={radius}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          stroke={`url(#${gradId})`}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center text-center">
        <span className="font-heading text-xl font-bold leading-none text-[var(--foreground)]">
          {displayScore}
        </span>
        <span className="mt-0.5 text-[10px] font-medium uppercase tracking-wider text-teal-500 dark:text-teal-300">
          % match
        </span>
      </div>
    </div>
  );
}

export function ScoreBreakdownBars({ breakdown }: { breakdown: ScoreBreakdown }) {
  const prefersReducedMotion = useReducedMotion();
  const rows = [
    {
      label: "Semantic (40%)",
      value: breakdown.semantic,
      gradient: "from-teal-400 to-cyan-400 shadow-[0_2px_12px_rgba(45,212,191,0.35)]",
    },
    {
      label: "Attributes (25%)",
      value: breakdown.attributes,
      gradient: "from-indigo-400 to-violet-400 shadow-[0_2px_12px_rgba(129,140,248,0.35)]",
    },
    {
      label: "Location (20%)",
      value: breakdown.location,
      gradient: "from-sky-400 to-blue-500 shadow-[0_2px_12px_rgba(56,189,248,0.35)]",
    },
    {
      label: "Time (15%)",
      value: breakdown.time,
      gradient: "from-emerald-400 to-teal-500 shadow-[0_2px_12px_rgba(52,211,153,0.35)]",
    },
  ];

  return (
    <div className="space-y-3">
      {rows.map((row, idx) => {
        const clamped = Math.max(0, Math.min(100, Math.round(row.value)));
        return (
          <div key={row.label} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[var(--muted-foreground)]">{row.label}</span>
              <span className="font-mono font-semibold">{clamped}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border)] bg-[var(--muted)] shadow-inner">
              {prefersReducedMotion ? (
                <div
                  className={`h-full rounded-full bg-gradient-to-r ${row.gradient}`}
                  style={{ width: `${clamped}%` }}
                />
              ) : (
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${clamped}%` }}
                  transition={{
                    type: "spring",
                    stiffness: 130,
                    damping: 20,
                    delay: 0.1 + idx * 0.08,
                  }}
                  className={`h-full rounded-full bg-gradient-to-r ${row.gradient}`}
                />
              )}
            </div>
          </div>
        );
      })}
      <div className="flex flex-wrap gap-3 pt-1 text-[11px] text-[var(--muted-foreground)]">
        {typeof breakdown.distance_km === "number" && (
          <span>Distance: ~{breakdown.distance_km.toFixed(2)} km</span>
        )}
        {typeof breakdown.time_gap_hours === "number" && (
          <span>
            Time gap:{" "}
            {breakdown.time_gap_hours >= 0
              ? `${breakdown.time_gap_hours}h after lost`
              : `${Math.abs(breakdown.time_gap_hours)}h before lost`}
          </span>
        )}
      </div>
    </div>
  );
}
