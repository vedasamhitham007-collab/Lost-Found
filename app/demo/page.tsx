"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  Database,
  Loader2,
  LogIn,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/toaster";
import { DEMO_USERS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";

export default function DemoPage() {
  const { toast } = useToast();
  const [seeding, setSeeding] = useState(false);
  const [signingIn, setSigningIn] = useState<string | null>(null);
  const [seedSummary, setSeedSummary] = useState<{
    itemsInserted: number;
    matchesCreated: number;
    embeddedCount: number;
  } | null>(null);

  const handleResetDemo = async () => {
    setSeeding(true);
    try {
      const res = await fetch("/api/demo/reset", { method: "POST" });
      const data = (await res.json()) as {
        itemsInserted?: number;
        matchesCreated?: number;
        embeddedCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Failed to seed demo data");
      setSeedSummary({
        itemsInserted: data.itemsInserted ?? 30,
        matchesCreated: data.matchesCreated ?? 0,
        embeddedCount: data.embeddedCount ?? 0,
      });
      toast({
        title: "Demo database reset & seeded!",
        description: `Inserted ${data.itemsInserted} items and surfaced ${data.matchesCreated} matches.`,
        variant: "success",
      });
    } catch (err) {
      toast({
        title: "Demo seed failed",
        description: err instanceof Error ? err.message : "Error",
        variant: "error",
      });
    } finally {
      setSeeding(false);
    }
  };

  const quickSignIn = async (
    roleKey: keyof typeof DEMO_USERS,
    redirectTo: string
  ) => {
    if (!isSupabaseConfigured()) {
      toast({
        title: "Supabase not configured",
        description: "Set NEXT_PUBLIC_SUPABASE_URL and anon key first.",
        variant: "error",
      });
      return;
    }
    setSigningIn(roleKey);
    try {
      const supabase = createClient();
      const creds = DEMO_USERS[roleKey];
      const { error } = await supabase.auth.signInWithPassword({
        email: creds.email,
        password: creds.password,
      });
      if (error) throw error;
      toast({ title: `Signed in as ${creds.displayName}`, variant: "success" });
      window.location.assign(redirectTo);
    } catch (err) {
      toast({
        title: "Sign-in failed",
        description:
          err instanceof Error
            ? `${err.message} (Run Demo Seed first so demo accounts are created.)`
            : "Error",
        variant: "error",
      });
    } finally {
      setSigningIn(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Badge variant="default">
        <Sparkles className="h-3.5 w-3.5" />
        Judge &amp; Demo Mode
      </Badge>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        ReFind Interactive Demo Console
      </h1>
      <p className="mt-1 text-sm text-[var(--muted-foreground)]">
        Reset the database to 30 realistic items across 5 campus zones (5 matching lost/found pairs + 1 brand-conflict near-miss pair), then sign in with one click to walk through the full end-to-end agentic flow.
      </p>

      <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card gradient>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Database className="h-4 w-4 text-teal-500" />
              1. Load / Reset Demo Dataset
            </CardTitle>
            <CardDescription>
              Clears previous items and reseeds 30 items, pre-computes 768-dim Gemini embeddings, and runs MatchingAgent.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button
              onClick={() => void handleResetDemo()}
              disabled={seeding}
              className="w-full"
            >
              {seeding ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Seeding 30 items &amp; embeddings...
                </>
              ) : (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Reset &amp; Seed 30 Demo Items
                </>
              )}
            </Button>

            {seedSummary && (
              <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  Loaded {seedSummary.itemsInserted} items ({seedSummary.embeddedCount} with vector embeddings) and surfaced {seedSummary.matchesCreated} AI matches.
                </span>
              </div>
            )}
          </CardContent>
        </Card>

        <Card gradient>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <LogIn className="h-4 w-4 text-indigo-500" />
              2. Demo Accounts (1-Click Sign-In)
            </CardTitle>
            <CardDescription>
              Test the owner claim flow, finder handover confirmation, or admin timeline.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            {(
              [
                { key: "owner", dest: "/dashboard", label: "Sign in as Lost Owner" },
                { key: "finder", dest: "/dashboard", label: "Sign in as Finder" },
                { key: "admin", dest: "/admin", label: "Sign in as Admin" },
              ] as const
            ).map((entry) => {
              const user = DEMO_USERS[entry.key];
              return (
                <div
                  key={entry.key}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border)] p-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold">{user.displayName}</p>
                    <p className="font-mono text-[11px] text-[var(--muted-foreground)]">
                      {user.email} / {user.password}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={signingIn !== null}
                    onClick={() => void quickSignIn(entry.key, entry.dest)}
                  >
                    {signingIn === entry.key ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : null}
                    {entry.label}
                  </Button>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle className="text-base">Suggested 2-Minute Judge Walkthrough</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-[var(--muted-foreground)]">
          <p>
            1. Open{" "}
            <Link href="/browse" className="font-medium text-teal-600 hover:underline">
              /browse
            </Link>{" "}
            and search <code>&ldquo;black leather wallet&rdquo;</code> — note that hidden details and exact storage desks stay concealed.
          </p>
          <p>
            2. Sign in as <strong>Demo Owner</strong>, open{" "}
            <Link href="/dashboard" className="font-medium text-teal-600 hover:underline">
              /dashboard
            </Link>
            , inspect the matched <em>iPhone 15 Pro</em> or <em>Black Leather Bifold Wallet</em> score breakdown, and click <strong>Claim &amp; Verify Ownership</strong>.
          </p>
          <p>
            3. Answer the 3 AI questions (e.g., golden retriever wallpaper / locker receipt #42) to unlock the 6-digit handover code, QR, and Realtime chat.
          </p>
          <p>
            4. Sign in as <strong>Demo Finder</strong>, open the handover link, enter the 6-digit code to resolve both items, then inspect{" "}
            <Link href="/admin" className="font-medium text-teal-600 hover:underline">
              /admin
            </Link>{" "}
            for the full Agent Activity timeline.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

