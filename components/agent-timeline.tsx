"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Bell,
  BrainCircuit,
  Clock,
  QrCode,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { AgentEventRecord } from "@/lib/types/domain";
import { formatRelativeTime } from "@/lib/utils";

function getAgentVisual(agentName: string, status: string) {
  if (status === "failed") {
    return {
      icon: XCircle,
      nodeClass:
        "border-red-400/50 bg-red-500/20 text-red-400 shadow-[0_0_16px_rgba(248,113,113,0.45)]",
    };
  }
  const lower = agentName.toLowerCase();
  if (lower.includes("intake") || lower.includes("embed")) {
    return {
      icon: Sparkles,
      nodeClass:
        "border-teal-400/50 bg-teal-500/20 text-teal-400 shadow-[0_0_16px_rgba(45,212,191,0.45)]",
    };
  }
  if (lower.includes("match")) {
    return {
      icon: BrainCircuit,
      nodeClass:
        "border-indigo-400/50 bg-indigo-500/20 text-indigo-400 shadow-[0_0_16px_rgba(129,140,248,0.45)]",
    };
  }
  if (lower.includes("verif") || lower.includes("admin")) {
    return {
      icon: ShieldCheck,
      nodeClass:
        "border-violet-400/50 bg-violet-500/20 text-violet-400 shadow-[0_0_16px_rgba(167,139,250,0.45)]",
    };
  }
  if (lower.includes("notif")) {
    return {
      icon: Bell,
      nodeClass:
        "border-cyan-400/50 bg-cyan-500/20 text-cyan-400 shadow-[0_0_16px_rgba(34,211,238,0.45)]",
    };
  }
  if (lower.includes("handover")) {
    return {
      icon: QrCode,
      nodeClass:
        "border-emerald-400/50 bg-emerald-500/20 text-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.45)]",
    };
  }
  return {
    icon: Activity,
    nodeClass:
      "border-teal-400/40 bg-teal-500/15 text-teal-400 shadow-[0_0_12px_rgba(45,212,191,0.3)]",
  };
}

export function AgentTimeline({ events }: { events: AgentEventRecord[] }) {
  const prefersReducedMotion = useReducedMotion();

  if (events.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
        <Activity className="mx-auto mb-2 h-7 w-7 text-teal-400/50" />
        No agent events logged yet.
      </div>
    );
  }

  return (
    <div className="relative pl-8">
      {/* Animated vertical gradient beam */}
      <motion.div
        aria-hidden="true"
        initial={prefersReducedMotion ? false : { scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        style={{ transformOrigin: "top" }}
        className="absolute bottom-2 left-3.5 top-2 w-0.5 bg-gradient-to-b from-teal-400 via-indigo-500 to-violet-500/30"
      />

      <ol className="space-y-4">
        {events.map((ev, idx) => {
          const isFailed = ev.status === "failed";
          const isDone = ev.status === "completed";
          const visual = getAgentVisual(ev.agent, ev.status);
          const Icon = visual.icon;

          return (
            <motion.li
              key={ev.id}
              initial={prefersReducedMotion ? false : { opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.28, delay: Math.min(idx * 0.04, 0.4) }}
              className="relative"
            >
              <span
                className={`absolute -left-8 top-3 flex h-7 w-7 items-center justify-center rounded-full border backdrop-blur-md ${visual.nodeClass}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </span>

              <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/45 p-4 backdrop-blur-sm transition hover:border-teal-400/35">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-heading text-sm font-semibold">
                      {ev.agent}
                    </span>
                    <Badge variant={isFailed ? "red" : isDone ? "emerald" : "indigo"}>
                      {ev.status}
                    </Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[var(--muted-foreground)]">
                    <Clock className="h-3 w-3" />
                    <span className="font-mono">{ev.duration_ms}ms</span>
                    <span>•</span>
                    <span>{formatRelativeTime(ev.created_at)}</span>
                  </div>
                </div>
                {ev.input_summary && (
                  <p className="mt-2 text-xs text-[var(--muted-foreground)]">
                    <span className="font-medium text-[var(--foreground)]">Input:</span>{" "}
                    {ev.input_summary}
                  </p>
                )}
                {ev.output_summary && (
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    <span className="font-medium text-[var(--foreground)]">Output:</span>{" "}
                    {ev.output_summary}
                  </p>
                )}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
