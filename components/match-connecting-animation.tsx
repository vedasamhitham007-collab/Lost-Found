"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Link2, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface MatchConnectingAnimationProps {
  sourceTitle: string;
  sourceType: "lost" | "found";
  targetTitle: string;
  targetType: "lost" | "found";
  score: number;
}

export function MatchConnectingAnimation({
  sourceTitle,
  sourceType,
  targetTitle,
  targetType,
  score,
}: MatchConnectingAnimationProps) {
  const prefersReducedMotion = useReducedMotion();

  return (
    <div
      className="glass-card gradient-border relative mb-5 overflow-hidden p-4"
      style={{ perspective: "900px" }}
    >
      <div className="mb-3 flex items-center justify-between text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-teal-500 dark:text-teal-300">
          <Sparkles className="h-3.5 w-3.5" />
          AI Match Link Locked
        </span>
        <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
          Top pair: {Math.round(score)}% confidence
        </span>
      </div>

      <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-7">
        <motion.div
          initial={
            prefersReducedMotion
              ? false
              : { x: -34, opacity: 0.4, rotateY: 16, scale: 0.95 }
          }
          animate={{ x: 0, opacity: 1, rotateY: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 180, damping: 20 }}
          className="rounded-xl border border-teal-400/30 bg-teal-500/10 p-3 sm:col-span-3"
        >
          <Badge variant={sourceType === "lost" ? "default" : "indigo"}>
            {sourceType.toUpperCase()}
          </Badge>
          <p className="mt-1.5 line-clamp-1 text-xs font-semibold">{sourceTitle}</p>
        </motion.div>

        <div className="flex items-center justify-center sm:col-span-1">
          <motion.div
            initial={prefersReducedMotion ? false : { scale: 0.6, opacity: 0 }}
            animate={{ scale: [1, 1.12, 1], opacity: 1 }}
            transition={{ duration: 0.9, delay: 0.15 }}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-teal-400/50 bg-gradient-to-br from-teal-400/25 to-indigo-500/25 shadow-[0_0_22px_rgba(45,212,191,0.5)]"
          >
            <Link2 className="h-4 w-4 text-teal-400" />
          </motion.div>
        </div>

        <motion.div
          initial={
            prefersReducedMotion
              ? false
              : { x: 34, opacity: 0.4, rotateY: -16, scale: 0.95 }
          }
          animate={{ x: 0, opacity: 1, rotateY: 0, scale: 1 }}
          transition={{ type: "spring", stiffness: 180, damping: 20 }}
          className="rounded-xl border border-indigo-400/30 bg-indigo-500/10 p-3 sm:col-span-3"
        >
          <Badge variant={targetType === "lost" ? "default" : "indigo"}>
            {targetType.toUpperCase()}
          </Badge>
          <p className="mt-1.5 line-clamp-1 text-xs font-semibold">{targetTitle}</p>
        </motion.div>
      </div>
    </div>
  );
}

