import Link from "next/link";
import { Shield } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/server";
import type {
  AgentEventRecord,
  ItemRecord,
  VerificationSessionRecord,
} from "@/lib/types/domain";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TiltCard } from "@/components/ui/tilt-card";
import { AgentTimeline } from "@/components/agent-timeline";
import { AdminReviewActions } from "@/components/admin-review-actions";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requireAdmin("/admin");
  const admin = createAdminClient();

  let items: ItemRecord[] = [];
  let reviewSessions: VerificationSessionRecord[] = [];
  let events: AgentEventRecord[] = [];

  if (admin) {
    const [{ data: allItems }, { data: manualRows }, { data: agentRows }] =
      await Promise.all([
        admin
          .from("items")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(60),
        admin
          .from("verification_sessions")
          .select("*")
          .eq("result", "manual_review")
          .order("created_at", { ascending: false }),
        admin
          .from("agent_events")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
      ]);

    items = (allItems ?? []) as ItemRecord[];
    reviewSessions = (manualRows ?? []) as VerificationSessionRecord[];
    events = (agentRows ?? []) as AgentEventRecord[];
  }

  const resolvedCount = items.filter((i) => i.status === "resolved").length;
  const openCount = items.filter((i) => i.status === "open").length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Badge variant="indigo">
            <Shield className="h-3.5 w-3.5" />
            Admin Console
          </Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Operations &amp; Agent Activity
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Review escalated verification claims, inspect all campus reports, and audit every agent execution.
          </p>
        </div>
        <Link
          href="/demo"
          className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium hover:bg-[var(--muted)]"
        >
          Manage Demo Seed Data →
        </Link>
      </div>

      {/* Metrics */}
      <div className="mb-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <TiltCard gradient>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Total Reports</p>
            <p className="mt-1 font-heading text-2xl font-bold">{items.length}</p>
          </CardContent>
        </TiltCard>
        <TiltCard gradient>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Open Cases</p>
            <p className="mt-1 font-heading text-2xl font-bold text-teal-500 dark:text-teal-300">
              {openCount}
            </p>
          </CardContent>
        </TiltCard>
        <TiltCard gradient>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Resolved Items</p>
            <p className="mt-1 font-heading text-2xl font-bold text-emerald-500 dark:text-emerald-300">
              {resolvedCount}
            </p>
          </CardContent>
        </TiltCard>
        <TiltCard gradient>
          <CardContent className="p-4">
            <p className="text-xs text-[var(--muted-foreground)]">Manual Review Queue</p>
            <p className="mt-1 font-heading text-2xl font-bold text-amber-500 dark:text-amber-300">
              {reviewSessions.length}
            </p>
          </CardContent>
        </TiltCard>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Manual Review Queue */}
        <Card>
          <CardHeader>
            <CardTitle>Manual Review Queue</CardTitle>
            <CardDescription>
              Claims locked after 2 failed automated verification attempts.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {reviewSessions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                No claims currently require manual review.
              </div>
            ) : (
              reviewSessions.map((session) => (
                <div
                  key={session.id}
                  className="space-y-3 rounded-xl border border-[var(--border)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-[var(--muted-foreground)]">
                      Match {session.match_id.slice(0, 8)} • Attempt {session.attempt_no}
                    </span>
                    <Badge variant="red">manual review</Badge>
                  </div>
                  <div className="space-y-2 text-xs">
                    {session.questions.map((q) => {
                      const ans =
                        session.answers?.find((a) => a.question_id === q.id)?.answer ??
                        "—";
                      const j = session.judgments?.find(
                        (item) => item.question_id === q.id
                      );
                      return (
                        <div key={q.id} className="rounded-lg bg-[var(--muted)]/50 p-2.5">
                          <p className="font-medium">{q.prompt}</p>
                          <p className="mt-1 text-[var(--muted-foreground)]">
                            Claimant: &ldquo;{ans}&rdquo;
                          </p>
                          {j && (
                            <p className="mt-0.5 text-[11px] text-amber-700 dark:text-amber-300">
                              AI: {j.verdict} ({Math.round(j.confidence * 100)}%) — {j.reason}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <AdminReviewActions sessionId={session.id} />
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Agent Activity Timeline */}
        <Card>
          <CardHeader>
            <CardTitle>Global Agent Activity Timeline</CardTitle>
            <CardDescription>
              Latest 50 events across IntakeAgent, MatchingAgent, VerificationAgent, NotificationAgent, and HandoverAgent.
            </CardDescription>
          </CardHeader>
          <CardContent className="max-h-[540px] overflow-y-auto">
            <AgentTimeline events={events} />
          </CardContent>
        </Card>
      </div>

      {/* All Items Table */}
      <Card className="mt-8">
        <CardHeader>
          <CardTitle>All Reported Items</CardTitle>
          <CardDescription>Most recent 60 lost &amp; found submissions.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                  <th className="py-2 pr-4 font-medium">Type</th>
                  <th className="py-2 pr-4 font-medium">Title</th>
                  <th className="py-2 pr-4 font-medium">Zone</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 pr-4 font-medium">AI</th>
                  <th className="py-2 pr-4 font-medium">Reported</th>
                  <th className="py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-2.5 pr-4">
                      <Badge variant={item.type === "found" ? "indigo" : "default"}>
                        {item.type}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 font-medium">{item.title}</td>
                    <td className="py-2.5 pr-4 text-[var(--muted-foreground)]">
                      {item.zone}
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge variant="muted">{item.status}</Badge>
                    </td>
                    <td className="py-2.5 pr-4">
                      <Badge
                        variant={
                          item.ai_status === "completed"
                            ? "emerald"
                            : item.ai_status === "failed"
                              ? "red"
                              : "amber"
                        }
                      >
                        {item.ai_status}
                      </Badge>
                    </td>
                    <td className="py-2.5 pr-4 text-[var(--muted-foreground)]">
                      {formatDateTime(item.lost_or_found_at)}
                    </td>
                    <td className="py-2.5">
                      <Link
                        href={`/items/${item.id}`}
                        className="font-medium text-teal-600 hover:underline dark:text-teal-400"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

