import { formatVectorLiteral } from "@/lib/ai/client";
import {
  buildSearchText,
  embedItemSearchText,
  runIntakeAgent,
} from "@/lib/agents/intake-agent";
import { runMatchingAgent } from "@/lib/agents/matching-agent";
import { runNotificationAgent } from "@/lib/agents/notification-agent";
import { logAgentEvent } from "@/lib/agents/logger";
import { createAdminClient } from "@/lib/supabase/server";
import type { ExtractedAttributes, ItemRecord } from "@/lib/types/domain";

export interface PipelineRunResult {
  item: ItemRecord;
  aiStatus: "completed" | "needs_clarification" | "failed";
  usedFallback: boolean;
  matchesCreated: number;
  errorMessage?: string;
}

export async function runItemIntakeAndMatchPipeline(params: {
  item: ItemRecord;
  attributesOverride?: Partial<ExtractedAttributes>;
}): Promise<PipelineRunResult> {
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("Server database client is not configured");
  }

  const { item, attributesOverride } = params;
  const startedAt = Date.now();
  let finalAttributes: ExtractedAttributes;
  let embedding: number[] | null = null;
  let aiStatus: "completed" | "needs_clarification" | "failed" = "completed";
  let usedFallback = false;
  let errorMessage: string | undefined;

  if (attributesOverride && attributesOverride.category) {
    const merged: ExtractedAttributes = {
      category: attributesOverride.category,
      subcategory: attributesOverride.subcategory ?? null,
      brand: attributesOverride.brand ?? null,
      model: attributesOverride.model ?? null,
      primary_color: attributesOverride.primary_color ?? null,
      secondary_colors: attributesOverride.secondary_colors ?? [],
      material: attributesOverride.material ?? null,
      size: attributesOverride.size ?? null,
      distinctive_features: attributesOverride.distinctive_features ?? [],
      condition: attributesOverride.condition ?? null,
      text_on_item: attributesOverride.text_on_item ?? null,
      summary: attributesOverride.summary || item.title,
      search_text: "",
      needs_clarification: Boolean(attributesOverride.needs_clarification),
      clarification_questions: attributesOverride.clarification_questions ?? [],
    };
    merged.search_text = buildSearchText(merged, item.title, item.description);
    finalAttributes = merged;
    embedding = await embedItemSearchText(merged.search_text, item.id);
    aiStatus = merged.needs_clarification ? "needs_clarification" : "completed";

    await logAgentEvent({
      itemId: item.id,
      agent: "IntakeAgent",
      status: "completed",
      inputSummary: `User-confirmed attributes for ${item.type}: ${item.title}`,
      outputSummary: `category=${merged.category}, color=${merged.primary_color ?? "n/a"}, embedded=${Boolean(embedding)}`,
      durationMs: Date.now() - startedAt,
    });
  } else {
    const intake = await runIntakeAgent({
      itemId: item.id,
      type: item.type,
      title: item.title,
      description: item.description,
      locationName: item.location_name,
      zone: item.zone,
      imageUrls: item.image_urls ?? [],
    });
    finalAttributes = intake.attributes;
    embedding = intake.embedding;
    aiStatus = intake.aiStatus;
    usedFallback = intake.usedFallback;
    errorMessage = intake.errorMessage;
  }

  const updatePayload: Record<string, unknown> = {
    attributes: finalAttributes,
    search_text: finalAttributes.search_text,
    ai_status: aiStatus,
    clarification_questions: finalAttributes.clarification_questions,
  };

  if (embedding) {
    updatePayload.embedding = formatVectorLiteral(embedding);
  }

  const { data: updatedItem, error: updateError } = await admin
    .from("items")
    .update(updatePayload)
    .eq("id", item.id)
    .select(
      "id, type, reporter_id, title, description, status, lost_or_found_at, location_name, lat, lng, zone, current_storage_location, hidden_details, image_urls, attributes, search_text, ai_status, clarification_questions, created_at"
    )
    .single();

  if (updateError || !updatedItem) {
    throw new Error(updateError?.message ?? "Failed to update item after intake");
  }

  // Run MatchingAgent immediately after intake & embedding
  const matchResult = await runMatchingAgent(updatedItem.id);
  const matchesCreated = matchResult.surfacedCount;

  // Trigger NotificationAgent for top newly surfaced matches
  if (matchesCreated > 0) {
    const topMatch = matchResult.matches[0];
    if (topMatch) {
      await runNotificationAgent({
        userId: updatedItem.reporter_id,
        type: "potential_match_found",
        itemId: updatedItem.id,
        matchId: topMatch.id,
        itemTitle: updatedItem.title,
        contextNote: `${matchesCreated} candidate(s), top score ${Math.round(Number(topMatch.score))}%`,
        link: `/items/${updatedItem.id}`,
      });

      const oppositeItemId =
        updatedItem.type === "lost"
          ? topMatch.found_item_id
          : topMatch.lost_item_id;
      const { data: oppItem } = await admin
        .from("items")
        .select("id, reporter_id, title")
        .eq("id", oppositeItemId)
        .maybeSingle();

      if (oppItem && oppItem.reporter_id !== updatedItem.reporter_id) {
        await runNotificationAgent({
          userId: oppItem.reporter_id,
          type: "potential_match_found",
          itemId: oppItem.id,
          matchId: topMatch.id,
          itemTitle: oppItem.title,
          contextNote: `New ${updatedItem.type} report scored ${Math.round(Number(topMatch.score))}%`,
          link: `/items/${oppItem.id}`,
        });
      }
    }
  }

  return {
    item: updatedItem as ItemRecord,
    aiStatus,
    usedFallback,
    matchesCreated,
    errorMessage,
  };
}
