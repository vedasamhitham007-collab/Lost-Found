export function getPublicEnv() {
  return {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
    supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
    appUrl: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
  };
}

export function isSupabaseConfigured(): boolean {
  const { supabaseUrl, supabaseAnonKey } = getPublicEnv();
  return Boolean(
    supabaseUrl &&
      supabaseAnonKey &&
      !supabaseUrl.includes("your-project-id") &&
      !supabaseAnonKey.includes("your-supabase")
  );
}

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error("getServerEnv() must never be called on the client");
  }
  const thresholdRaw = Number(process.env.MATCH_SCORE_THRESHOLD ?? "60");
  return {
    ...getPublicEnv(),
    supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
    geminiApiKey: process.env.GEMINI_API_KEY ?? "",
    aiProvider: process.env.AI_PROVIDER ?? "gemini",
    geminiModel: process.env.GEMINI_MODEL ?? "gemini-2.5-flash",
    geminiEmbeddingModel:
      process.env.GEMINI_EMBEDDING_MODEL ?? "gemini-embedding-001",
    matchScoreThreshold: Number.isFinite(thresholdRaw) ? thresholdRaw : 60,
    handoverSecret:
      process.env.HANDOVER_SECRET ??
      process.env.SUPABASE_SERVICE_ROLE_KEY ??
      "refind-dev-handover-secret-change-in-prod",
    enableEmailNotifications: process.env.ENABLE_EMAIL_NOTIFICATIONS === "true",
    resendApiKey: process.env.RESEND_API_KEY ?? "",
    emailFrom: process.env.EMAIL_FROM ?? "ReFind <noreply@refind.example.com>",
  };
}

export function isGeminiConfigured(): boolean {
  const { geminiApiKey } = getServerEnv();
  return Boolean(geminiApiKey && !geminiApiKey.includes("your-gemini"));
}

