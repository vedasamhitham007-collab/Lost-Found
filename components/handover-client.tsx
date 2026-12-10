"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import {
  CheckCircle2,
  Clock,
  KeyRound,
  Loader2,
  MapPin,
  MessageSquare,
  QrCode,
  Send,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/toaster";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import type { HandoverRecord, MessageRecord } from "@/lib/types/domain";
import { formatDateTime } from "@/lib/utils";

interface HandoverClientProps {
  matchId: string;
  currentUserId: string;
  isClaimant: boolean;
  isFinder: boolean;
  itemTitle: string;
  storageLocation: string | null;
  handover: HandoverRecord;
  claimantCode: string | null;
  claimantQrDataUrl: string | null;
  initialMessages: MessageRecord[];
  participantNames: Record<string, string>;
}

export function HandoverClient({
  matchId,
  currentUserId,
  isClaimant,
  isFinder,
  itemTitle,
  storageLocation,
  handover: initialHandover,
  claimantCode,
  claimantQrDataUrl,
  initialMessages,
  participantNames,
}: HandoverClientProps) {
  const router = useRouter();
  const { toast } = useToast();
  const prefersReducedMotion = useReducedMotion();

  const [handover, setHandover] = useState<HandoverRecord>(initialHandover);
  const [messages, setMessages] = useState<MessageRecord[]>(initialMessages);
  const [messageText, setMessageText] = useState("");
  const [sending, setSending] = useState(false);

  const [confirmCode, setConfirmCode] = useState("");
  const [confirming, setConfirming] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`handover-chat-${matchId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `match_id=eq.${matchId}`,
        },
        (payload) => {
          const incoming = payload.new as MessageRecord;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [matchId]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || !isSupabaseConfigured()) return;
    setSending(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from("messages")
        .insert({
          match_id: matchId,
          sender_id: currentUserId,
          body: trimmed,
        })
        .select("*")
        .single();

      if (error) throw error;
      if (data) {
        const saved = data as MessageRecord;
        setMessages((prev) =>
          prev.some((m) => m.id === saved.id) ? prev : [...prev, saved]
        );
      }
      setMessageText("");
    } catch (err) {
      toast({
        title: "Failed to send message",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setSending(false);
    }
  };

  const handleConfirmHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (confirmCode.trim().length < 6) return;
    setConfirming(true);
    try {
      const res = await fetch(`/api/handover/${matchId}/confirm`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: confirmCode.trim() }),
      });
      const data = (await res.json()) as {
        handover?: HandoverRecord;
        error?: string;
      };
      if (!res.ok || !data.handover) {
        throw new Error(data.error ?? "Invalid handover code");
      }
      setHandover(data.handover);
      toast({
        title: "Handover confirmed! Case marked Resolved.",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Confirmation failed",
        description: err instanceof Error ? err.message : "Check code and retry",
        variant: "error",
      });
    } finally {
      setConfirming(false);
    }
  };

  const isCompleted = handover.status === "completed";

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant={isCompleted ? "emerald" : "indigo"}>
              {isCompleted ? "Resolved & Returned" : "Handover Scheduled"}
            </Badge>
            <Badge variant="outline">
              {isClaimant ? "Verified Owner" : isFinder ? "Finder" : "Participant"}
            </Badge>
          </div>
          <h1 className="mt-2 font-heading text-2xl font-bold tracking-tight">
            Handover Coordination: {itemTitle}
          </h1>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Left: Pickup Plan & Floating 3D Handover Code */}
        <div className="space-y-6 lg:col-span-2">
          <Card gradient>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <ShieldCheck className="h-4 w-4 text-teal-400" />
                Verified Pickup Details
              </CardTitle>
              <CardDescription>
                Unlocked after passing ownership verification.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
                <div>
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">
                    Pickup Location
                  </p>
                  <p className="font-medium">{handover.pickup_location}</p>
                  {storageLocation && (
                    <p className="mt-0.5 text-xs text-[var(--muted-foreground)]">
                      Stored at: {storageLocation}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-400" />
                <div>
                  <p className="text-xs font-medium text-[var(--muted-foreground)]">
                    Suggested Window
                  </p>
                  <p className="font-medium">{handover.pickup_window}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          {isCompleted ? (
            <Card className="border-emerald-400/40 bg-emerald-500/10">
              <CardContent className="p-6 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-400" />
                <h3 className="mt-3 font-heading text-lg font-semibold">Case Resolved!</h3>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  Handover was confirmed{" "}
                  {handover.completed_at
                    ? formatDateTime(handover.completed_at)
                    : "successfully"}
                  . Both lost and found reports are closed.
                </p>
              </CardContent>
            </Card>
          ) : (
            <>
              {isClaimant && claimantCode && (
                <div style={{ perspective: "1000px" }}>
                  <motion.div
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : {
                            rotateY: [-4, 4, -4],
                            rotateX: [2, -2, 2],
                            y: [0, -5, 0],
                          }
                    }
                    transition={{
                      duration: 7,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    style={{ transformStyle: "preserve-3d" }}
                    className="glass-card gradient-border relative overflow-hidden p-6 shadow-[0_24px_60px_-15px_rgba(45,212,191,0.35)]"
                  >
                    {/* Diagonal shine sweep */}
                    <div
                      aria-hidden="true"
                      className="shine-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/15 to-transparent"
                    />
                    <div className="relative z-10 flex flex-col items-center space-y-4 text-center">
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <QrCode className="h-4 w-4 text-teal-400" />
                        <span>One-Time Handover Pass</span>
                      </div>
                      <p className="text-xs text-[var(--muted-foreground)]">
                        Present this QR or 6-digit code to the finder at pickup.
                      </p>
                      {claimantQrDataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={claimantQrDataUrl}
                          alt="Handover confirmation QR code"
                          className="h-44 w-44 rounded-2xl border border-teal-400/30 bg-white p-2.5 shadow-lg"
                        />
                      )}
                      <div className="rounded-2xl border border-teal-400/35 bg-gradient-to-r from-teal-500/15 to-indigo-500/15 px-6 py-3 font-mono text-3xl font-bold tracking-[0.28em] text-[var(--foreground)]">
                        {claimantCode}
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}

              {isFinder && (
                <Card gradient>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <KeyRound className="h-4 w-4 text-indigo-400" />
                      Confirm Handover
                    </CardTitle>
                    <CardDescription>
                      Enter the 6-digit code shown by the owner (or paste scanned QR text) to mark this case Resolved.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <form onSubmit={handleConfirmHandover} className="space-y-3">
                      <Input
                        placeholder="6-digit code (e.g. 482910)"
                        value={confirmCode}
                        onChange={(e) => setConfirmCode(e.target.value)}
                        className="text-center font-mono text-lg tracking-widest"
                      />
                      <Button
                        type="submit"
                        className="w-full"
                        disabled={confirming || confirmCode.trim().length < 6}
                      >
                        {confirming ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4" />
                        )}
                        Confirm Handover &amp; Resolve
                      </Button>
                    </form>
                  </CardContent>
                </Card>
              )}
            </>
          )}
        </div>

        {/* Right: Realtime In-App Chat */}
        <Card gradient className="flex h-[540px] flex-col lg:col-span-3">
          <CardHeader className="border-b border-[var(--border)] py-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquare className="h-4 w-4 text-teal-400" />
              Private Handover Chat
            </CardTitle>
            <CardDescription>
              Real-time messaging without exposing personal email or phone numbers.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-1 flex-col overflow-hidden p-0">
            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-xs text-[var(--muted-foreground)]">
                  <MessageSquare className="mb-2 h-8 w-8 text-teal-400/50" />
                  No messages yet. Say hello and coordinate pickup timing!
                </div>
              ) : (
                messages.map((msg) => {
                  const mine = msg.sender_id === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${mine ? "items-end" : "items-start"}`}
                    >
                      <span className="mb-1 text-[10px] text-[var(--muted-foreground)]">
                        {mine
                          ? "You"
                          : participantNames[msg.sender_id] ?? "Participant"}{" "}
                        • {formatDateTime(msg.created_at)}
                      </span>
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                          mine
                            ? "bg-gradient-to-r from-teal-500 to-cyan-500 text-slate-950 font-medium"
                            : "border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)]"
                        }`}
                      >
                        {msg.body}
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleSendMessage}
              className="flex items-center gap-2 border-t border-[var(--border)] p-3"
            >
              <Input
                placeholder="Coordinate pickup time or desk..."
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                disabled={sending}
              />
              <Button
                type="submit"
                size="icon"
                disabled={sending || !messageText.trim()}
                aria-label="Send message"
              >
                {sending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
