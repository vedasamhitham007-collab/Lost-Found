export interface CampusZone {
  id: string;
  name: string;
  shortName: string;
  lat: number;
  lng: number;
  description: string;
}

export const CAMPUS_ZONES: CampusZone[] = [
  {
    id: "main-library",
    name: "Central Library & Study Commons",
    shortName: "Library",
    lat: 37.4275,
    lng: -122.1702,
    description: "Main reading rooms, study pods, and basement café",
  },
  {
    id: "student-union",
    name: "Student Union & Food Court",
    shortName: "Student Union",
    lat: 37.4241,
    lng: -122.1707,
    description: "Dining hall, lounges, auditorium, and atrium",
  },
  {
    id: "engineering-quad",
    name: "Engineering Quad (Block A-D)",
    shortName: "Engineering Quad",
    lat: 37.4282,
    lng: -122.1735,
    description: "Lecture halls, maker labs, and Block A security desk",
  },
  {
    id: "athletics-center",
    name: "Athletics & Recreation Center",
    shortName: "Athletics",
    lat: 37.4312,
    lng: -122.1632,
    description: "Gym, pool lockers, courts, and stadium bleachers",
  },
  {
    id: "transit-plaza",
    name: "North Transit & Bike Plaza",
    shortName: "Transit Plaza",
    lat: 37.4301,
    lng: -122.1684,
    description: "Shuttle stops, bike racks, and north visitor lot",
  },
];

export const ITEM_CATEGORIES = [
  "wallet",
  "phone",
  "electronics",
  "earbuds",
  "keys",
  "id_card",
  "bag",
  "bottle",
  "book",
  "clothing",
  "accessories",
  "other",
] as const;

export type ItemCategory = (typeof ITEM_CATEGORIES)[number];

export const CATEGORY_LABELS: Record<string, string> = {
  wallet: "Wallet / Purse",
  phone: "Phone / Tablet",
  electronics: "Electronics / Charger",
  earbuds: "Earbuds / Headphones",
  keys: "Keys / Keychain",
  id_card: "ID / Access Card",
  bag: "Backpack / Bag",
  bottle: "Water Bottle / Tumbler",
  book: "Book / Notebook",
  clothing: "Jacket / Clothing",
  accessories: "Glasses / Watch / Jewelry",
  other: "Other",
};

export const DEMO_USERS = {
  owner: {
    email: "alex.owner@refind.demo",
    password: "ReFindDemoOwner2026!",
    displayName: "Alex Rivera (Lost Owner)",
  },
  finder: {
    email: "sam.finder@refind.demo",
    password: "ReFindDemoFinder2026!",
    displayName: "Sam Chen (Campus Finder)",
  },
  admin: {
    email: "admin@refind.demo",
    password: "ReFindDemoAdmin2026!",
    displayName: "Jordan Patel (Campus Admin)",
  },
} as const;

