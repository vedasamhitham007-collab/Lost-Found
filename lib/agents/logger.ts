import { createAdminClient } from "@/lib/supabase/server";
import { truncate } from "@/lib/utils";

export interface AgentEventLogInput {
  itemId?: string | null;
  matchId?: string | null;
  agent: string;
  status: "started" | "completed" | "failed" | "skipped";
  inputSummary?: string | null;
  outputSummary?: string | null;
  durationMs: number;
}

export async function logAgentEvent(event: AgentEventLogInput): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;
  try {
    await admin.from("agent_events").insert({
      item_id: event.itemId ?? null,
      match_id: event.matchId ?? null,
      agent: event.agent,
      status: event.status,
      input_summary: event.inputSummary ? truncate(event.inputSummary, 400) : null,
      output_summary: event.outputSummary ? truncate(event.outputSummary, 400) : null,
      duration_ms: Math.max(0, Math.round(event.durationMs)),
    });
  } catch {
    // Logging must never crash the main pipeline
  }
}

