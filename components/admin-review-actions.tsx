"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/toaster";

export function AdminReviewActions({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const { toast } = useToast();
  const [busy, setBusy] = useState<"approve" | "reject" | null>(null);

  const handleDecision = async (decision: "approve" | "reject") => {
    setBusy(decision);
    try {
      const res = await fetch("/api/admin/manual-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sessionId, decision }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Action failed");
      toast({
        title:
          decision === "approve"
            ? "Claim approved & handover scheduled"
            : "Claim rejected",
        variant: "success",
      });
      router.refresh();
    } catch (err) {
      toast({
        title: "Review action failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="flex gap-2">
      <Button
        size="sm"
        disabled={busy !== null}
        onClick={() => void handleDecision("approve")}
      >
        {busy === "approve" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <CheckCircle2 className="h-3.5 w-3.5" />
        )}
        Approve Claim
      </Button>
      <Button
        size="sm"
        variant="destructive"
        disabled={busy !== null}
        onClick={() => void handleDecision("reject")}
      >
        {busy === "reject" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <XCircle className="h-3.5 w-3.5" />
        )}
        Reject
      </Button>
    </div>
  );
}

