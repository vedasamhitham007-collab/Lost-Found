import { NextResponse } from "next/server";
import { formatVectorLiteral, getAiClient } from "@/lib/ai/client";
import { isGeminiConfigured } from "@/lib/env";
import { checkRateLimit } from "@/lib/security";
import { createAdminClient } from "@/lib/supabase/server";
import type { SafePublicItem } from "@/lib/types/domain";

interface SearchFoundRow extends SafePublicItem {
  cosine_similarity?: number;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const category = (searchParams.get("category") ?? "").trim().toLowerCase();
  const color = (searchParams.get("color") ?? "").trim().toLowerCase();
  const zone = (searchParams.get("zone") ?? "").trim().toLowerCase();
  const dateFrom = (searchParams.get("dateFrom") ?? "").trim();

  const ip = request.headers.get("x-forwarded-for") ?? "anon";
  const rate = checkRateLimit(`search:${ip}`, 30, 60_000);
  if (!rate.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }

  const admin = createAdminClient();
  if (!admin) {
    return NextResponse.json({ items: [], mode: "unconfigured" });
  }

  let items: SearchFoundRow[] = [];
  let mode: "semantic" | "keyword" | "recent" = "recent";

  if (q && isGeminiConfigured()) {
    const ai = getAiClient();
    const embedding = await ai.embedText(q);
    if (embedding) {
      const { data: rpcRows, error } = await admin.rpc("search_found_items", {
        p_query_embedding: formatVectorLiteral(embedding),
        p_limit: 40,
      });
      if (!error && Array.isArray(rpcRows)) {
        items = rpcRows as SearchFoundRow[];
        mode = "semantic";
      }
    }
  }

  if (items.length === 0) {
    let query = admin
      .from("public_found_items")
      .select(
        "id, type, title, description, status, lost_or_found_at, location_name, lat, lng, zone, image_urls, attributes, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(60);

    if (q) {
      mode = "keyword";
      const escaped = q.replace(/[%_]/g, "");
      query = query.or(`title.ilike.%${escaped}%,description.ilike.%${escaped}%`);
    }

    const { data: rows } = await query;
    items = (rows ?? []) as SearchFoundRow[];
  }

  const filtered = items.filter((item) => {
    if (category) {
      const itemCat = (item.attributes?.category ?? "").toLowerCase();
      if (itemCat !== category) return false;
    }
    if (color) {
      const primary = (item.attributes?.primary_color ?? "").toLowerCase();
      const secondary = (item.attributes?.secondary_colors ?? []).map((c) =>
        c.toLowerCase()
      );
      if (!primary.includes(color) && !secondary.some((c) => c.includes(color))) {
        return false;
      }
    }
    if (zone && item.zone.toLowerCase() !== zone) {
      return false;
    }
    if (dateFrom) {
      const fromMs = new Date(dateFrom).getTime();
      const itemMs = new Date(item.lost_or_found_at).getTime();
      if (!Number.isNaN(fromMs) && !Number.isNaN(itemMs) && itemMs < fromMs) {
        return false;
      }
    }
    return true;
  });

  return NextResponse.json({
    items: filtered,
    mode,
  });
}

