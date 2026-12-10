import { z } from "zod";
import { getAiClient } from "@/lib/ai/client";
import { isGeminiConfigured } from "@/lib/env";
import { logAgentEvent } from "@/lib/agents/logger";
import { runNotificationAgent } from "@/lib/agents/notification-agent";
import {
  encryptHandoverCode,
  generateHandoverCode,
  hashHandoverCode,
  verifyHandoverCode,
} from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/server";
import type { HandoverRecord } from "@/lib/types/domain";

const PickupProposalSchema = z.object({
  pickup_location: z.string().min(3).max(200),
  pickup_window: z.string().min(5).max(160),
});

export async function createHandoverForMatch(matchId: string): Promise<HandoverRecord> {
  const startedAt = Date.now();
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Server database client is not configured");
  }

  const { data: existing } = await admin
    .from("handovers")
    .select("id, match_id, pickup_location, pickup_window, status, completed_at, created_at")
    .eq("match_id", matchId)
    .maybeSingle();

  if (existing) {
    return existing as HandoverRecord;
  }

  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", matchId)
    .single();

  if (!match) {
    throw new Error("Match not found");
  }

  const [{ data: lostItem }, { data: foundItem }] = await Promise.all([
    admin.from("items").select("*").eq("id", match.lost_item_id).single(),
    admin.from("items").select("*").eq("id", match.found_item_id).single(),
  ]);

  if (!lostItem || !foundItem) {
    throw new Error("Matched items not found");
  }

  let pickupLocation =
    foundItem.current_storage_location || `${foundItem.location_name} (${foundItem.zone})`;
  let pickupWindow = "Weekdays 10:00 AM – 5:00 PM (coordinate exact time in chat)";

  if (isGeminiConfigured()) {
    try {
      const ai = getAiClient();
      const proposal = await ai.generateStructuredJson({
        systemPrompt: `You are HandoverAgent for ReFind.
Propose a safe, clear campus pickup location and pickup window based on where the found item is stored.
Return JSON: { "pickup_location": "...", "pickup_window": "..." }`,
        userPrompt: `Found item: ${foundItem.title}\nZone: ${foundItem.zone}\nStorage location: ${foundItem.current_storage_location ?? foundItem.location_name}`,
        schema: PickupProposalSchema,
        maxRetries: 1,
      });
      pickupLocation = proposal.pickup_location;
      pickupWindow = proposal.pickup_window;
    } catch {
      // Keep deterministic fallback
    }
  }

  const code = generateHandoverCode();
  const codeHash = hashHandoverCode(code, matchId);
  const codeEncrypted = encryptHandoverCode(code);

  const { data: handover, error } = await admin
    .from("handovers")
    .insert({
      match_id: matchId,
      pickup_location: pickupLocation,
      pickup_window: pickupWindow,
      code_hash: codeHash,
      code_encrypted: codeEncrypted,
      status: "scheduled",
    })
    .select("id, match_id, pickup_location, pickup_window, status, completed_at, created_at")
    .single();

  if (error || !handover) {
    throw new Error(error?.message ?? "Failed to create handover");
  }

  await logAgentEvent({
    itemId: foundItem.id,
    matchId,
    agent: "HandoverAgent",
    status: "completed",
    inputSummary: `Scheduled pickup for match ${matchId.slice(0, 8)}`,
    outputSummary: `location="${pickupLocation}", one-time 6-digit code issued`,
    durationMs: Date.now() - startedAt,
  });

  // Notify both parties
  await Promise.all([
    runNotificationAgent({
      userId: lostItem.reporter_id,
      type: "handover_scheduled",
      itemId: lostItem.id,
      matchId,
      itemTitle: lostItem.title,
      contextNote: `Pickup at ${pickupLocation}`,
      link: `/handover/${matchId}`,
    }),
    runNotificationAgent({
      userId: foundItem.reporter_id,
      type: "verification_passed",
      itemId: foundItem.id,
      matchId,
      itemTitle: foundItem.title,
      contextNote: `Owner verified; coordinate pickup at ${pickupLocation}`,
      link: `/handover/${matchId}`,
    }),
  ]);

  return handover as HandoverRecord;
}

export async function confirmHandoverWithCode(params: {
  matchId: string;
  actorUserId: string;
  code: string;
}): Promise<HandoverRecord> {
  const startedAt = Date.now();
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Server database client is not configured");
  }

  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", params.matchId)
    .maybeSingle();

  if (!match) {
    throw new Error("Match not found");
  }

  const [{ data: lostItem }, { data: foundItem }] = await Promise.all([
    admin.from("items").select("*").eq("id", match.lost_item_id).single(),
    admin.from("items").select("*").eq("id", match.found_item_id).single(),
  ]);

  if (!lostItem || !foundItem) {
    throw new Error("Matched items not found");
  }

  const { data: actorProfile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", params.actorUserId)
    .maybeSingle();

  const isFinder = foundItem.reporter_id === params.actorUserId;
  const isAdmin = actorProfile?.role === "admin";
  if (!isFinder && !isAdmin) {
    throw new Error("FORBIDDEN: Only the finder can confirm handover with the owner's code");
  }

  const { data: handover } = await admin
    .from("handovers")
    .select("*")
    .eq("match_id", params.matchId)
    .maybeSingle();

  if (!handover) {
    throw new Error("Handover record not found");
  }

  if (handover.status === "completed") {
    return {
      id: handover.id,
      match_id: handover.match_id,
      pickup_location: handover.pickup_location,
      pickup_window: handover.pickup_window,
      status: handover.status,
      completed_at: handover.completed_at,
      created_at: handover.created_at,
    };
  }

  // Accept either raw 6-digit code or scanned QR payload "refind://handover/<matchId>?code=123456"
  let cleanCode = params.code.trim();
  if (cleanCode.includes("code=")) {
    const matchQr = cleanCode.match(/code=(\d{6})/);
    if (matchQr?.[1]) cleanCode = matchQr[1];
  }

  if (!verifyHandoverCode(cleanCode, params.matchId, handover.code_hash)) {
    throw new Error("INVALID_CODE: The 6-digit handover code does not match");
  }

  const nowIso = new Date().toISOString();
  const { data: completedHandover, error: updateErr } = await admin
    .from("handovers")
    .update({
      status: "completed",
      completed_at: nowIso,
    })
    .eq("id", handover.id)
    .select("id, match_id, pickup_location, pickup_window, status, completed_at, created_at")
    .single();

  if (updateErr || !completedHandover) {
    throw new Error(updateErr?.message ?? "Failed to complete handover");
  }

  await admin
    .from("items")
    .update({ status: "resolved" })
    .in("id", [lostItem.id, foundItem.id]);

  await logAgentEvent({
    itemId: foundItem.id,
    matchId: params.matchId,
    agent: "HandoverAgent",
    status: "completed",
    inputSummary: `Code confirmed by finder`,
    outputSummary: `Case resolved; both lost & found items marked resolved`,
    durationMs: Date.now() - startedAt,
  });

  await Promise.all([
    runNotificationAgent({
      userId: lostItem.reporter_id,
      type: "item_resolved",
      itemId: lostItem.id,
      matchId: params.matchId,
      itemTitle: lostItem.title,
      link: `/items/${lostItem.id}`,
    }),
    runNotificationAgent({
      userId: foundItem.reporter_id,
      type: "item_resolved",
      itemId: foundItem.id,
      matchId: params.matchId,
      itemTitle: foundItem.title,
      link: `/items/${foundItem.id}`,
    }),
  ]);

  return completedHandover as HandoverRecord;
}

