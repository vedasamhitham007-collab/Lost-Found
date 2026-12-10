import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { confirmHandoverWithCode } from "@/lib/agents/handover-agent";
import { checkRateLimit } from "@/lib/security";

const ConfirmSchema = z.object({
  code: z.string().trim().min(6).max(160),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ matchId: string }> }
) {
  const { matchId } = await context.params;
  const supabase = await createClient();
  if (!supabase) {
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

  const rate = checkRateLimit(`handover-confirm:${user.id}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body: unknown = await request.json();
  const parsed = ConfirmSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter the 6-digit handover code" },
      { status: 400 }
    );
  }

  try {
    const handover = await confirmHandoverWithCode({
      matchId,
      actorUserId: user.id,
      code: parsed.data.code,
    });
    return NextResponse.json({ handover });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to confirm handover";
    const status = msg.startsWith("FORBIDDEN")
      ? 403
      : msg.startsWith("INVALID_CODE")
        ? 400
        : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}

