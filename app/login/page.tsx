"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Mail, Sparkles, Lock, AlertCircle, CheckCircle2, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { DEMO_USERS } from "@/lib/constants";

function getProtectedPageLabel(nextPath: string | null): string | null {
  if (!nextPath) return null;
  if (nextPath.startsWith("/report/lost")) return "Report a Lost Item";
  if (nextPath.startsWith("/report/found")) return "Report a Found Item";
  if (nextPath.startsWith("/dashboard")) return "your Dashboard";
  if (nextPath.startsWith("/admin")) return "the Admin Console";
  if (nextPath.startsWith("/claim")) return "Ownership Verification";
  if (nextPath.startsWith("/handover")) return "Handover & Chat";
  return null;
}

function LoginForm() {
  const searchParams = useSearchParams();
  const rawNext = searchParams.get("next");
  const nextPath = rawNext ?? "/dashboard";
  const protectedLabel = getProtectedPageLabel(rawNext);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"magic" | "password">("magic");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const urlError = searchParams.get("error");
  const urlMessage = searchParams.get("message");
  const initialError = urlMessage
    ? urlMessage
    : urlError === "auth" || urlError === "auth_callback_failed"
      ? "Google or email authentication failed. Please verify your account and try again."
      : null;
  const [error, setError] = useState<string | null>(initialError);

  useEffect(() => {
    if (urlError || urlMessage) {
      console.log(
        "Supabase auth redirect error:",
        urlMessage ?? urlError ?? "unknown_error"
      );
    }
  }, [urlError, urlMessage]);

  const configured = isSupabaseConfigured();

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured) {
      setError("Supabase env vars are not configured yet.");
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const supabase = createClient();
      const origin = window.location.origin;
      const { error: authError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      });
      if (authError) throw authError;
      setMessage("Magic link sent! Check your inbox to finish signing in.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send magic link");
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSignIn = async (
    e?: React.FormEvent,
    overrideEmail?: string,
    overridePassword?: string
  ) => {
    if (e) e.preventDefault();
    if (!configured) {
      setError("Supabase env vars are not configured yet.");
      return;
    }
    setLoading(true);
    setError(null);
    setMessage(null);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: (overrideEmail ?? email).trim(),
        password: overridePassword ?? password,
      });
      if (authError) throw authError;
      const target = nextPath.startsWith("/") ? nextPath : "/dashboard";
      window.location.assign(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign-in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!configured) {
      const msg = "Supabase env vars are not configured yet.";
      console.log("Supabase Google OAuth error:", msg);
      setError(msg);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      if (nextPath && nextPath.startsWith("/")) {
        document.cookie = `refind_auth_next=${encodeURIComponent(nextPath)}; path=/; max-age=600; samesite=lax`;
      }
      const { error: authError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (authError) {
        console.log("Supabase Google OAuth error:", authError.message);
        throw authError;
      }
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : "Google sign-in failed";
      console.log("Supabase Google OAuth error:", errMsg);
      setError(errMsg);
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-10rem)] max-w-md items-center px-4 py-12">
      <Card gradient className="w-full">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-500 to-indigo-600 text-white">
            <Sparkles className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl">Sign in to ReFind</CardTitle>
          <CardDescription>
            Report lost or found items, verify ownership, and coordinate safe handovers.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!configured && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
              Supabase environment variables are not set yet. Configure <code>.env.local</code> to enable live sign-in.
            </div>
          )}

          {protectedLabel && !error && (
            <div className="flex items-start gap-2 rounded-xl border border-teal-400/35 bg-teal-500/10 p-3 text-xs text-teal-800 dark:text-teal-200">
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Please sign in (or click a <strong>Demo</strong> account below) to open{" "}
                <strong>{protectedLabel}</strong>. You will be taken there automatically.
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {message && (
            <div className="flex items-start gap-2 rounded-xl border border-teal-500/30 bg-teal-500/10 p-3 text-xs text-teal-800 dark:text-teal-200">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          <Button
            type="button"
            variant="outline"
            className="w-full font-medium"
            onClick={handleGoogleSignIn}
            disabled={loading || !configured}
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                fill="#4285F4"
              />
              <path
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                fill="#34A853"
              />
              <path
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                fill="#FBBC05"
              />
              <path
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                fill="#EA4335"
              />
            </svg>
            Continue with Google
          </Button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--border)]" />
            <span className="mx-3 shrink text-xs text-[var(--muted-foreground)]">
              or with email
            </span>
            <div className="flex-grow border-t border-[var(--border)]" />
          </div>

          <div className="grid grid-cols-2 gap-2 rounded-lg bg-[var(--muted)] p-1 text-xs">
            <button
              type="button"
              onClick={() => setMode("magic")}
              className={`rounded-md py-1.5 font-medium transition-colors cursor-pointer ${
                mode === "magic"
                  ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              Magic Link
            </button>
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`rounded-md py-1.5 font-medium transition-colors cursor-pointer ${
                mode === "password"
                  ? "bg-[var(--card)] text-[var(--foreground)] shadow-sm"
                  : "text-[var(--muted-foreground)]"
              }`}
            >
              Email &amp; Password
            </button>
          </div>

          {mode === "magic" ? (
            <form onSubmit={handleMagicLink} className="space-y-3">
              <div>
                <label htmlFor="magic-email" className="mb-1.5 block text-xs font-medium">
                  Email address
                </label>
                <Input
                  id="magic-email"
                  type="email"
                  required
                  placeholder="you@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading || !configured}>
                <Mail className="h-4 w-4" />
                {loading ? "Sending link..." : "Send magic link"}
              </Button>
            </form>
          ) : (
            <form onSubmit={(e) => void handlePasswordSignIn(e)} className="space-y-3">
              <div>
                <label htmlFor="pw-email" className="mb-1.5 block text-xs font-medium">
                  Email address
                </label>
                <Input
                  id="pw-email"
                  type="email"
                  required
                  placeholder="alex.owner@refind.demo"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="pw-input" className="mb-1.5 block text-xs font-medium">
                  Password
                </label>
                <Input
                  id="pw-input"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full" disabled={loading || !configured}>
                <Lock className="h-4 w-4" />
                {loading ? "Signing in..." : "Sign in"}
              </Button>
            </form>
          )}

          <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/50 p-3">
            <p className="text-xs font-medium text-[var(--foreground)]">
              Hackathon Judge Quick Sign-In (after seeding)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={loading || !configured}
                onClick={() =>
                  void handlePasswordSignIn(
                    undefined,
                    DEMO_USERS.owner.email,
                    DEMO_USERS.owner.password
                  )
                }
              >
                Demo Owner
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={loading || !configured}
                onClick={() =>
                  void handlePasswordSignIn(
                    undefined,
                    DEMO_USERS.finder.email,
                    DEMO_USERS.finder.password
                  )
                }
              >
                Demo Finder
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-[var(--muted-foreground)]">
          Loading sign-in...
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}

