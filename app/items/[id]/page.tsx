import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  Lock,
  MapPin,
  MessageSquare,
  SearchX,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TiltCard } from "@/components/ui/tilt-card";
import {
  CircularScoreGauge,
  ScoreBreakdownBars,
} from "@/components/score-gauge";
import { MatchConnectingAnimation } from "@/components/match-connecting-animation";
import { AgentTimeline } from "@/components/agent-timeline";
import {
  ClaimMatchButton,
  ClarificationForm,
  RetryAndRematchButtons,
} from "@/components/item-detail-actions";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth";
import { CAMPUS_ZONES, CATEGORY_LABELS } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/server";
import type {
  AgentEventRecord,
  ItemRecord,
  MatchRecord,
  SafePublicItem,
} from "@/lib/types/domain";
import { formatDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function ItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const admin = createAdminClient();
  if (!admin) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <Card>
          <CardContent className="p-8 text-center text-sm text-[var(--muted-foreground)]">
            Supabase is not configured. Add environment variables to inspect items.
          </CardContent>
        </Card>
      </div>
    );
  }

  const user = await getCurrentUser();
  const profile = user ? await getCurrentProfile() : null;
  const isAdmin = profile?.role === "admin";

  const { data: rawItem } = await admin
    .from("items")
    .select(
      "id, type, reporter_id, title, description, status, lost_or_found_at, location_name, lat, lng, zone, current_storage_location, hidden_details, image_urls, attributes, search_text, ai_status, clarification_questions, created_at"
    )
    .eq("id", id)
    .maybeSingle();

  if (!rawItem) {
    notFound();
  }

  const item = rawItem as ItemRecord;
  const isOwner = Boolean(user && user.id === item.reporter_id);

  let isMatchParticipant = false;
  if (user && !isOwner && !isAdmin) {
    const { data: participantMatches } = await admin
      .from("matches")
      .select("id, lost_item_id, found_item_id")
      .or(`lost_item_id.eq.${item.id},found_item_id.eq.${item.id}`);

    if (participantMatches && participantMatches.length > 0) {
      const otherIds = participantMatches.map((m) =>
        m.lost_item_id === item.id ? m.found_item_id : m.lost_item_id
      );
      const { data: userItems } = await admin
        .from("items")
        .select("id")
        .in("id", otherIds)
        .eq("reporter_id", user.id);
      isMatchParticipant = Boolean(userItems && userItems.length > 0);
    }
  }

  if (item.type === "lost" && !isOwner && !isAdmin && !isMatchParticipant) {
    notFound();
  }

  const showSensitive = isOwner || isAdmin;

  let matchesWithCounterpart: Array<{
    match: MatchRecord;
    counterpart: SafePublicItem;
    canClaim: boolean;
  }> = [];

  if (isOwner || isAdmin || isMatchParticipant) {
    const matchFilter =
      item.type === "lost"
        ? { col: "lost_item_id", otherCol: "found_item_id" }
        : { col: "found_item_id", otherCol: "lost_item_id" };

    const { data: matchRows } = await admin
      .from("matches")
      .select("*")
      .eq(matchFilter.col, item.id)
      .order("score", { ascending: false });

    const matches = (matchRows ?? []) as MatchRecord[];
    const counterpartIds = matches.map((m) =>
      item.type === "lost" ? m.found_item_id : m.lost_item_id
    );

    if (counterpartIds.length > 0) {
      const { data: counterparts } = await admin
        .from("items")
        .select(
          "id, type, title, description, status, lost_or_found_at, location_name, lat, lng, zone, image_urls, attributes, ai_status, clarification_questions, created_at"
        )
        .in("id", counterpartIds);

      const mapById = new Map<string, SafePublicItem>();
      for (const c of (counterparts ?? []) as SafePublicItem[]) {
        mapById.set(c.id, c);
      }

      matchesWithCounterpart = matches
        .map((m) => {
          const otherId =
            item.type === "lost" ? m.found_item_id : m.lost_item_id;
          const counterpart = mapById.get(otherId);
          if (!counterpart) return null;
          const canClaim =
            isOwner && item.type === "lost" && m.status === "suggested";
          return { match: m, counterpart, canClaim };
        })
        .filter((x): x is NonNullable<typeof x> => x !== null);
    }
  }

  let events: AgentEventRecord[] = [];
  if (isOwner || isAdmin) {
    const { data: eventRows } = await admin
      .from("agent_events")
      .select("*")
      .eq("item_id", item.id)
      .order("created_at", { ascending: true });
    events = (eventRows ?? []) as AgentEventRecord[];
  }

  const zoneObj = CAMPUS_ZONES.find((z) => z.id === item.zone);
  const topMatchEntry = matchesWithCounterpart[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href={isOwner ? "/dashboard" : "/browse"}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--muted-foreground)] transition hover:text-[var(--foreground)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to {isOwner ? "Dashboard" : "Browse"}
        </Link>

        {showSensitive && (
          <RetryAndRematchButtons
            itemId={item.id}
            showRetryAnalysis={item.ai_status === "failed" || item.ai_status === "pending"}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Item Overview */}
        <div className="space-y-6 lg:col-span-1">
          <TiltCard gradient>
            <CardContent className="p-5">
              {item.image_urls.length > 0 ? (
                <div className="mb-4 grid grid-cols-1 gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_urls[0]}
                    alt={item.title}
                    className="aspect-video w-full rounded-2xl object-cover shadow-md"
                  />
                  {item.image_urls.length > 1 && (
                    <div className="grid grid-cols-2 gap-2">
                      {item.image_urls.slice(1).map((url, idx) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={url}
                          src={url}
                          alt={`${item.title} ${idx + 2}`}
                          className="aspect-square w-full rounded-xl object-cover"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="mb-4 flex aspect-video flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--border)] bg-[var(--muted)]/40 text-xs text-[var(--muted-foreground)]">
                  <Sparkles className="mb-1.5 h-6 w-6 text-teal-400/70" />
                  No photos uploaded
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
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
                {item.attributes?.category && (
                  <Badge variant="outline">
                    {CATEGORY_LABELS[item.attributes.category] ?? item.attributes.category}
                  </Badge>
                )}
              </div>

              <h1 className="mt-3 font-heading text-xl font-bold">{item.title}</h1>
              <p className="mt-2 whitespace-pre-line text-sm text-[var(--muted-foreground)]">
                {item.description}
              </p>

              <div className="mt-4 space-y-2 border-t border-[var(--border)] pt-4 text-xs text-[var(--muted-foreground)]">
                <div className="flex items-center gap-2">
                  <MapPin className="h-3.5 w-3.5 text-teal-400" />
                  <span>
                    {zoneObj?.shortName ?? item.zone} — {item.location_name}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="h-3.5 w-3.5 text-indigo-400" />
                  <span>{formatDateTime(item.lost_or_found_at)}</span>
                </div>
              </div>

              {item.attributes && Object.keys(item.attributes).length > 0 && (
                <div className="mt-4 border-t border-[var(--border)] pt-4">
                  <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold">
                    <Sparkles className="h-3.5 w-3.5 text-teal-400" />
                    AI-Extracted Attributes
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {item.attributes.primary_color && (
                      <Badge variant="muted">Color: {item.attributes.primary_color}</Badge>
                    )}
                    {item.attributes.brand && (
                      <Badge variant="muted">Brand: {item.attributes.brand}</Badge>
                    )}
                    {item.attributes.model && (
                      <Badge variant="muted">Model: {item.attributes.model}</Badge>
                    )}
                    {item.attributes.material && (
                      <Badge variant="muted">Material: {item.attributes.material}</Badge>
                    )}
                    {item.attributes.text_on_item && (
                      <Badge variant="muted">OCR: {item.attributes.text_on_item}</Badge>
                    )}
                  </div>
                </div>
              )}

              {showSensitive && item.type === "found" && (
                <div className="mt-4 space-y-2 rounded-2xl border border-teal-400/30 bg-teal-500/10 p-3.5 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-teal-700 dark:text-teal-200">
                    <Lock className="h-3.5 w-3.5" />
                    Private Finder Fields
                  </div>
                  <p>
                    <span className="font-medium">Storage:</span>{" "}
                    {item.current_storage_location || "Not specified"}
                  </p>
                  <p>
                    <span className="font-medium">Hidden Details:</span>{" "}
                    {item.hidden_details || "None provided"}
                  </p>
                </div>
              )}

              {!showSensitive && item.type === "found" && (
                <div className="mt-4 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/50 p-3.5 text-xs text-[var(--muted-foreground)]">
                  <Lock className="mb-1 inline h-3.5 w-3.5 text-teal-400" /> Exact storage location and hidden verification details are hidden until ownership verification passes.
                  <div className="mt-2.5">
                    <Link href="/report/lost">
                      <Button size="sm" variant="outline" className="w-full">
                        Lost this item? Report &amp; Match
                      </Button>
                    </Link>
                  </div>
                </div>
              )}

              {showSensitive &&
                item.ai_status === "needs_clarification" &&
                item.clarification_questions.length > 0 && (
                  <div className="mt-4 rounded-2xl border border-indigo-400/30 bg-indigo-500/10 p-3.5 text-xs">
                    <p className="font-semibold text-indigo-700 dark:text-indigo-200">
                      IntakeAgent Follow-up
                    </p>
                    <ul className="mt-1 list-disc space-y-1 pl-4 text-[var(--muted-foreground)]">
                      {item.clarification_questions.map((q) => (
                        <li key={q}>{q}</li>
                      ))}
                    </ul>
                    <ClarificationForm itemId={item.id} />
                  </div>
                )}
            </CardContent>
          </TiltCard>
        </div>

        {/* Matches + Agent Activity */}
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>AI Match Candidates</CardTitle>
              <CardDescription>
                Matches scoring 60% or higher across semantic, attribute, location, and time signals.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {!(isOwner || isAdmin || isMatchParticipant) ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] p-8 text-center text-sm text-[var(--muted-foreground)]">
                  Sign in and report your lost item to run AI matching and ownership verification against this found item.
                </div>
              ) : matchesWithCounterpart.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[var(--border)] p-10 text-center">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-teal-400/30 bg-teal-500/10 text-teal-400">
                    <SearchX className="h-6 w-6" />
                  </div>
                  <p className="mt-3 font-heading text-base font-semibold">
                    No matches above 60% yet
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    As new {item.type === "lost" ? "found" : "lost"} reports arrive, MatchingAgent re-evaluates automatically. You can also click &ldquo;Run MatchingAgent&rdquo; above.
                  </p>
                </div>
              ) : (
                <>
                  {topMatchEntry && (
                    <MatchConnectingAnimation
                      sourceTitle={item.title}
                      sourceType={item.type}
                      targetTitle={topMatchEntry.counterpart.title}
                      targetType={topMatchEntry.counterpart.type}
                      score={Number(topMatchEntry.match.score)}
                    />
                  )}
                  <div className="space-y-4">
                    {matchesWithCounterpart.map(({ match, counterpart, canClaim }, idx) => (
                      <TiltCard key={match.id} gradient={idx === 0 || match.status === "verified"}>
                        <div className="p-5">
                          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                            <div className="flex items-start gap-4">
                              <CircularScoreGauge score={Number(match.score)} />
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <Badge variant="indigo">{match.status}</Badge>
                                  <span className="text-xs text-[var(--muted-foreground)]">
                                    {CAMPUS_ZONES.find((z) => z.id === counterpart.zone)?.shortName ??
                                      counterpart.zone}
                                  </span>
                                </div>
                                <h3 className="mt-1 font-heading text-lg font-semibold">
                                  {counterpart.title}
                                </h3>
                                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                                  {counterpart.description}
                                </p>
                              </div>
                            </div>

                            {counterpart.image_urls[0] && (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={counterpart.image_urls[0]}
                                alt={counterpart.title}
                                className="h-20 w-20 shrink-0 rounded-xl border border-[var(--border)] object-cover"
                              />
                            )}
                          </div>

                          {match.ai_explanation && (
                            <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--muted)]/55 p-3.5 text-xs leading-relaxed text-[var(--foreground)]">
                              <span className="font-semibold text-teal-600 dark:text-teal-300">
                                MatchingAgent Reasoning:{" "}
                              </span>
                              {match.ai_explanation}
                            </div>
                          )}

                          <div className="mt-4">
                            <ScoreBreakdownBars breakdown={match.score_breakdown} />
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
                            <span className="text-xs text-[var(--muted-foreground)]">
                              Reported {formatDateTime(counterpart.lost_or_found_at)}
                            </span>
                            <div className="flex flex-wrap gap-2">
                              {canClaim && <ClaimMatchButton matchId={match.id} />}
                              {match.status === "claimed" && (
                                <Link href={`/claim/${match.id}`}>
                                  <Button size="sm" variant="indigo">
                                    Continue Verification
                                  </Button>
                                </Link>
                              )}
                              {match.status === "verified" && (
                                <Link href={`/handover/${match.id}`}>
                                  <Button size="sm" variant="default">
                                    <MessageSquare className="h-4 w-4" />
                                    Open Handover &amp; Chat
                                  </Button>
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      </TiltCard>
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {(isOwner || isAdmin) && (
            <Card>
              <CardHeader>
                <CardTitle>Agent Activity Timeline</CardTitle>
                <CardDescription>
                  Auditable execution trace logged by the ReFind orchestrator.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <AgentTimeline events={events} />
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
