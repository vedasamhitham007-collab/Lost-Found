import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { createHandoverForMatch } from "@/lib/agents/handover-agent";
import { runNotificationAgent } from "@/lib/agents/notification-agent";
import { logAgentEvent } from "@/lib/agents/logger";

const ReviewActionSchema = z.object({
  sessionId: z.string().uuid(),
  decision: z.enum(["approve", "reject"]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  const body: unknown = await request.json();
  const parsed = ReviewActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { data: session } = await admin
    .from("verification_sessions")
    .select("*")
    .eq("id", parsed.data.sessionId)
    .maybeSingle();

  if (!session) {
    return NextResponse.json({ error: "Session not found" }, { status: 404 });
  }

  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", session.match_id)
    .single();

  if (!match) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  const [{ data: lostItem }, { data: foundItem }] = await Promise.all([
    admin.from("items").select("id, reporter_id, title").eq("id", match.lost_item_id).single(),
    admin.from("items").select("id, reporter_id, title").eq("id", match.found_item_id).single(),
  ]);

  if (!lostItem || !foundItem) {
    return NextResponse.json({ error: "Matched items missing" }, { status: 404 });
  }

  if (parsed.data.decision === "approve") {
    await admin
      .from("verification_sessions")
      .update({ result: "passed" })
      .eq("id", session.id);
    await admin
      .from("matches")
      .update({ status: "verified" })
      .eq("id", match.id);
    await admin
      .from("items")
      .update({ status: "claimed" })
      .in("id", [lostItem.id, foundItem.id]);

    await createHandoverForMatch(match.id);
    await logAgentEvent({
      itemId: foundItem.id,
      matchId: match.id,
      agent: "AdminManualReview",
      status: "completed",
      inputSummary: `Reviewed session ${session.id.slice(0, 8)}`,
      outputSummary: "Approved by admin; handover scheduled",
      durationMs: 0,
    });
  } else {
    await admin
      .from("verification_sessions")
      .update({ result: "failed" })
      .eq("id", session.id);
    await admin
      .from("matches")
      .update({ status: "rejected" })
      .eq("id", match.id);

    await runNotificationAgent({
      userId: lostItem.reporter_id as string,
      type: "verification_failed",
      itemId: lostItem.id as string,
      matchId: match.id as string,
      itemTitle: lostItem.title as string,
      contextNote: "Manual review rejected this claim",
      link: `/items/${lostItem.id}`,
    });

    await logAgentEvent({
      itemId: foundItem.id,
      matchId: match.id,
      agent: "AdminManualReview",
      status: "completed",
      inputSummary: `Reviewed session ${session.id.slice(0, 8)}`,
      outputSummary: "Rejected by admin",
      durationMs: 0,
    });
  }

  return NextResponse.json({ ok: true });
}

