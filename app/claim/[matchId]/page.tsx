import { notFound, redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { CAMPUS_ZONES } from "@/lib/constants";
import { createAdminClient } from "@/lib/supabase/server";
import type { VerificationSessionRecord } from "@/lib/types/domain";
import { ClaimVerificationClient } from "@/components/claim-verification-client";

export const dynamic = "force-dynamic";

export default async function ClaimPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const user = await requireUser(`/claim/${matchId}`);

  const admin = createAdminClient();
  if (!admin) {
    notFound();
  }

  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", matchId)
    .maybeSingle();

  if (!match) {
    notFound();
  }

  const [{ data: lostItem }, { data: foundItem }] = await Promise.all([
    admin
      .from("items")
      .select("id, reporter_id, title")
      .eq("id", match.lost_item_id)
      .single(),
    admin
      .from("items")
      .select("id, reporter_id, title, zone")
      .eq("id", match.found_item_id)
      .single(),
  ]);

  if (!lostItem || !foundItem) {
    notFound();
  }

  if (lostItem.reporter_id !== user.id) {
    redirect(`/items/${foundItem.id}`);
  }

  if (match.status === "verified") {
    redirect(`/handover/${match.id}`);
  }

  const { data: sessions } = await admin
    .from("verification_sessions")
    .select("*")
    .eq("match_id", matchId)
    .eq("claimant_id", user.id)
    .order("attempt_no", { ascending: false })
    .limit(1);

  const latestSession =
    (sessions?.[0] as VerificationSessionRecord | undefined) ?? null;

  const zoneLabel =
    CAMPUS_ZONES.find((z) => z.id === foundItem.zone)?.shortName ??
    foundItem.zone;

  return (
    <ClaimVerificationClient
      matchId={match.id}
      foundItemTitle={foundItem.title}
      foundItemZone={zoneLabel}
      matchScore={Number(match.score)}
      initialSession={latestSession}
    />
  );
}

