import { redirect } from "next/navigation";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import type { ProfileRecord } from "@/lib/types/domain";

export async function getCurrentUser() {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

export async function getCurrentProfile(): Promise<ProfileRecord | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, role, created_at")
    .eq("id", user.id)
    .maybeSingle();

  if (data) return data as ProfileRecord;

  // Auto-ensure profile exists if user was created before trigger
  const admin = createAdminClient();
  if (admin) {
    const displayName =
      (user.user_metadata?.full_name as string | undefined) ??
      (user.user_metadata?.name as string | undefined) ??
      user.email?.split("@")[0] ??
      "ReFind User";
    const { data: inserted } = await admin
      .from("profiles")
      .upsert(
        {
          id: user.id,
          display_name: displayName,
          avatar_url: (user.user_metadata?.avatar_url as string | undefined) ?? null,
        },
        { onConflict: "id" }
      )
      .select("id, display_name, avatar_url, role, created_at")
      .single();
    return (inserted as ProfileRecord | null) ?? null;
  }

  return null;
}

export async function requireUser(redirectPath = "/dashboard") {
  const user = await getCurrentUser();
  if (!user) {
    redirect(`/login?next=${encodeURIComponent(redirectPath)}`);
  }
  return user;
}

export async function requireAdmin(redirectPath = "/admin") {
  const user = await requireUser(redirectPath);
  const profile = await getCurrentProfile();
  if (!profile || profile.role !== "admin") {
    redirect("/dashboard?error=forbidden");
  }
  return { user, profile };
}

