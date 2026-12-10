"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Lock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { ImageUploader } from "@/components/image-uploader";
import { LocationPicker } from "@/components/location-picker";
import { useToast } from "@/components/toaster";
import { CAMPUS_ZONES, CATEGORY_LABELS, ITEM_CATEGORIES } from "@/lib/constants";
import type { ExtractedAttributes, ItemType } from "@/lib/types/domain";

interface ReportItemFormProps {
  type: ItemType;
  userId: string;
}

function defaultLocalDatetime() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return now.toISOString().slice(0, 16);
}

export function ReportItemForm({ type, userId }: ReportItemFormProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [lostOrFoundAt, setLostOrFoundAt] = useState(defaultLocalDatetime);

  const defaultZone = CAMPUS_ZONES[0]!;
  const [zone, setZone] = useState(defaultZone.id);
  const [lat, setLat] = useState<number>(defaultZone.lat);
  const [lng, setLng] = useState<number>(defaultZone.lng);
  const [locationName, setLocationName] = useState(defaultZone.name);
  const [currentStorageLocation, setCurrentStorageLocation] = useState("");
  const [hiddenDetails, setHiddenDetails] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [attributes, setAttributes] = useState<ExtractedAttributes | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isFound = type === "found";

  const validateStep1 = () => {
    if (title.trim().length < 3) {
      toast({ title: "Add a short title (at least 3 characters)", variant: "error" });
      return false;
    }
    if (description.trim().length < 10) {
      toast({
        title: "Add a clearer description (at least 10 characters)",
        variant: "error",
      });
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    if (locationName.trim().length < 2) {
      toast({ title: "Specify where the item was lost or found", variant: "error" });
      return false;
    }
    if (isFound && currentStorageLocation.trim().length < 2) {
      toast({
        title: "Specify where the found item is currently kept",
        description: "e.g., Security desk, Block A or With me",
        variant: "error",
      });
      return false;
    }
    return true;
  };

  const runPreviewAnalysis = async () => {
    setStep(3);
    setAnalyzing(true);
    setAiError(null);
    try {
      const res = await fetch("/api/ai/analyze-preview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: title.trim(),
          description: description.trim(),
          locationName: locationName.trim(),
          zone,
          imageUrls,
        }),
      });
      const data = (await res.json()) as {
        attributes?: ExtractedAttributes;
        usedFallback?: boolean;
        errorMessage?: string;
        error?: string;
      };
      if (!res.ok || !data.attributes) {
        throw new Error(data.error ?? "AI analysis failed");
      }
      setAttributes(data.attributes);
      if (data.usedFallback && data.errorMessage) {
        setAiError(data.errorMessage);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : "AI analysis unavailable");
      setAttributes({
        category: "other",
        subcategory: null,
        brand: null,
        model: null,
        primary_color: null,
        secondary_colors: [],
        material: null,
        size: null,
        distinctive_features: [],
        condition: null,
        text_on_item: null,
        summary: title.trim(),
        search_text: `${title} ${description}`.trim(),
        needs_clarification: false,
        clarification_questions: [],
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/items", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type,
          title: title.trim(),
          description: description.trim(),
          lost_or_found_at: new Date(lostOrFoundAt).toISOString(),
          location_name: locationName.trim(),
          lat,
          lng,
          zone,
          current_storage_location: isFound
            ? currentStorageLocation.trim()
            : null,
          hidden_details: isFound && hiddenDetails.trim() ? hiddenDetails.trim() : null,
          image_urls: imageUrls,
          attributes_override: attributes ?? undefined,
        }),
      });
      const data = (await res.json()) as {
        item?: { id: string };
        matchesCreated?: number;
        error?: string;
      };
      if (!res.ok || !data.item) {
        throw new Error(data.error ?? "Failed to submit report");
      }

      toast({
        title: `${isFound ? "Found" : "Lost"} item reported!`,
        description:
          data.matchesCreated && data.matchesCreated > 0
            ? `MatchingAgent found ${data.matchesCreated} candidate match(es)!`
            : "IntakeAgent indexed your item and queued matching.",
        variant: "success",
      });
      router.push(`/items/${data.item.id}`);
      router.refresh();
    } catch (err) {
      toast({
        title: "Submission error",
        description: err instanceof Error ? err.message : "Please try again",
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="mb-6">
        <Badge variant={isFound ? "indigo" : "default"}>
          {isFound ? "Found Item Report" : "Lost Item Report"}
        </Badge>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">
          {isFound ? "Report an Item You Found" : "Report an Item You Lost"}
        </h1>
        <p className="mt-1 text-sm text-[var(--muted-foreground)]">
          {isFound
            ? "Upload photos and optionally add private hidden details only the real owner knows."
            : "Describe what you lost and where. Our Intake and Matching agents will scan open found items immediately."}
        </p>
      </div>

      {/* Stepper */}
      <div className="mb-6 grid grid-cols-3 gap-2">
        {[
          { num: 1, label: "1. Photos & Details" },
          { num: 2, label: "2. Location & Privacy" },
          { num: 3, label: "3. AI Review & Confirm" },
        ].map((s) => (
          <div
            key={s.num}
            className={`rounded-xl border px-3 py-2 text-center text-xs font-medium ${
              step === s.num
                ? "border-teal-500 bg-teal-500/10 text-teal-700 dark:text-teal-300"
                : step > s.num
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                  : "border-[var(--border)] text-[var(--muted-foreground)]"
            }`}
          >
            {s.label}
          </div>
        ))}
      </div>

      <Card gradient>
        <CardHeader>
          <CardTitle>
            {step === 1 && "Photos & Item Description"}
            {step === 2 && "Where & When"}
            {step === 3 && "AI Attribute Extraction"}
          </CardTitle>
          <CardDescription>
            {step === 1 &&
              "Clear descriptions and photos help Gemini Vision extract brand, color, and OCR text."}
            {step === 2 &&
              "Select the nearest campus zone and fine-tune the map pin."}
            {step === 3 &&
              "Confirm or adjust the attributes extracted by IntakeAgent before matching."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium">
                  Photos {isFound ? "(recommended, up to 3)" : "(optional, up to 3)"}
                </label>
                <ImageUploader
                  userId={userId}
                  value={imageUrls}
                  onChange={setImageUrls}
                />
              </div>

              <div>
                <label htmlFor="item-title" className="mb-1.5 block text-xs font-medium">
                  Short Item Title
                </label>
                <Input
                  id="item-title"
                  placeholder={
                    isFound
                      ? "e.g., Black leather wallet with campus sticker"
                      : "e.g., Navy Herschel backpack"
                  }
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="item-desc" className="mb-1.5 block text-xs font-medium">
                  Detailed Description
                </label>
                <Textarea
                  id="item-desc"
                  rows={4}
                  placeholder="Include brand, color, size, scratches, stickers, text on item, or contents..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div>
                <label htmlFor="item-time" className="mb-1.5 block text-xs font-medium">
                  {isFound ? "When did you find it?" : "When did you last see it?"}
                </label>
                <Input
                  id="item-time"
                  type="datetime-local"
                  value={lostOrFoundAt}
                  onChange={(e) => setLostOrFoundAt(e.target.value)}
                />
              </div>

              <div className="flex justify-end">
                <Button
                  type="button"
                  onClick={() => {
                    if (validateStep1()) setStep(2);
                  }}
                >
                  Next: Location
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <LocationPicker
                zone={zone}
                lat={lat}
                lng={lng}
                locationName={locationName}
                onChange={(next) => {
                  setZone(next.zone);
                  setLat(next.lat);
                  setLng(next.lng);
                  if (next.locationName !== undefined) {
                    setLocationName(next.locationName);
                  }
                }}
              />

              <div>
                <label htmlFor="location-name" className="mb-1.5 block text-xs font-medium">
                  Specific Location Spot
                </label>
                <Input
                  id="location-name"
                  placeholder="e.g., 2nd floor quiet study table near north window"
                  value={locationName}
                  onChange={(e) => setLocationName(e.target.value)}
                />
              </div>

              {isFound && (
                <>
                  <div>
                    <label
                      htmlFor="storage-location"
                      className="mb-1.5 block text-xs font-medium"
                    >
                      Where is the item currently kept? (Hidden until verified)
                    </label>
                    <Input
                      id="storage-location"
                      placeholder="e.g., Security desk, Block A"
                      value={currentStorageLocation}
                      onChange={(e) => setCurrentStorageLocation(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="hidden-details"
                      className="mb-1.5 block text-xs font-medium"
                    >
                      Hidden Verification Details (Optional, NEVER shown publicly)
                    </label>
                    <Textarea
                      id="hidden-details"
                      rows={3}
                      placeholder="e.g., Lock screen has a golden retriever photo; inside zipper pocket has a blue train ticket."
                      value={hiddenDetails}
                      onChange={(e) => setHiddenDetails(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="flex items-start gap-2.5 rounded-xl border border-teal-500/25 bg-teal-500/5 p-3 text-xs text-[var(--muted-foreground)]">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                <span>
                  Privacy Notice: Your contact info, exact storage location, and hidden verification details are strictly private and only used server-side by VerificationAgent and HandoverAgent after ownership is confirmed.
                </span>
              </div>

              <div className="flex items-center justify-between">
                <Button type="button" variant="outline" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" />
                  Back
                </Button>
                <Button
                  type="button"
                  onClick={() => {
                    if (validateStep2()) void runPreviewAnalysis();
                  }}
                >
                  <Sparkles className="h-4 w-4" />
                  Analyze with AI
                </Button>
              </div>
            </div>
          )}

          {step === 3 && (
            <form onSubmit={handleSubmit} className="space-y-5">
              {analyzing ? (
                <div className="relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-teal-400/35 bg-gradient-to-br from-teal-500/10 via-indigo-500/5 to-violet-500/10 py-12 text-center">
                  <div
                    aria-hidden="true"
                    className="scan-line pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r from-transparent via-teal-400 to-transparent shadow-[0_0_18px_rgba(45,212,191,0.9)]"
                  />
                  {imageUrls.length > 0 && (
                    <div className="mb-4 flex gap-3">
                      {imageUrls.map((url, idx) => (
                        <div
                          key={url}
                          className="relative h-20 w-20 overflow-hidden rounded-xl border border-teal-400/40 shadow-md"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={url}
                            alt={`Scanning photo ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <div
                            aria-hidden="true"
                            className="scan-line pointer-events-none absolute inset-x-0 top-0 h-1 bg-teal-400 shadow-[0_0_12px_#2dd4bf]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                  <Loader2 className="h-10 w-10 animate-spin text-teal-400" />
                  <p className="mt-3 font-heading text-sm font-semibold">
                    AI is analyzing your photo and description...
                  </p>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    IntakeAgent is extracting brand, colors, OCR text, and distinctive features.
                  </p>
                </div>
              ) : (
                attributes && (
                  <>
                    {aiError && (
                      <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>
                          AI used fallback mode ({aiError}). You can still confirm your attributes below or retry analysis later.
                        </span>
                      </div>
                    )}

                    {attributes.needs_clarification &&
                      attributes.clarification_questions.length > 0 && (
                        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3.5 text-xs">
                          <p className="font-semibold text-indigo-700 dark:text-indigo-300">
                            IntakeAgent suggests adding more detail:
                          </p>
                          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[var(--muted-foreground)]">
                            {attributes.clarification_questions.map((q) => (
                              <li key={q}>{q}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="attr-category"
                          className="mb-1.5 block text-xs font-medium"
                        >
                          Category
                        </label>
                        <select
                          id="attr-category"
                          value={attributes.category}
                          onChange={(e) =>
                            setAttributes({ ...attributes, category: e.target.value })
                          }
                          className="flex h-10 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 text-sm"
                        >
                          {ITEM_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_LABELS[cat] ?? cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="attr-color"
                          className="mb-1.5 block text-xs font-medium"
                        >
                          Primary Color
                        </label>
                        <Input
                          id="attr-color"
                          value={attributes.primary_color ?? ""}
                          placeholder="e.g., black, navy, silver"
                          onChange={(e) =>
                            setAttributes({
                              ...attributes,
                              primary_color: e.target.value || null,
                            })
                          }
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="attr-brand"
                          className="mb-1.5 block text-xs font-medium"
                        >
                          Brand
                        </label>
                        <Input
                          id="attr-brand"
                          value={attributes.brand ?? ""}
                          placeholder="e.g., Apple, Herschel, Hydro Flask"
                          onChange={(e) =>
                            setAttributes({
                              ...attributes,
                              brand: e.target.value || null,
                            })
                          }
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="attr-model"
                          className="mb-1.5 block text-xs font-medium"
                        >
                          Model / Material
                        </label>
                        <Input
                          id="attr-model"
                          value={attributes.model ?? attributes.material ?? ""}
                          placeholder="e.g., Pro 2, leather, stainless steel"
                          onChange={(e) =>
                            setAttributes({
                              ...attributes,
                              model: e.target.value || null,
                            })
                          }
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="attr-text"
                          className="mb-1.5 block text-xs font-medium"
                        >
                          Visible Text / OCR / Engraving
                        </label>
                        <Input
                          id="attr-text"
                          value={attributes.text_on_item ?? ""}
                          placeholder="Any printed text, initials, or stickers"
                          onChange={(e) =>
                            setAttributes({
                              ...attributes,
                              text_on_item: e.target.value || null,
                            })
                          }
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label
                          htmlFor="attr-features"
                          className="mb-1.5 block text-xs font-medium"
                        >
                          Distinctive Features (comma-separated)
                        </label>
                        <Input
                          id="attr-features"
                          value={attributes.distinctive_features.join(", ")}
                          placeholder="e.g., small scratch on corner, blue carabiner"
                          onChange={(e) =>
                            setAttributes({
                              ...attributes,
                              distinctive_features: e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setStep(2)}
                        disabled={submitting}
                      >
                        <ArrowLeft className="h-4 w-4" />
                        Back
                      </Button>
                      <Button type="submit" disabled={submitting}>
                        {submitting ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Submitting &amp; Matching...
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="h-4 w-4" />
                            Confirm &amp; Find Matches
                          </>
                        )}
                      </Button>
                    </div>
                  </>
                )
              )}
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

