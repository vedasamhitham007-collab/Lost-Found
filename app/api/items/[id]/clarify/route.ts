import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security";
import { runItemIntakeAndMatchPipeline } from "@/lib/agents/orchestrator";
import type { ItemRecord } from "@/lib/types/domain";

const ClarifySchema = z.object({
  additionalDetails: z.string().trim().min(3).max(1000),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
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

  const rate = checkRateLimit(`clarify:${user.id}`, 10, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const body: unknown = await request.json();
  const parsed = ClarifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid clarification text" }, { status: 400 });
  }

  const { data: item } = await admin
    .from("items")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (!item) {
    return NextResponse.json({ error: "Item not found" }, { status: 404 });
  }
  if (item.reporter_id !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updatedDescription = `${item.description}\n\nAdditional details: ${parsed.data.additionalDetails}`;
  const { data: savedItem, error } = await admin
    .from("items")
    .update({ description: updatedDescription })
    .eq("id", id)
    .select("*")
    .single();

  if (error || !savedItem) {
    return NextResponse.json({ error: "Failed to save clarification" }, { status: 500 });
  }

  const result = await runItemIntakeAndMatchPipeline({
    item: savedItem as ItemRecord,
  });

  return NextResponse.json(result);
}

