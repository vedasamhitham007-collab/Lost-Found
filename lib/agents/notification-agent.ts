import { z } from "zod";
import { getAiClient } from "@/lib/ai/client";
import { getServerEnv, isGeminiConfigured } from "@/lib/env";
import { logAgentEvent } from "@/lib/agents/logger";
import { createAdminClient } from "@/lib/supabase/server";

export const NotificationEventTypeSchema = z.enum([
  "potential_match_found",
  "verification_requested",
  "verification_passed",
  "verification_failed",
  "handover_scheduled",
  "item_resolved",
]);

export type NotificationEventType = z.infer<typeof NotificationEventTypeSchema>;

const GeneratedNotificationSchema = z.object({
  title: z.string().min(3).max(90),
  body: z.string().min(5).max(240),
});

function fallbackCopy(
  type: NotificationEventType,
  itemTitle: string,
  extra?: string
): { title: string; body: string } {
  switch (type) {
    case "potential_match_found":
      return {
        title: "Potential AI match found",
        body: `MatchingAgent found a candidate match for "${itemTitle}"${extra ? ` (${extra})` : ""}.`,
      };
    case "verification_requested":
      return {
        title: "Verification started",
        body: `Someone began ownership verification for "${itemTitle}".`,
      };
    case "verification_passed":
      return {
        title: "Ownership verified!",
        body: `Verification passed for "${itemTitle}". Handover & private chat are now open.`,
      };
    case "verification_failed":
      return {
        title: "Verification update",
        body: `Verification for "${itemTitle}" did not pass${extra ? ` — ${extra}` : ""}.`,
      };
    case "handover_scheduled":
      return {
        title: "Handover scheduled",
        body: `Pickup details are ready for "${itemTitle}"${extra ? `: ${extra}` : ""}.`,
      };
    case "item_resolved":
      return {
        title: "Item safely returned!",
        body: `Handover confirmed for "${itemTitle}". Both reports are now resolved.`,
      };
  }
}

export async function runNotificationAgent(params: {
  userId: string;
  type: NotificationEventType;
  itemId?: string | null;
  matchId?: string | null;
  itemTitle: string;
  contextNote?: string;
  link?: string;
}): Promise<void> {
  const startedAt = Date.now();
  const admin = createAdminClient();
  if (!admin) return;

  let copy = fallbackCopy(params.type, params.itemTitle, params.contextNote);

  if (isGeminiConfigured()) {
    try {
      const ai = getAiClient();
      const res = await ai.generateStructuredJson({
        systemPrompt: `You are NotificationAgent for ReFind, an AI Lost & Found platform.
Write a short, friendly, helpful in-app notification title and body for the event.
NEVER include private hidden details, phone numbers, or email addresses.
Return JSON: { "title": "...", "body": "..." }`,
        userPrompt: `Event type: ${params.type}\nItem: ${params.itemTitle}\nContext: ${params.contextNote ?? "none"}`,
        schema: GeneratedNotificationSchema,
        maxRetries: 1,
        temperature: 0.4,
      });
      copy = res;
    } catch {
      // Keep fallback copy
    }
  }

  await admin.from("notifications").insert({
    user_id: params.userId,
    type: params.type,
    title: copy.title,
    body: copy.body,
    link: params.link ?? null,
    read: false,
  });

  // Optional Resend email notification behind env flag
  const { enableEmailNotifications, resendApiKey, emailFrom, appUrl } =
    getServerEnv();
  let emailSent = false;

  if (enableEmailNotifications && resendApiKey) {
    try {
      const { data: userRes } = await admin.auth.admin.getUserById(params.userId);
      const toEmail = userRes?.user?.email;
      if (toEmail) {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: emailFrom,
            to: [toEmail],
            subject: `[ReFind] ${copy.title}`,
            text: `${copy.body}\n\nOpen in ReFind: ${appUrl}${params.link ?? "/dashboard"}`,
          }),
        });
        emailSent = res.ok;
      }
    } catch {
      emailSent = false;
    }
  }

  await logAgentEvent({
    itemId: params.itemId ?? null,
    matchId: params.matchId ?? null,
    agent: "NotificationAgent",
    status: "completed",
    inputSummary: `type=${params.type}, user=${params.userId.slice(0, 8)}`,
    outputSummary: `"${copy.title}" (realtime=true, email=${emailSent})`,
    durationMs: Date.now() - startedAt,
  });
}

