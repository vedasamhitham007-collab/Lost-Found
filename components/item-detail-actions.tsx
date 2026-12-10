"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/toaster";

export function RetryAndRematchButtons({
  itemId,
  showRetryAnalysis,
}: {
  itemId: string;
  showRetryAnalysis: boolean;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<"retry" | "rematch" | null>(null);

  const handleRetry = async () => {
    setBusy("retry");
    try {
      const res = await fetch(`/api/items/${itemId}/retry-analysis`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; matchesCreated?: number };
      if (!res.ok) throw new Error(data.error ?? "Retry failed");
      toast({
        title: "AI analysis re-run complete",
        description: `Found ${data.matchesCreated ?? 0} match(es).`,
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Retry failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  const handleRematch = async () => {
    setBusy("rematch");
    try {
      const res = await fetch(`/api/items/${itemId}/rematch`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string; surfacedCount?: number };
      if (!res.ok) throw new Error(data.error ?? "Rematch failed");
      toast({
        title: "MatchingAgent complete",
        description: `Surfaced ${data.surfacedCount ?? 0} candidate match(es).`,
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Rematch failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      {showRetryAnalysis && (
        <Button
          size="sm"
          variant="outline"
          disabled={busy !== null}
          onClick={() => void handleRetry()}
        >
          {busy === "retry" ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          Retry AI Analysis
        </Button>
      )}
      <Button
        size="sm"
        variant="secondary"
        disabled={busy !== null}
        onClick={() => void handleRematch()}
      >
        {busy === "rematch" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <RefreshCw className="h-3.5 w-3.5" />
        )}
        Run MatchingAgent
      </Button>
    </div>
  );
}

export function ClarificationForm({ itemId }: { itemId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim().length < 3) return;
    setSubmitting(true);
    try {
      const res = await fetch(`/api/items/${itemId}/clarify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ additionalDetails: text.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Failed to submit details");
      toast({
        title: "Details updated & re-analyzed",
        variant: "success",
      });
      setText("");
      router.refresh();
    } catch (err) {
      toast({
        title: "Failed to save clarification",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mt-3 space-y-2">
      <Textarea
        rows={2}
        placeholder="Reply with brand, color, markings, or contents..."
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      <Button type="submit" size="sm" disabled={submitting || text.trim().length < 3}>
        {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
        Submit Clarification
      </Button>
    </form>
  );
}

export function ClaimMatchButton({ matchId }: { matchId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);

  const handleClaim = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/matches/${matchId}/claim`, {
        method: "POST",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to start verification");
      router.push(`/claim/${matchId}`);
      router.refresh();
    } catch (err) {
      toast({
        title: "Cannot start verification",
        description: err instanceof Error ? err.message : "Please sign in first",
        variant: "error",
      });
      setLoading(false);
    }
  };

  return (
    <Button onClick={() => void handleClaim()} disabled={loading}>
      {loading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <ShieldCheck className="h-4 w-4" />
      )}
      Claim &amp; Verify Ownership
    </Button>
  );
}

