import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { runIntakeAgent } from "@/lib/agents/intake-agent";
import { checkRateLimit } from "@/lib/security";

const PreviewSchema = z.object({
  type: z.enum(["lost", "found"]),
  title: z.string().trim().min(2).max(120),
  description: z.string().trim().min(5).max(2000),
  locationName: z.string().optional(),
  zone: z.string().optional(),
  imageUrls: z.array(z.string().url()).max(3).default([]),
});

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) {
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

  const rate = checkRateLimit(`preview:${user.id}`, 15, 60_000);
  if (!rate.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Please wait a minute before analyzing again." },
      { status: 429 }
    );
  }

  try {
    const body: unknown = await request.json();
    const parsed = PreviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", issues: parsed.error.issues },
        { status: 400 }
      );
    }

    const result = await runIntakeAgent({
      type: parsed.data.type,
      title: parsed.data.title,
      description: parsed.data.description,
      locationName: parsed.data.locationName,
      zone: parsed.data.zone,
      imageUrls: parsed.data.imageUrls,
    });

    return NextResponse.json({
      attributes: result.attributes,
      aiStatus: result.aiStatus,
      usedFallback: result.usedFallback,
      errorMessage: result.errorMessage,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to analyze item" },
      { status: 500 }
    );
  }
}

