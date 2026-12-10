import { NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { resetAndSeedDemoData } from "@/lib/seed-data";
import { checkRateLimit } from "@/lib/security";

export async function POST(request: Request) {
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) {
    return NextResponse.json(
      { error: "Supabase service role env vars are not configured" },
      { status: 503 }
    );
  }

  const ip = request.headers.get("x-forwarded-for") ?? "demo";
  const rate = checkRateLimit(`demo-reset:${ip}`, 3, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Please wait a minute before reseeding again." },
      { status: 429 }
    );
  }

  // In production, require either admin user or ENABLE_DEMO_MODE=true
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_DEMO_MODE !== "true") {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Admin sign-in required" }, { status: 401 });
    }
    const { data: profile } = await admin
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    if (profile?.role !== "admin") {
      return NextResponse.json({ error: "Admin role required" }, { status: 403 });
    }
  }

  try {
    const result = await resetAndSeedDemoData();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Demo seed failed" },
      { status: 500 }
    );
  }
}

