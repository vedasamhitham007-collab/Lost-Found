"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Lock, MapPin, Search, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { TiltCard } from "@/components/ui/tilt-card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { CAMPUS_ZONES, CATEGORY_LABELS, ITEM_CATEGORIES } from "@/lib/constants";
import type { SafePublicItem } from "@/lib/types/domain";
import { formatDateTime } from "@/lib/utils";

interface SearchItem extends SafePublicItem {
  cosine_similarity?: number;
}

export function BrowseClient({
  initialItems,
}: {
  initialItems: SearchItem[];
}) {
  const [items, setItems] = useState<SearchItem[]>(initialItems);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [color, setColor] = useState("");
  const [zone, setZone] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<"semantic" | "keyword" | "recent">("recent");

  const runSearch = async (params?: {
    q?: string;
    category?: string;
    color?: string;
    zone?: string;
    dateFrom?: string;
  }) => {
    const queryQ = params?.q ?? q;
    const queryCat = params?.category ?? category;
    const queryColor = params?.color ?? color;
    const queryZone = params?.zone ?? zone;
    const queryDate = params?.dateFrom ?? dateFrom;

    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (queryQ.trim()) sp.set("q", queryQ.trim());
      if (queryCat) sp.set("category", queryCat);
      if (queryColor.trim()) sp.set("color", queryColor.trim());
      if (queryZone) sp.set("zone", queryZone);
      if (queryDate) sp.set("dateFrom", queryDate);

      const res = await fetch(`/api/search?${sp.toString()}`);
      const data = (await res.json()) as {
        items?: SearchItem[];
        mode?: "semantic" | "keyword" | "recent";
      };
      setItems(data.items ?? []);
      setMode(data.mode ?? "recent");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      if (category || color || zone || dateFrom) {
        void runSearch();
      }
    }, 150);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, zone, dateFrom]);

  const clearAll = () => {
    setQ("");
    setCategory("");
    setColor("");
    setZone("");
    setDateFrom("");
    void runSearch({ q: "", category: "", color: "", zone: "", dateFrom: "" });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <Badge variant="indigo">
            <Sparkles className="h-3.5 w-3.5" />
            Public Found Gallery
          </Badge>
          <h1 className="mt-2 text-3xl font-bold tracking-tight">
            Browse Found Items
          </h1>
          <p className="mt-1 text-sm text-[var(--muted-foreground)]">
            Search semantically (e.g., &ldquo;black wallet with a blue strap&rdquo;). Hidden verification details and exact storage locations remain private until verified.
          </p>
        </div>

        <Link href="/report/lost">
          <Button>Lost something? Report it</Button>
        </Link>
      </div>

      {/* Search & Filters */}
      <Card className="mb-8">
        <CardContent className="space-y-4 p-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[var(--muted-foreground)]" />
              <Input
                placeholder='Semantic search: e.g. "black wallet with blue strap" or "silver water bottle"'
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9"
              />
            </div>
            <Button type="submit" disabled={loading}>
              Search
            </Button>
            {(q || category || color || zone || dateFrom) && (
              <Button type="button" variant="outline" onClick={clearAll}>
                <X className="h-4 w-4" />
                Reset
              </Button>
            )}
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="flex h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            >
              <option value="">All Categories</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c] ?? c}
                </option>
              ))}
            </select>

            <Input
              aria-label="Filter by color"
              placeholder="Color (e.g. black, blue)"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              onBlur={() => void runSearch()}
            />

            <select
              aria-label="Filter by campus zone"
              value={zone}
              onChange={(e) => setZone(e.target.value)}
              className="flex h-10 rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
            >
              <option value="">All Campus Zones</option>
              {CAMPUS_ZONES.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.shortName}
                </option>
              ))}
            </select>

            <Input
              aria-label="Found after date"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-between text-xs text-[var(--muted-foreground)]">
            <span>
              Showing {items.length} found item{items.length === 1 ? "" : "s"}
              {mode === "semantic" && " • Ranked by vector semantic similarity"}
              {mode === "keyword" && " • Keyword search"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3 w-3 text-teal-500" />
              Hidden details protected
            </span>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx}>
              <CardContent className="space-y-3 p-4">
                <Skeleton className="aspect-video w-full" />
                <Skeleton className="h-5 w-2/3" />
                <Skeleton className="h-4 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : items.length === 0 ? (
        <Card>
          <CardContent className="p-12 text-center">
            <Search className="mx-auto h-10 w-10 text-[var(--muted-foreground)]" />
            <h3 className="mt-3 text-lg font-semibold">No matching found items</h3>
            <p className="mt-1 text-sm text-[var(--muted-foreground)]">
              Try broadening your search filters, or submit a lost item report so MatchingAgent notifies you as soon as a match is turned in.
            </p>
            <div className="mt-4 flex justify-center gap-3">
              <Button variant="outline" onClick={clearAll}>
                Clear Filters
              </Button>
              <Link href="/report/lost">
                <Button>Report Lost Item</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const zoneLabel =
              CAMPUS_ZONES.find((z) => z.id === item.zone)?.shortName ?? item.zone;
            const sim =
              typeof item.cosine_similarity === "number"
                ? Math.round(item.cosine_similarity * 100)
                : null;
            return (
              <Link key={item.id} href={`/items/${item.id}`} className="block h-full">
                <TiltCard className="h-full overflow-hidden">
                  <div className="relative aspect-video bg-[var(--muted)]">
                    {item.image_urls[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={item.image_urls[0]}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-teal-500/10 to-indigo-500/10 text-xs text-[var(--muted-foreground)]">
                        <Sparkles className="h-5 w-5 text-teal-400/70" />
                        <span>No photo attached</span>
                      </div>
                    )}
                    {sim !== null && (
                      <Badge
                        variant="default"
                        className="absolute right-2.5 top-2.5 bg-slate-950/80 text-teal-300 backdrop-blur-md"
                      >
                        {sim}% semantic match
                      </Badge>
                    )}
                  </div>
                  <CardContent className="p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {item.attributes?.category && (
                        <Badge variant="indigo">
                          {CATEGORY_LABELS[item.attributes.category] ??
                            item.attributes.category}
                        </Badge>
                      )}
                      {item.attributes?.primary_color && (
                        <Badge variant="muted">{item.attributes.primary_color}</Badge>
                      )}
                    </div>
                    <h2 className="mt-2 line-clamp-1 font-heading font-semibold">{item.title}</h2>
                    <p className="mt-1 line-clamp-2 text-xs text-[var(--muted-foreground)]">
                      {item.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between border-t border-[var(--border)] pt-3 text-[11px] text-[var(--muted-foreground)]">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3 w-3 text-teal-400" />
                        {zoneLabel}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="h-3 w-3 text-indigo-400" />
                        {formatDateTime(item.lost_or_found_at)}
                      </span>
                    </div>
                  </CardContent>
                </TiltCard>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

