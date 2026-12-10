import { z } from "zod";

export const ItemTypeSchema = z.enum(["lost", "found"]);
export type ItemType = z.infer<typeof ItemTypeSchema>;

export const ItemStatusSchema = z.enum([
  "open",
  "matched",
  "claimed",
  "resolved",
  "closed",
]);
export type ItemStatus = z.infer<typeof ItemStatusSchema>;

export const AiStatusSchema = z.enum([
  "pending",
  "completed",
  "needs_clarification",
  "failed",
]);
export type AiStatus = z.infer<typeof AiStatusSchema>;

export const MatchStatusSchema = z.enum([
  "suggested",
  "claimed",
  "verified",
  "rejected",
  "expired",
]);
export type MatchStatus = z.infer<typeof MatchStatusSchema>;

export const VerificationResultSchema = z.enum([
  "pending",
  "passed",
  "failed",
  "manual_review",
]);
export type VerificationResult = z.infer<typeof VerificationResultSchema>;

export const ExtractedAttributesSchema = z.object({
  category: z.string().default("other"),
  subcategory: z.string().nullable().default(null),
  brand: z.string().nullable().default(null),
  model: z.string().nullable().default(null),
  primary_color: z.string().nullable().default(null),
  secondary_colors: z.array(z.string()).default([]),
  material: z.string().nullable().default(null),
  size: z.string().nullable().default(null),
  distinctive_features: z.array(z.string()).default([]),
  condition: z.string().nullable().default(null),
  text_on_item: z.string().nullable().default(null),
  summary: z.string().default(""),
  search_text: z.string().default(""),
  needs_clarification: z.boolean().default(false),
  clarification_questions: z.array(z.string()).max(2).default([]),
});

export type ExtractedAttributes = z.infer<typeof ExtractedAttributesSchema>;

export const ScoreBreakdownSchema = z.object({
  semantic: z.number().min(0).max(100),
  attributes: z.number().min(0).max(100),
  location: z.number().min(0).max(100),
  time: z.number().min(0).max(100),
  attribute_notes: z.string().optional(),
  distance_km: z.number().nullable().optional(),
  time_gap_hours: z.number().nullable().optional(),
});

export type ScoreBreakdown = z.infer<typeof ScoreBreakdownSchema>;

export const VerificationQuestionSchema = z.object({
  id: z.string(),
  prompt: z.string().min(5),
  focus_area: z.string().optional(),
});

export type VerificationQuestion = z.infer<typeof VerificationQuestionSchema>;

export const QuestionJudgmentSchema = z.object({
  question_id: z.string(),
  verdict: z.enum(["correct", "partial", "incorrect"]),
  confidence: z.number().min(0).max(1),
  reason: z.string(),
});

export type QuestionJudgment = z.infer<typeof QuestionJudgmentSchema>;

export const CreateItemInputSchema = z.object({
  type: ItemTypeSchema,
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(120),
  description: z
    .string()
    .trim()
    .min(10, "Please provide at least 10 characters describing the item")
    .max(2000),
  lost_or_found_at: z.string().min(1, "Timestamp is required"),
  location_name: z.string().trim().min(2, "Location name is required").max(160),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  zone: z.string().trim().min(1, "Zone is required").max(80),
  current_storage_location: z.string().trim().max(240).nullable().optional(),
  hidden_details: z.string().trim().max(1500).nullable().optional(),
  image_urls: z.array(z.string().url()).max(3).default([]),
  attributes_override: ExtractedAttributesSchema.partial().optional(),
});

export type CreateItemInput = z.infer<typeof CreateItemInputSchema>;

export interface ProfileRecord {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  role: "user" | "admin";
  created_at: string;
}

export interface ItemRecord {
  id: string;
  type: ItemType;
  reporter_id: string;
  title: string;
  description: string;
  status: ItemStatus;
  lost_or_found_at: string;
  location_name: string;
  lat: number | null;
  lng: number | null;
  zone: string;
  current_storage_location: string | null;
  hidden_details: string | null;
  image_urls: string[];
  attributes: Partial<ExtractedAttributes>;
  search_text: string | null;
  ai_status: AiStatus;
  clarification_questions: string[];
  created_at: string;
}

export type SafePublicItem = Omit<
  ItemRecord,
  "hidden_details" | "current_storage_location" | "reporter_id" | "search_text"
>;

export interface MatchRecord {
  id: string;
  lost_item_id: string;
  found_item_id: string;
  score: number;
  score_breakdown: ScoreBreakdown;
  ai_explanation: string | null;
  status: MatchStatus;
  created_at: string;
}

export interface VerificationSessionRecord {
  id: string;
  match_id: string;
  claimant_id: string;
  questions: VerificationQuestion[];
  answers: Array<{ question_id: string; answer: string }> | null;
  judgments: QuestionJudgment[] | null;
  attempt_no: number;
  result: VerificationResult;
  created_at: string;
}

export interface HandoverRecord {
  id: string;
  match_id: string;
  pickup_location: string;
  pickup_window: string;
  status: "scheduled" | "completed" | "cancelled";
  completed_at: string | null;
  created_at: string;
}

export interface NotificationRecord {
  id: string;
  user_id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  created_at: string;
}

export interface MessageRecord {
  id: string;
  match_id: string;
  sender_id: string;
  body: string;
  created_at: string;
}

export interface AgentEventRecord {
  id: string;
  item_id: string | null;
  match_id: string | null;
  agent: string;
  status: string;
  input_summary: string | null;
  output_summary: string | null;
  duration_ms: number;
  created_at: string;
}

