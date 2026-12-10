import { notFound, redirect } from "next/navigation";
import QRCode from "qrcode";
import { requireUser } from "@/lib/auth";
import { createHandoverForMatch } from "@/lib/agents/handover-agent";
import { decryptHandoverCode } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/server";
import type { HandoverRecord, MessageRecord } from "@/lib/types/domain";
import { HandoverClient } from "@/components/handover-client";

export const dynamic = "force-dynamic";

export default async function HandoverPage({
  params,
}: {
  params: Promise<{ matchId: string }>;
}) {
  const { matchId } = await params;
  const user = await requireUser(`/handover/${matchId}`);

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

  if (match.status !== "verified") {
    redirect(`/claim/${matchId}`);
  }

  const [{ data: lostItem }, { data: foundItem }] = await Promise.all([
    admin.from("items").select("*").eq("id", match.lost_item_id).single(),
    admin.from("items").select("*").eq("id", match.found_item_id).single(),
  ]);

  if (!lostItem || !foundItem) {
    notFound();
  }

  const isClaimant = lostItem.reporter_id === user.id;
  const isFinder = foundItem.reporter_id === user.id;

  const { data: actorProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (!isClaimant && !isFinder && actorProfile?.role !== "admin") {
    redirect("/dashboard");
  }

  // Ensure handover record exists
  let { data: handoverRow } = await admin
    .from("handovers")
    .select("*")
    .eq("match_id", matchId)
    .maybeSingle();

  if (!handoverRow) {
    await createHandoverForMatch(matchId);
    const res = await admin
      .from("handovers")
      .select("*")
      .eq("match_id", matchId)
      .single();
    handoverRow = res.data;
  }

  if (!handoverRow) {
    notFound();
  }

  // Decrypt code ONLY for the verified claimant (NEVER for finder)
  let claimantCode: string | null = null;
  let claimantQrDataUrl: string | null = null;
  if (isClaimant && handoverRow.code_encrypted) {
    claimantCode = decryptHandoverCode(handoverRow.code_encrypted as string);
    if (claimantCode) {
      const qrPayload = `refind://handover/${matchId}?code=${claimantCode}`;
      claimantQrDataUrl = await QRCode.toDataURL(qrPayload, {
        margin: 1,
        width: 240,
      });
    }
  }

  const { data: messages } = await admin
    .from("messages")
    .select("*")
    .eq("match_id", matchId)
    .order("created_at", { ascending: true });

  const { data: profiles } = await admin
    .from("profiles")
    .select("id, display_name")
    .in("id", [lostItem.reporter_id, foundItem.reporter_id]);

  const participantNames: Record<string, string> = {};
  for (const p of profiles ?? []) {
    participantNames[p.id as string] = (p.display_name as string) || "Campus Member";
  }

  const safeHandover: HandoverRecord = {
    id: handoverRow.id as string,
    match_id: handoverRow.match_id as string,
    pickup_location: handoverRow.pickup_location as string,
    pickup_window: handoverRow.pickup_window as string,
    status: handoverRow.status as HandoverRecord["status"],
    completed_at: (handoverRow.completed_at as string | null) ?? null,
    created_at: handoverRow.created_at as string,
  };

  return (
    <HandoverClient
      matchId={matchId}
      currentUserId={user.id}
      isClaimant={isClaimant}
      isFinder={isFinder}
      itemTitle={foundItem.title as string}
      storageLocation={(foundItem.current_storage_location as string | null) ?? null}
      handover={safeHandover}
      claimantCode={claimantCode}
      claimantQrDataUrl={claimantQrDataUrl}
      initialMessages={(messages ?? []) as MessageRecord[]}
      participantNames={participantNames}
    />
  );
}

