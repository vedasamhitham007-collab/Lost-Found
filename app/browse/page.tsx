import { createAdminClient } from "@/lib/supabase/server";
import type { SafePublicItem } from "@/lib/types/domain";
import { BrowseClient } from "@/components/browse-client";

export const dynamic = "force-dynamic";

export default async function BrowsePage() {
  const admin = createAdminClient();
  let items: SafePublicItem[] = [];

  if (admin) {
    const { data } = await admin
      .from("public_found_items")
      .select(
        "id, type, title, description, status, lost_or_found_at, location_name, lat, lng, zone, image_urls, attributes, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(40);
    items = (data ?? []) as SafePublicItem[];
  }

  return <BrowseClient initialItems={items} />;
}

