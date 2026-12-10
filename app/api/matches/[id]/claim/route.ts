import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security";
import { generateVerificationQuestions } from "@/lib/agents/verification-agent";
import type {
  ItemRecord,
  VerificationQuestion,
  VerificationSessionRecord,
} from "@/lib/types/domain";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id: matchId } = await context.params;
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Supabase is not configured" },
      { status: 503 }
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rate = checkRateLimit(`claim:${user.id}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const { data: match } = await admin
    .from("matches")
    .select("*")
    .eq("id", matchId)
    .maybeSingle();

  if (!match) {
    return NextResponse.json({ error: "Match not found" }, { status: 404 });
  }

  if (match.status === "rejected" || match.status === "expired") {
    return NextResponse.json(
      { error: `This match is ${match.status}` },
      { status: 409 }
    );
  }

  const [{ data: lostItem }, { data: foundItem }] = await Promise.all([
    admin.from("items").select("*").eq("id", match.lost_item_id).single(),
    admin.from("items").select("*").eq("id", match.found_item_id).single(),
  ]);

  if (!lostItem || !foundItem) {
    return NextResponse.json({ error: "Matched items missing" }, { status: 404 });
  }

  if (lostItem.reporter_id !== user.id) {
    return NextResponse.json(
      { error: "Only the lost-item reporter can claim and verify ownership" },
      { status: 403 }
    );
  }

  const { data: existingSessions } = await admin
    .from("verification_sessions")
    .select("*")
    .eq("match_id", matchId)
    .eq("claimant_id", user.id)
    .order("attempt_no", { ascending: false });

  const sessions = (existingSessions ?? []) as VerificationSessionRecord[];
  const latest = sessions[0];

  if (latest) {
    if (latest.result === "pending" || latest.result === "passed") {
      return NextResponse.json({ session: latest });
    }
    if (latest.result === "manual_review" || latest.attempt_no >= 2) {
      return NextResponse.json(
        {
          error: "Maximum verification attempts reached. Flagged for manual review.",
          session: latest,
        },
        { status: 409 }
      );
    }
  }

  const nextAttempt = latest ? latest.attempt_no + 1 : 1;
  const previousQuestions: VerificationQuestion[] = latest?.questions ?? [];

  const questions = await generateVerificationQuestions({
    matchId,
    foundItem: foundItem as ItemRecord,
    lostItem: lostItem as ItemRecord,
    attemptNo: nextAttempt,
    previousQuestions,
  });

  const { data: newSession, error: insertErr } = await admin
    .from("verification_sessions")
    .insert({
      match_id: matchId,
      claimant_id: user.id,
      questions,
      attempt_no: nextAttempt,
      result: "pending",
    })
    .select("*")
    .single();

  if (insertErr || !newSession) {
    return NextResponse.json(
      { error: insertErr?.message ?? "Failed to create verification session" },
      { status: 500 }
    );
  }

  if (match.status === "suggested") {
    await admin.from("matches").update({ status: "claimed" }).eq("id", matchId);
  }

  // Notify finder that a verification attempt was started (if first attempt)
  if (nextAttempt === 1) {
    await admin.from("notifications").insert({
      user_id: foundItem.reporter_id,
      type: "verification_requested",
      title: "Ownership verification started",
      body: `Someone started ownership verification for "${foundItem.title}".`,
      link: `/items/${foundItem.id}`,
    });
  }

  return NextResponse.json({ session: newSession }, { status: 201 });
}

