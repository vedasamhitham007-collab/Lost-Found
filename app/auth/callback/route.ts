import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError =
    searchParams.get("error_description") ?? searchParams.get("error");

  const cookieStore = await cookies();
  const cookieNext = cookieStore.get("refind_auth_next")?.value;
  const rawNext = searchParams.get("next") ?? cookieNext ?? "/dashboard";
  const safeNext = rawNext.startsWith("/") ? rawNext : "/dashboard";

  const forwardedHost = request.headers.get("x-forwarded-host");
  const isLocalEnv = process.env.NODE_ENV === "development";
  const redirectBase =
    !isLocalEnv && forwardedHost ? `https://${forwardedHost}` : origin;

  if (oauthError) {
    console.log("Supabase OAuth callback error:", oauthError);
    return NextResponse.redirect(
      `${redirectBase}/login?error=auth&message=${encodeURIComponent(oauthError)}`
    );
  }

  if (code) {
    const supabase = await createClient();
    if (supabase) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data.user) {
        const admin = createAdminClient();
        if (admin) {
          const meta = data.user.user_metadata ?? {};
          const displayName =
            (meta.full_name as string | undefined) ??
            (meta.name as string | undefined) ??
            data.user.email?.split("@")[0] ??
            "ReFind User";
          const avatarUrl =
            (meta.avatar_url as string | undefined) ??
            (meta.picture as string | undefined) ??
            null;

          await admin.from("profiles").upsert(
            {
              id: data.user.id,
              display_name: displayName,
              avatar_url: avatarUrl,
            },
            { onConflict: "id" }
          );
        }

        const response = NextResponse.redirect(`${redirectBase}${safeNext}`);
        response.cookies.delete("refind_auth_next");
        return response;
      }

      if (error) {
        console.log("Supabase exchangeCodeForSession error:", error.message);
        return NextResponse.redirect(
          `${redirectBase}/login?error=auth&message=${encodeURIComponent(error.message)}`
        );
      }
    }
  }

  console.log("Supabase auth callback error: missing authorization code");
  return NextResponse.redirect(`${redirectBase}/login?error=auth`);
}
