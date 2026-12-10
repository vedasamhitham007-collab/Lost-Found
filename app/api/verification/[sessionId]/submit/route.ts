import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security";
import { judgeVerificationAnswers } from "@/lib/agents/verification-agent";
import { createHandoverForMatch } from "@/lib/agents/handover-agent";
import { runNotificationAgent } from "@/lib/agents/notification-agent";
import type {
  ItemRecord,
  VerificationSessionRecord,
} from "@/lib/types/domain";

const SubmitAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.string(),
        answer: z.string().trim().min(1, "Please answer all questions").max(500),
      })
    )
    .length(3),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ sessionId: string }> }
) {
  const { sessionId } = await context.params;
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

  const rate = checkRateLimit(`verify-submit:${user.id}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body: unknown = await request.json();
  const parsed = SubmitAnswersSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please provide an answer for all 3 questions", issues: parsed.error.issues },
      { status: 400 }
    );
  }

  const { data: sessionRaw } = await admin
    .from("verification_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle();

  if (!sessionRaw) {
    return NextResponse.json(
      { error: "Verification session not found" },
      { status: 404 }
    );
  }

  const session = sessionRaw as VerificationSessionRecord;
  if (session.claimant_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (session.result !== "pending") {
    return NextResponse.json(
      { error: `Session already finalized with result: ${session.result}`, session },
      { status: 409 }
    );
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
    admin.from("items").select("*").eq("id", match.lost_item_id).single(),
    admin.from("items").select("*").eq("id", match.found_item_id).single(),
  ]);

  if (!lostItem || !foundItem) {
    return NextResponse.json({ error: "Matched items missing" }, { status: 404 });
  }

  const judgeResult = await judgeVerificationAnswers({
    matchId: match.id,
    foundItem: foundItem as ItemRecord,
    lostItem: lostItem as ItemRecord,
    questions: session.questions,
    answers: parsed.data.answers,
    attemptNo: session.attempt_no,
  });

  const nextResult: VerificationSessionRecord["result"] = judgeResult.passed
    ? "passed"
    : session.attempt_no >= 2
      ? "manual_review"
      : "failed";

  const { data: updatedSession, error: updateErr } = await admin
    .from("verification_sessions")
    .update({
      answers: parsed.data.answers,
      judgments: judgeResult.judgments,
      result: nextResult,
    })
    .eq("id", session.id)
    .select("*")
    .single();

  if (updateErr || !updatedSession) {
    return NextResponse.json(
      { error: updateErr?.message ?? "Failed to update verification session" },
      { status: 500 }
    );
  }

  let handoverReady = false;
  if (nextResult === "passed") {
    await admin
      .from("matches")
      .update({ status: "verified" })
      .eq("id", match.id);
    await admin
      .from("items")
      .update({ status: "claimed" })
      .in("id", [lostItem.id, foundItem.id]);

    await createHandoverForMatch(match.id);
    handoverReady = true;
  } else {
    await runNotificationAgent({
      userId: lostItem.reporter_id,
      type: "verification_failed",
      itemId: lostItem.id,
      matchId: match.id,
      itemTitle: lostItem.title,
      contextNote:
        nextResult === "manual_review"
          ? "Claim locked for admin manual review"
          : "1 retry with new questions available",
      link: `/claim/${match.id}`,
    });
  }

  return NextResponse.json({
    session: updatedSession,
    passed: judgeResult.passed,
    canRetry: nextResult === "failed" && session.attempt_no < 2,
    handoverReady,
    pointsEarned: judgeResult.pointsEarned,
    averageConfidence: judgeResult.averageConfidence,
  });
}
