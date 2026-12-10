import { formatVectorLiteral, getAiClient } from "@/lib/ai/client";
import { buildSearchText } from "@/lib/agents/intake-agent";
import { logAgentEvent } from "@/lib/agents/logger";
import { runMatchingAgent } from "@/lib/agents/matching-agent";
import { CAMPUS_ZONES, DEMO_USERS } from "@/lib/constants";
import { isGeminiConfigured } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/server";
import type { ExtractedAttributes } from "@/lib/types/domain";

interface SeedItemSpec {
  key: string;
  type: "lost" | "found";
  ownerRole: "owner" | "finder";
  title: string;
  description: string;
  zoneId: string;
  locationName: string;
  hoursAgo: number;
  storageLocation?: string;
  hiddenDetails?: string;
  attributes: Partial<ExtractedAttributes>;
}

function zoneCoords(zoneId: string, jitterLat = 0, jitterLng = 0) {
  const z = CAMPUS_ZONES.find((c) => c.id === zoneId) ?? CAMPUS_ZONES[0]!;
  return {
    lat: Number((z.lat + jitterLat).toFixed(6)),
    lng: Number((z.lng + jitterLng).toFixed(6)),
  };
}

const SEED_ITEMS: SeedItemSpec[] = [
  // Pair 1: Black Leather Wallet (Library)
  {
    key: "pair1-lost",
    type: "lost",
    ownerRole: "owner",
    title: "Black Leather Bifold Wallet",
    description:
      "Lost my black genuine leather bifold wallet while studying on the 2nd floor quiet tables. Has a subtle worn corner and holds a campus transit card.",
    zoneId: "main-library",
    locationName: "Central Library 2nd Floor Quiet Zone",
    hoursAgo: 18,
    attributes: {
      category: "wallet",
      brand: "Bellroy",
      primary_color: "black",
      material: "leather",
      distinctive_features: ["worn bottom-right corner", "bifold"],
      summary: "Black Bellroy leather bifold wallet lost in Central Library.",
    },
  },
  {
    key: "pair1-found",
    type: "found",
    ownerRole: "finder",
    title: "Found Black Bellroy Leather Wallet",
    description:
      "Found a slim black leather wallet tucked under a study carrel chair on the 2nd floor of Central Library.",
    zoneId: "main-library",
    locationName: "Central Library 2nd Floor Study Carrels",
    hoursAgo: 14,
    storageLocation: "Central Library Front Circulation Desk",
    hiddenDetails:
      "Inside the coin flap there is a folded silver library locker receipt #42 and a blue student metro sticker.",
    attributes: {
      category: "wallet",
      brand: "Bellroy",
      primary_color: "black",
      material: "leather",
      distinctive_features: ["slim bifold", "slight corner wear"],
      summary: "Black Bellroy leather wallet found at Central Library.",
    },
  },

  // Pair 2: Apple AirPods Pro 2 (Student Union)
  {
    key: "pair2-lost",
    type: "lost",
    ownerRole: "owner",
    title: "Apple AirPods Pro 2 in Navy Silicone Case",
    description:
      "Left my white Apple AirPods Pro (2nd gen) inside a dark navy silicone sleeve on a booth table near the Student Union coffee bar.",
    zoneId: "student-union",
    locationName: "Student Union Espresso Counter Booths",
    hoursAgo: 26,
    attributes: {
      category: "earbuds",
      brand: "Apple",
      model: "AirPods Pro 2",
      primary_color: "white",
      secondary_colors: ["navy"],
      distinctive_features: ["navy silicone sleeve", "carabiner loop"],
      summary: "Apple AirPods Pro 2 in a navy silicone case lost at Student Union.",
    },
  },
  {
    key: "pair2-found",
    type: "found",
    ownerRole: "finder",
    title: "AirPods Pro Charging Case with Blue-Navy Cover",
    description:
      "Turned in white Apple AirPods Pro charging case wearing a dark navy rubber protective cover found on a Student Union dining booth.",
    zoneId: "student-union",
    locationName: "Student Union Food Court Booth 7",
    hoursAgo: 22,
    storageLocation: "Student Union Information Desk",
    hiddenDetails:
      "Laser engraving 'AR-24' is printed inside the charging lid and there is a tiny scuff next to the USB-C port.",
    attributes: {
      category: "earbuds",
      brand: "Apple",
      model: "AirPods Pro 2",
      primary_color: "white",
      secondary_colors: ["navy"],
      distinctive_features: ["navy silicone sleeve"],
      summary: "Apple AirPods Pro 2 in navy cover found at Student Union.",
    },
  },

  // Pair 3: Hydro Flask Bottle (Athletics)
  {
    key: "pair3-lost",
    type: "lost",
    ownerRole: "owner",
    title: "Navy Blue Hydro Flask 32oz Water Bottle",
    description:
      "Forgot my 32oz matte navy Hydro Flask wide-mouth bottle next to the indoor basketball bleachers after pickup games.",
    zoneId: "athletics-center",
    locationName: "Athletics Center Basketball Court Bleachers",
    hoursAgo: 32,
    attributes: {
      category: "bottle",
      brand: "Hydro Flask",
      model: "32oz Wide Mouth",
      primary_color: "navy",
      material: "stainless steel",
      distinctive_features: ["national park sticker", "matte finish"],
      summary: "Matte navy 32oz Hydro Flask lost at Athletics Center.",
    },
  },
  {
    key: "pair3-found",
    type: "found",
    ownerRole: "finder",
    title: "Found 32oz Dark Blue Hydro Flask Bottle",
    description:
      "Picked up a dark navy insulated Hydro Flask bottle left on the lower gym bleachers at the Recreation Center.",
    zoneId: "athletics-center",
    locationName: "Recreation Center Court 2 Bleachers",
    hoursAgo: 28,
    storageLocation: "Athletics Equipment Checkout Counter",
    hiddenDetails:
      "Yellow Joshua Tree National Park sticker near the base and a small dent on the bottom metallic rim.",
    attributes: {
      category: "bottle",
      brand: "Hydro Flask",
      model: "32oz Wide Mouth",
      primary_color: "navy",
      material: "stainless steel",
      distinctive_features: ["stickers near base"],
      summary: "Navy Hydro Flask 32oz found at Athletics Center.",
    },
  },

  // Pair 4: iPhone 15 Pro (Engineering Quad)
  {
    key: "pair4-lost",
    type: "lost",
    ownerRole: "owner",
    title: "iPhone 15 Pro in Clear MagSafe Case",
    description:
      "Dropped or left my natural titanium iPhone 15 Pro in a clear MagSafe case near Block A lecture hall 102.",
    zoneId: "engineering-quad",
    locationName: "Engineering Quad Block A Room 102",
    hoursAgo: 10,
    attributes: {
      category: "phone",
      brand: "Apple",
      model: "iPhone 15 Pro",
      primary_color: "gray",
      distinctive_features: ["clear MagSafe case"],
      summary: "iPhone 15 Pro in clear case lost in Engineering Quad Block A.",
    },
  },
  {
    key: "pair4-found",
    type: "found",
    ownerRole: "finder",
    title: "Found Apple iPhone in Clear Case (Block A)",
    description:
      "Found an iPhone 15 Pro in a transparent MagSafe ring case on a hallway bench outside Block A lecture room 102.",
    zoneId: "engineering-quad",
    locationName: "Engineering Quad Block A Hallway Bench",
    hoursAgo: 8,
    storageLocation: "Security Desk, Block A Lobby",
    hiddenDetails:
      "Lock screen wallpaper shows a golden retriever puppy wearing a red bandana.",
    attributes: {
      category: "phone",
      brand: "Apple",
      model: "iPhone 15 Pro",
      primary_color: "gray",
      distinctive_features: ["clear MagSafe ring case"],
      summary: "Apple iPhone 15 Pro found at Engineering Quad Block A.",
    },
  },

  // Pair 5: Campus ID Card & Brass Key (Transit Plaza)
  {
    key: "pair5-lost",
    type: "lost",
    ownerRole: "owner",
    title: "Student ID Card & Key on Blue Lanyard",
    description:
      "Lost my campus access ID card attached to a single brass apartment key on a royal blue university lanyard near the north shuttle stop.",
    zoneId: "transit-plaza",
    locationName: "North Transit Plaza Shuttle Bay 2",
    hoursAgo: 15,
    attributes: {
      category: "keys",
      primary_color: "blue",
      distinctive_features: ["blue lanyard", "student ID sleeve", "brass key"],
      summary: "Blue lanyard with student ID card and brass key lost at Transit Plaza.",
    },
  },
  {
    key: "pair5-found",
    type: "found",
    ownerRole: "finder",
    title: "Blue Lanyard with Access Card & Single Key",
    description:
      "Found a blue campus lanyard holding a plastic ID sleeve and a brass house key beside the Transit Plaza bike racks.",
    zoneId: "transit-plaza",
    locationName: "North Transit Plaza Bike Racks",
    hoursAgo: 12,
    storageLocation: "Campus Safety Kiosk, Transit Plaza",
    hiddenDetails:
      "The brass key has a green rubber cap and 'Apt 3B' lightly scratched on the metal tag.",
    attributes: {
      category: "keys",
      primary_color: "blue",
      distinctive_features: ["blue lanyard", "ID sleeve", "brass key"],
      summary: "Blue lanyard with ID and brass key found at Transit Plaza.",
    },
  },

  // Tricky Near-Miss Pair (Same category & color, DIFFERENT brand -> Sony vs Samsung)
  {
    key: "nearmiss-lost",
    type: "lost",
    ownerRole: "owner",
    title: "Sony WF-1000XM5 Black Wireless Earbuds",
    description:
      "Lost my matte black Sony WF-1000XM5 wireless noise-cancelling earbuds in their compact oval charging case in Engineering Block C.",
    zoneId: "engineering-quad",
    locationName: "Engineering Block C Maker Lab",
    hoursAgo: 40,
    attributes: {
      category: "earbuds",
      brand: "Sony",
      model: "WF-1000XM5",
      primary_color: "black",
      text_on_item: "SONY",
      distinctive_features: ["compact matte black oval case"],
      summary: "Black Sony WF-1000XM5 earbuds lost in Engineering Block C.",
    },
  },
  {
    key: "nearmiss-found",
    type: "found",
    ownerRole: "finder",
    title: "Samsung Galaxy Buds2 Pro Black Case",
    description:
      "Found a square matte black Samsung Galaxy Buds2 Pro charging case near Engineering Block C printing station.",
    zoneId: "engineering-quad",
    locationName: "Engineering Block C Printing Station",
    hoursAgo: 35,
    storageLocation: "Engineering Maker Lab Front Desk",
    hiddenDetails: "Right earbud has a small silver foil dot on the inner sensor.",
    attributes: {
      category: "earbuds",
      brand: "Samsung",
      model: "Galaxy Buds2 Pro",
      primary_color: "black",
      text_on_item: "SAMSUNG",
      distinctive_features: ["square matte black case"],
      summary: "Black Samsung Galaxy Buds2 Pro found in Engineering Block C.",
    },
  },
];

// Additional 18 realistic items across all 5 zones -> 30 total items
const EXTRA_ITEMS: Omit<SeedItemSpec, "key">[] = [
  {
    type: "found",
    ownerRole: "finder",
    title: "Charcoal Herschel Little America Backpack",
    description: "Found an unattended charcoal gray Herschel backpack with brown faux-leather straps in Library basement café.",
    zoneId: "main-library",
    locationName: "Library Basement Café",
    hoursAgo: 50,
    storageLocation: "Central Library Security Office",
    hiddenDetails: "Inside front pocket is a pack of blue Expo markers and a red USB flash drive.",
    attributes: { category: "bag", brand: "Herschel", primary_color: "gray", secondary_colors: ["brown"] },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Silver MacBook USB-C 67W Charger",
    description: "White Apple 67W USB-C power adapter with braided cable left plugged into a wall outlet.",
    zoneId: "engineering-quad",
    locationName: "Engineering Block B Study Lounge",
    hoursAgo: 44,
    storageLocation: "Block A Security Desk",
    hiddenDetails: "Small piece of neon green electrical tape wrapped near the MagSafe plug.",
    attributes: { category: "electronics", brand: "Apple", primary_color: "white", text_on_item: "67W" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Tortoiseshell Ray-Ban Reading Glasses",
    description: "Found tortoiseshell frame glasses inside a hard brown clamshell case.",
    zoneId: "student-union",
    locationName: "Student Union Auditorium Row F",
    hoursAgo: 62,
    storageLocation: "Student Union Lost & Found Bin",
    hiddenDetails: "Microfiber cloth inside case has a local optometry logo 'Bay Vision'.",
    attributes: { category: "accessories", brand: "Ray-Ban", primary_color: "brown" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Introduction to Linear Algebra Textbook (Strang)",
    description: "Hardcover 5th edition Linear Algebra textbook left on outdoor stone bench.",
    zoneId: "engineering-quad",
    locationName: "Engineering Courtyard Bench",
    hoursAgo: 70,
    storageLocation: "Block A Security Desk",
    hiddenDetails: "Sticky note bookmark on Chapter 4 signed with initials 'K.M.'",
    attributes: { category: "book", primary_color: "blue", text_on_item: "Linear Algebra Gilbert Strang" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Olive Green Patagonia Nano Puff Jacket",
    description: "Men's size M olive green quilted zip-up jacket left hanging on locker room bench.",
    zoneId: "athletics-center",
    locationName: "Athletics Center Men's Locker Room",
    hoursAgo: 55,
    storageLocation: "Athletics Front Desk",
    hiddenDetails: "Left inner chest pocket holds a locker padlock combination slip.",
    attributes: { category: "clothing", brand: "Patagonia", primary_color: "green", size: "M" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Texas Instruments TI-84 Plus CE Calculator",
    description: "Black TI-84 Plus CE graphing calculator with slide cover left in lecture hall.",
    zoneId: "engineering-quad",
    locationName: "Engineering Hall 204",
    hoursAgo: 48,
    storageLocation: "Block A Security Desk",
    hiddenDetails: "Back cover has 'MATH 104' written in silver sharpie.",
    attributes: { category: "electronics", brand: "Texas Instruments", model: "TI-84 Plus CE", primary_color: "black" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Red Yeti Rambler 20oz Travel Mug",
    description: "Brick red Yeti stainless steel tumbler with MagSlider lid found near shuttle bench.",
    zoneId: "transit-plaza",
    locationName: "Transit Plaza East Waiting Bench",
    hoursAgo: 20,
    storageLocation: "Transit Plaza Campus Safety Kiosk",
    hiddenDetails: "Small scratch shaped like a crescent on the Yeti embossed logo.",
    attributes: { category: "bottle", brand: "Yeti", primary_color: "red", material: "stainless steel" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Brown Canvas Tote Bag with Sketchbook",
    description: "Thick brown canvas tote bag containing watercolor pencils and a spiral sketchbook.",
    zoneId: "student-union",
    locationName: "Student Union Terrace Tables",
    hoursAgo: 30,
    storageLocation: "Student Union Info Desk",
    hiddenDetails: "First page of sketchbook has a pencil drawing of the campus clock tower.",
    attributes: { category: "bag", primary_color: "brown", material: "canvas" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Silver Casio Digital Watch",
    description: "Classic stainless steel Casio F-91/A158 retro digital wristwatch found by pool deck.",
    zoneId: "athletics-center",
    locationName: "Aquatic Center Poolside Bench",
    hoursAgo: 80,
    storageLocation: "Athletics Equipment Counter",
    hiddenDetails: "Clasp has two tiny diagonal scratches and alarm set to 6:45 AM.",
    attributes: { category: "accessories", brand: "Casio", primary_color: "silver", material: "stainless steel" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Pink Moleskine Hardcover Notebook",
    description: "Coral pink A5 hardcover notebook with elastic band found in reading room.",
    zoneId: "main-library",
    locationName: "Central Library 3rd Floor East Wing",
    hoursAgo: 16,
    storageLocation: "Central Library Circulation Desk",
    hiddenDetails: "Inside back pocket holds two polaroid snapshots of a cat.",
    attributes: { category: "book", brand: "Moleskine", primary_color: "pink" },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Toyota Key Fob with Leather Tag",
    description: "Black Toyota smart key fob attached to a tan stitched leather loop.",
    zoneId: "transit-plaza",
    locationName: "North Visitor Parking Lot Pay Station",
    hoursAgo: 9,
    storageLocation: "Transit Plaza Safety Kiosk",
    hiddenDetails: "Small brass bike lock key also on the ring.",
    attributes: { category: "keys", brand: "Toyota", primary_color: "black", secondary_colors: ["tan"] },
  },
  {
    type: "found",
    ownerRole: "finder",
    title: "Anker PowerCore 10000 Portable Battery",
    description: "Matte black Anker slim power bank with short USB-C cable.",
    zoneId: "main-library",
    locationName: "Central Library Media Pod 4",
    hoursAgo: 27,
    storageLocation: "Central Library Circulation Desk",
    hiddenDetails: "Tiny white paint speck near the 4-LED battery indicator.",
    attributes: { category: "electronics", brand: "Anker", primary_color: "black" },
  },
  {
    type: "lost",
    ownerRole: "owner",
    title: "Purple Kanken Mini Backpack",
    description: "Lost my plum purple Fjallraven Kanken mini backpack near the Student Union patio.",
    zoneId: "student-union",
    locationName: "Student Union Patio",
    hoursAgo: 42,
    attributes: { category: "bag", brand: "Fjallraven", primary_color: "purple" },
  },
  {
    type: "lost",
    ownerRole: "owner",
    title: "Gold Hoop Earrings in Small Velvet Pouch",
    description: "Small navy velvet jewelry pouch containing gold hoop earrings dropped near gym entrance.",
    zoneId: "athletics-center",
    locationName: "Athletics Center Main Entrance",
    hoursAgo: 38,
    attributes: { category: "accessories", primary_color: "gold", secondary_colors: ["navy"] },
  },
  {
    type: "lost",
    ownerRole: "owner",
    title: "Black North Face Fleece Glove (Left)",
    description: "Dropped a single left-hand black North Face e-tip fleece glove along the bike path.",
    zoneId: "transit-plaza",
    locationName: "North Bike Path Entrance",
    hoursAgo: 29,
    attributes: { category: "clothing", brand: "The North Face", primary_color: "black" },
  },
  {
    type: "lost",
    ownerRole: "owner",
    title: "Silver iPad Air with Apple Pencil",
    description: "Left my space gray/silver iPad Air in a dark green folio case in Library 4th floor seminar room.",
    zoneId: "main-library",
    locationName: "Library Seminar Room 405",
    hoursAgo: 11,
    attributes: { category: "phone", brand: "Apple", model: "iPad Air", primary_color: "silver", secondary_colors: ["green"] },
  },
  {
    type: "lost",
    ownerRole: "owner",
    title: "Logitech MX Master 3S Wireless Mouse",
    description: "Graphite gray Logitech wireless mouse slipped out of my laptop sleeve in Engineering Block D.",
    zoneId: "engineering-quad",
    locationName: "Engineering Block D Robotics Lab",
    hoursAgo: 24,
    attributes: { category: "electronics", brand: "Logitech", model: "MX Master 3S", primary_color: "gray" },
  },
  {
    type: "lost",
    ownerRole: "owner",
    title: "White Ceramic Travel Mug with Bamboo Lid",
    description: "Left a white ceramic coffee tumbler with a bamboo twist lid at Student Union fireplace lounge.",
    zoneId: "student-union",
    locationName: "Student Union Fireplace Lounge",
    hoursAgo: 19,
    attributes: { category: "bottle", primary_color: "white", material: "ceramic" },
  },
];

async function ensureDemoUser(params: {
  email: string;
  password: string;
  displayName: string;
  role: "user" | "admin";
}): Promise<string> {
  const admin = createAdminClient();
  if (!admin) throw new Error("SUPABASE_SERVICE_ROLE_KEY not configured");

  const { data: usersList } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 200,
  });

  const existing = usersList?.users.find(
    (u) => u.email?.toLowerCase() === params.email.toLowerCase()
  );

  let userId = existing?.id;

  if (!userId) {
    const { data: created, error } = await admin.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      user_metadata: { full_name: params.displayName },
    });
    if (error || !created.user) {
      throw new Error(error?.message ?? `Failed to create user ${params.email}`);
    }
    userId = created.user.id;
  } else {
    await admin.auth.admin.updateUserById(userId, {
      password: params.password,
      email_confirm: true,
    });
  }

  await admin.from("profiles").upsert(
    {
      id: userId,
      display_name: params.displayName,
      role: params.role,
    },
    { onConflict: "id" }
  );

  return userId;
}

export async function resetAndSeedDemoData(): Promise<{
  itemsInserted: number;
  matchesCreated: number;
  embeddedCount: number;
}> {
  const admin = createAdminClient();
  if (!admin) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is required for seeding");
  }

  const [ownerId, finderId] = await Promise.all([
    ensureDemoUser({ ...DEMO_USERS.owner, role: "user" }),
    ensureDemoUser({ ...DEMO_USERS.finder, role: "user" }),
    ensureDemoUser({ ...DEMO_USERS.admin, role: "admin" }),
  ]);

  // Clear existing demo tables cleanly
  await admin.from("agent_events").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("notifications").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("messages").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("handovers").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("verification_sessions").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("matches").delete().neq("id", "00000000-0000-0000-0000-000000000000");
  await admin.from("items").delete().neq("id", "00000000-0000-0000-0000-000000000000");

  const allSpecs: SeedItemSpec[] = [
    ...SEED_ITEMS,
    ...EXTRA_ITEMS.map((item, idx) => ({ ...item, key: `extra-${idx + 1}` })),
  ];

  const ai = getAiClient();
  const canEmbed = isGeminiConfigured();
  let embeddedCount = 0;
  const insertedLostIds: string[] = [];

  for (let i = 0; i < allSpecs.length; i += 1) {
    const spec = allSpecs[i]!;
    const coords = zoneCoords(
      spec.zoneId,
      ((i % 5) - 2) * 0.00025,
      (((i * 3) % 5) - 2) * 0.00025
    );
    const searchText = buildSearchText(
      spec.attributes,
      spec.title,
      spec.description
    );
    const timestamp = new Date(
      Date.now() - spec.hoursAgo * 60 * 60 * 1000
    ).toISOString();

    let embeddingLiteral: string | null = null;
    if (canEmbed) {
      const vec = await ai.embedText(searchText);
      if (vec) {
        embeddingLiteral = formatVectorLiteral(vec);
        embeddedCount += 1;
      }
    }

    const { data: inserted, error } = await admin
      .from("items")
      .insert({
        type: spec.type,
        reporter_id: spec.ownerRole === "owner" ? ownerId : finderId,
        title: spec.title,
        description: spec.description,
        status: "open",
        lost_or_found_at: timestamp,
        location_name: spec.locationName,
        lat: coords.lat,
        lng: coords.lng,
        zone: spec.zoneId,
        current_storage_location:
          spec.type === "found" ? (spec.storageLocation ?? "Campus Security Desk") : null,
        hidden_details: spec.type === "found" ? (spec.hiddenDetails ?? null) : null,
        image_urls: [],
        attributes: {
          ...spec.attributes,
          search_text: searchText,
        },
        search_text: searchText,
        embedding: embeddingLiteral,
        ai_status: "completed",
      })
      .select("id, type")
      .single();

    if (error || !inserted) {
      throw new Error(error?.message ?? `Failed inserting ${spec.title}`);
    }

    await logAgentEvent({
      itemId: inserted.id as string,
      agent: "IntakeAgent",
      status: "completed",
      inputSummary: `Seeded ${spec.type}: ${spec.title}`,
      outputSummary: `category=${spec.attributes.category ?? "other"}, embedded=${Boolean(embeddingLiteral)}`,
      durationMs: 120,
    });

    if (spec.key.endsWith("-lost")) {
      insertedLostIds.push(inserted.id as string);
    }
  }

  let matchesCreated = 0;
  for (const lostId of insertedLostIds) {
    const matchRes = await runMatchingAgent(lostId);
    matchesCreated += matchRes.surfacedCount;
  }

  return {
    itemsInserted: allSpecs.length,
    matchesCreated,
    embeddedCount,
  };
}

