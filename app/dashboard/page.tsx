import Link from "next/link";
import { Compass, PlusCircle, Sparkles } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { CAMPUS_ZONES } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/server";
import type { ItemRecord, NotificationRecord } from "@/lib/types/domain";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TiltCard } from "@/components/ui/tilt-card";
import { DashboardNotifications } from "@/components/dashboard-notifications";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requireUser("/dashboard");
  const admin = createAdminClient();

  let items: ItemRecord[] = [];
  let notifications: NotificationRecord[] = [];
  const matchCountByItem = new Map<string, number>();

  if (admin) {
    const [{ data: myItems }, { data: myNotifications }] = await Promise.all([
      admin
        .from("items")
        .select("*")
        .eq("reporter_id", user.id)
        .order("created_at", { ascending: false }),
      admin
        .from("notifications")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

    items = (myItems ?? []) as ItemRecord[];
    notifications = (myNotifications ?? []) as NotificationRecord[];

    if (items.length > 0) {
      const ids = items.map((i) => i.id);
      const { data: matches } = await admin
        .from("matches")
        .select("lost_item_id, found_item_id")
        .or(`lost_item_id.in.(${ids.join(",")}),found_item_id.in.(${ids.join(",")})`);

      for (const m of matches ?? []) {
        const lostId = m.lost_item_id as string;
        const foundId = m.found_item_id as string;
        if (ids.includes(lostId)) {
          matchCountByItem.set(lostId, (matchCountByItem.get(lostId) ?? 0) + 1);
        }
        if (ids.includes(foundId)) {
          matchCountByItem.set(foundId, (matchCountByItem.get(foundId) ?? 0) + 1);
        }
      }
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My Dashboard</h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Track your lost &amp; found reports, review AI matches, and receive real-time alerts.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/report/lost">
            <Button>
              <Compass className="h-4 w-4" />
              Report Lost
            </Button>
          </Link>
          <Link href="/report/found">
            <Button variant="indigo">
              <PlusCircle className="h-4 w-4" />
              Report Found
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
        {/* My Reports */}
        <div className="space-y-4 lg:col-span-2">
          <h2 className="text-lg font-semibold">My Reports ({items.length})</h2>

          {items.length === 0 ? (
            <Card>
              <CardContent className="p-10 text-center">
                <Sparkles className="mx-auto h-8 w-8 text-teal-500" />
                <h3 className="mt-3 font-semibold">No reports submitted yet</h3>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  Report a lost or found item to kick off IntakeAgent and MatchingAgent.
                </p>
                <div className="mt-4 flex justify-center gap-3">
                  <Link href="/report/lost">
                    <Button size="sm">Report Lost</Button>
                  </Link>
                  <Link href="/report/found">
                    <Button size="sm" variant="indigo">
                      Report Found
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {items.map((item) => {
                const matchCount = matchCountByItem.get(item.id) ?? 0;
                const zoneLabel =
                  CAMPUS_ZONES.find((z) => z.id === item.zone)?.shortName ?? item.zone;
                return (
                  <Link key={item.id} href={`/items/${item.id}`} className="block">
                    <TiltCard>
                      <CardContent className="flex items-center justify-between gap-4 p-4">
                        <div className="flex items-center gap-4">
                          {item.image_urls[0] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.image_urls[0]}
                              alt={item.title}
                              className="h-16 w-16 shrink-0 rounded-xl border border-[var(--border)] object-cover"
                            />
                          ) : (
                            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-gradient-to-br from-teal-500/10 to-indigo-500/10 text-[10px] text-[var(--muted-foreground)]">
                              <Sparkles className="h-5 w-5 text-teal-400/70" />
                            </div>
                          )}
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge variant={item.type === "found" ? "indigo" : "default"}>
                                {item.type.toUpperCase()}
                              </Badge>
                              <Badge
                                variant={
                                  item.status === "resolved"
                                    ? "emerald"
                                    : item.status === "matched"
                                      ? "indigo"
                                      : "muted"
                                }
                              >
                                {item.status}
                              </Badge>
                              {matchCount > 0 && (
                                <Badge variant="amber">
                                  {matchCount} match{matchCount > 1 ? "es" : ""}
                                </Badge>
                              )}
                            </div>
                            <h3 className="mt-1 font-heading font-semibold">{item.title}</h3>
                            <p className="text-xs text-[var(--muted-foreground)]">
                              {zoneLabel} • {formatDateTime(item.lost_or_found_at)}
                            </p>
                          </div>
                        </div>
                        <span className="hidden text-xs font-medium text-teal-500 dark:text-teal-300 sm:inline">
                          View →
                        </span>
                      </CardContent>
                    </TiltCard>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* Notifications */}
        <div className="lg:col-span-1">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Activity Feed</CardTitle>
              <CardDescription>Live agent updates for your items.</CardDescription>
            </CardHeader>
            <CardContent>
              <DashboardNotifications
                userId={user.id}
                initialNotifications={notifications}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

