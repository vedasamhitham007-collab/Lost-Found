import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { CreateItemInputSchema, type ItemRecord } from "@/lib/types/domain";
import { checkRateLimit } from "@/lib/security";
import { runItemIntakeAndMatchPipeline } from "@/lib/agents/orchestrator";

export async function POST(request: Request) {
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

  const rate = checkRateLimit(`create-item:${user.id}`, 12, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body: unknown = await request.json();
    const parsed = CreateItemInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const timestamp = new Date(input.lost_or_found_at);
    if (Number.isNaN(timestamp.getTime())) {
      return NextResponse.json(
        { error: "Invalid lost_or_found_at timestamp" },
        { status: 400 }
      );
    }

    // Ensure profile exists for reporter
    await admin.from("profiles").upsert(
      {
        id: user.id,
        display_name:
          (user.user_metadata?.full_name as string | undefined) ??
          user.email?.split("@")[0] ??
          "ReFind User",
      },
      { onConflict: "id" }
    );

    const { data: created, error: insertError } = await admin
      .from("items")
      .insert({
        type: input.type,
        reporter_id: user.id,
        title: input.title,
        description: input.description,
        status: "open",
        lost_or_found_at: timestamp.toISOString(),
        location_name: input.location_name,
        lat: input.lat ?? null,
        lng: input.lng ?? null,
        zone: input.zone,
        current_storage_location:
          input.type === "found" ? (input.current_storage_location ?? null) : null,
        hidden_details: input.type === "found" ? (input.hidden_details ?? null) : null,
        image_urls: input.image_urls,
        ai_status: "pending",
      })
      .select(
        "id, type, reporter_id, title, description, status, lost_or_found_at, location_name, lat, lng, zone, current_storage_location, hidden_details, image_urls, attributes, search_text, ai_status, clarification_questions, created_at"
      )
      .single();

    if (insertError || !created) {
      return NextResponse.json(
        { error: insertError?.message ?? "Failed to save item" },
        { status: 500 }
      );
    }

    const pipelineResult = await runItemIntakeAndMatchPipeline({
      item: created as ItemRecord,
      attributesOverride: input.attributes_override,
    });

    return NextResponse.json(
      {
        item: pipelineResult.item,
        aiStatus: pipelineResult.aiStatus,
        usedFallback: pipelineResult.usedFallback,
        matchesCreated: pipelineResult.matchesCreated,
        errorMessage: pipelineResult.errorMessage,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal server error" },
      { status: 500 }
    );
  }
}

