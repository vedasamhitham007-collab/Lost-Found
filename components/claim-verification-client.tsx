"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/toaster";
import type { VerificationSessionRecord } from "@/lib/types/domain";

interface ClaimVerificationClientProps {
  matchId: string;
  foundItemTitle: string;
  foundItemZone: string;
  matchScore: number;
  initialSession: VerificationSessionRecord | null;
}

export function ClaimVerificationClient({
  matchId,
  foundItemTitle,
  foundItemZone,
  matchScore,
  initialSession,
}: ClaimVerificationClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [session, setSession] = useState<VerificationSessionRecord | null>(
    initialSession
  );
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [activeIndex, setActiveIndex] = useState(0);
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const celebratedSessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (
      session?.result === "passed" &&
      session.id !== celebratedSessionIdRef.current &&
      !prefersReducedMotion
    ) {
      celebratedSessionIdRef.current = session.id;
      void confetti({
        particleCount: 95,
        spread: 75,
        origin: { y: 0.62 },
        colors: ["#2dd4bf", "#6366f1", "#a78bfa", "#38bdf8"],
      });
    }
  }, [session?.result, session?.id, prefersReducedMotion]);

  const startOrRetrySession = async () => {
    setStarting(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/claim`, {
        method: "POST",
      });
      const data = (await res.json()) as {
        session?: VerificationSessionRecord;
        error?: string;
      };
      if (!res.ok || !data.session) {
        throw new Error(data.error ?? "Unable to generate verification questions");
      }
      setSession(data.session);
      setAnswers({});
      setActiveIndex(0);
      router.refresh();
    } catch (err) {
      toast({
        title: "Cannot start verification",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setStarting(false);
    }
  };

  const handleSubmitAnswers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;

    const payload = session.questions.map((q) => ({
      question_id: q.id,
      answer: (answers[q.id] ?? "").trim(),
    }));

    const firstEmptyIdx = payload.findIndex((a) => !a.answer);
    if (firstEmptyIdx !== -1) {
      setActiveIndex(firstEmptyIdx);
      toast({
        title: `Please answer Question ${firstEmptyIdx + 1} before submitting`,
        variant: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/verification/${session.id}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers: payload }),
      });
      const data = (await res.json()) as {
        session?: VerificationSessionRecord;
        passed?: boolean;
        canRetry?: boolean;
        error?: string;
      };
      if (!res.ok || !data.session) {
        throw new Error(data.error ?? "Failed to judge answers");
      }
      setSession(data.session);
      toast({
        title: data.passed
          ? "Ownership verified!"
          : data.canRetry
            ? "Verification did not pass — 1 retry available"
            : "Flagged for manual review",
        variant: data.passed ? "success" : "error",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Verification error",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const answeredCount = session
    ? session.questions.filter((q) => (answers[q.id] ?? "").trim().length > 0).length
    : 0;
  const progressPercent = session
    ? session.result === "pending"
      ? Math.round((answeredCount / session.questions.length) * 100)
      : 100
    : 0;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
      <Card gradient className="mb-6">
        <CardContent className="flex items-center justify-between gap-4 p-5">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="indigo">Match Score {Math.round(matchScore)}%</Badge>
              <Badge variant="muted">{foundItemZone}</Badge>
            </div>
            <h1 className="mt-2 font-heading text-xl font-bold">
              Ownership Verification: {foundItemTitle}
            </h1>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Answer 3 AI-generated questions derived from private details. Storage location &amp; chat unlock immediately upon passing.
            </p>
          </div>
          <div className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-500/15 text-teal-400 sm:flex">
            <ShieldCheck className="h-6 w-6" />
          </div>
        </CardContent>
      </Card>

      {!session && (
        <Card gradient>
          <CardHeader>
            <CardTitle>Ready to verify ownership?</CardTitle>
            <CardDescription>
              VerificationAgent will generate 3 questions only the real owner can answer. You get up to 2 attempts.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => void startOrRetrySession()} disabled={starting}>
              {starting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ShieldCheck className="h-4 w-4" />
              )}
              Generate Verification Questions
            </Button>
          </CardContent>
        </Card>
      )}

      {session && (
        <Card gradient>
          <CardHeader>
            <div className="flex items-center justify-between">
              <Badge variant="outline">Attempt {session.attempt_no} of 2</Badge>
              <Badge
                variant={
                  session.result === "passed"
                    ? "emerald"
                    : session.result === "failed"
                      ? "amber"
                      : session.result === "manual_review"
                        ? "red"
                        : "indigo"
                }
              >
                {session.result.replace("_", " ")}
              </Badge>
            </div>
            <Progress value={progressPercent} className="mt-3" />
          </CardHeader>

          <CardContent className="space-y-5">
            {session.result === "pending" && (
              <form onSubmit={handleSubmitAnswers} className="space-y-6">
                {/* Question step pills */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex gap-2">
                    {session.questions.map((q, idx) => {
                      const hasAns = (answers[q.id] ?? "").trim().length > 0;
                      const active = idx === activeIndex;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setActiveIndex(idx)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition cursor-pointer ${
                            active
                              ? "bg-gradient-to-r from-teal-500 to-indigo-500 text-white shadow-sm"
                              : hasAns
                                ? "border border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200"
                                : "border border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)]"
                          }`}
                        >
                          Q{idx + 1}
                        </button>
                      );
                    })}
                  </div>
                  <span className="text-xs text-[var(--muted-foreground)]">
                    Card {activeIndex + 1} of {session.questions.length}
                  </span>
                </div>

                {/* 3D Stacked Deck */}
                <div
                  className="relative min-h-[250px]"
                  style={{ perspective: "1150px" }}
                >
                  {/* Peeking background cards */}
                  {session.questions.map((q, idx) => {
                    if (idx <= activeIndex) return null;
                    const offset = idx - activeIndex;
                    return (
                      <div
                        key={`peek-${q.id}`}
                        aria-hidden="true"
                        className="glass-card pointer-events-none absolute inset-x-0 top-0 h-[230px]"
                        style={{
                          zIndex: 20 - offset,
                          transform: `translateY(${offset * 14}px) scale(${1 - offset * 0.045})`,
                          opacity: Math.max(0.35, 1 - offset * 0.25),
                        }}
                      />
                    );
                  })}

                  <AnimatePresence mode="wait">
                    {session.questions[activeIndex] && (
                      <motion.div
                        key={session.questions[activeIndex].id}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { opacity: 0, x: 40, rotateY: 8, scale: 0.96 }
                        }
                        animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { opacity: 0, x: -70, rotateZ: -3, scale: 0.95 }
                        }
                        transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                        className="glass-card gradient-border relative z-30 p-5"
                      >
                        <div className="mb-3 flex items-center justify-between">
                          <Badge variant="default">
                            <Sparkles className="h-3 w-3" />
                            Question {activeIndex + 1}
                          </Badge>
                          {session.questions[activeIndex].focus_area && (
                            <span className="font-mono text-[11px] text-[var(--muted-foreground)]">
                              {session.questions[activeIndex].focus_area}
                            </span>
                          )}
                        </div>
                        <label
                          htmlFor={`answer-${session.questions[activeIndex].id}`}
                          className="block font-heading text-base font-medium leading-snug"
                        >
                          {session.questions[activeIndex].prompt}
                        </label>
                        <Textarea
                          id={`answer-${session.questions[activeIndex].id}`}
                          rows={3}
                          className="mt-3"
                          placeholder="Type your specific answer..."
                          value={answers[session.questions[activeIndex].id] ?? ""}
                          onChange={(e) => {
                            const qId = session.questions[activeIndex]!.id;
                            setAnswers((prev) => ({ ...prev, [qId]: e.target.value }));
                          }}
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                  <span className="flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                    <Lock className="h-3.5 w-3.5 text-teal-400" />
                    Judged server-side without revealing hidden details
                  </span>
                  <div className="flex items-center gap-2">
                    {activeIndex > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        Back
                      </Button>
                    )}
                    {activeIndex < session.questions.length - 1 ? (
                      <Button
                        type="button"
                        onClick={() =>
                          setActiveIndex((i) =>
                            Math.min(session.questions.length - 1, i + 1)
                          )
                        }
                      >
                        Next Question
                        <ArrowRight className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button type="submit" disabled={submitting}>
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Judging Answers...
                          </>
                        ) : (
                          "Submit All 3 Answers"
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              </form>
            )}

            {session.result !== "pending" && session.judgments && (
              <div className="space-y-3">
                {session.questions.map((q, idx) => {
                  const judgment = session.judgments?.find(
                    (j) => j.question_id === q.id
                  );
                  return (
                    <div
                      key={q.id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/40 p-4 text-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-medium">
                          {idx + 1}. {q.prompt}
                        </p>
                        {judgment && (
                          <Badge
                            variant={
                              judgment.verdict === "correct"
                                ? "emerald"
                                : judgment.verdict === "partial"
                                  ? "amber"
                                  : "red"
                            }
                          >
                            {judgment.verdict} ({Math.round(judgment.confidence * 100)}%)
                          </Badge>
                        )}
                      </div>
                      {judgment?.reason && (
                        <p className="mt-1.5 text-xs text-[var(--muted-foreground)]">
                          {judgment.reason}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {session.result === "passed" && (
              <motion.div
                initial={prefersReducedMotion ? false : { scale: 0.94, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ type: "spring", stiffness: 200, damping: 18 }}
                className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-5"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                  <div className="flex-1">
                    <h3 className="font-heading font-semibold text-emerald-800 dark:text-emerald-200">
                      Ownership Verified!
                    </h3>
                    <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
                      HandoverAgent has scheduled your pickup and opened private in-app chat with the finder.
                    </p>
                    <div className="mt-3">
                      <Link href={`/handover/${matchId}`}>
                        <Button size="sm">Proceed to Handover &amp; Chat</Button>
                      </Link>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {session.result === "failed" && session.attempt_no < 2 && (
              <motion.div
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { x: [0, -10, 10, -6, 6, 0] }
                }
                transition={{ duration: 0.45 }}
                className="rounded-2xl border border-amber-400/40 bg-amber-500/15 p-5"
              >
                <div className="flex items-start gap-3">
                  <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div className="flex-1">
                    <h3 className="font-heading font-semibold">
                      Attempt 1 did not meet threshold
                    </h3>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      You have 1 retry remaining with a fresh set of questions.
                    </p>
                    <Button
                      size="sm"
                      className="mt-3"
                      onClick={() => void startOrRetrySession()}
                      disabled={starting}
                    >
                      {starting ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Retry with New Questions
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}

            {session.result === "manual_review" && (
              <motion.div
                animate={
                  prefersReducedMotion
                    ? undefined
                    : { x: [0, -10, 10, -6, 6, 0] }
                }
                transition={{ duration: 0.45 }}
                className="rounded-2xl border border-red-400/40 bg-red-500/15 p-5"
              >
                <div className="flex items-start gap-3">
                  <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                  <div>
                    <h3 className="font-heading font-semibold text-red-800 dark:text-red-200">
                      Claim Locked for Manual Review
                    </h3>
                    <p className="mt-1 text-xs text-red-700 dark:text-red-300">
                      Both automated verification attempts did not pass. A campus administrator will review this match from the Admin queue.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
