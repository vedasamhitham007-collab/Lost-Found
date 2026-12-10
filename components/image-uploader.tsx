"use client";

import React, { useRef, useState } from "react";
import { ImagePlus, Loader2, Trash2, UploadCloud } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import { useToast } from "@/components/toaster";
import { cn } from "@/lib/utils";

interface ImageUploaderProps {
  userId: string;
  value: string[];
  onChange: (urls: string[]) => void;
  maxImages?: number;
  scanning?: boolean;
}

export function ImageUploader({
  userId,
  value,
  onChange,
  maxImages = 3,
  scanning = false,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const { toast } = useToast();

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (!isSupabaseConfigured()) {
      toast({
        title: "Storage unavailable",
        description: "Configure Supabase env vars to upload images.",
        variant: "error",
      });
      return;
    }

    const remaining = maxImages - value.length;
    if (remaining <= 0) {
      toast({
        title: `Maximum ${maxImages} photos allowed`,
        variant: "error",
      });
      return;
    }

    const selected = Array.from(files).slice(0, remaining);
    setUploading(true);
    const supabase = createClient();
    const uploadedUrls: string[] = [];

    try {
      for (const file of selected) {
        if (!file.type.startsWith("image/")) {
          toast({
            title: "Unsupported file",
            description: `${file.name} is not an image file.`,
            variant: "error",
          });
          continue;
        }
        if (file.size > 5 * 1024 * 1024) {
          toast({
            title: "File too large",
            description: `${file.name} exceeds the 5 MB limit.`,
            variant: "error",
          });
          continue;
        }

        const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
        const path = `${userId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await supabase.storage
          .from("item-images")
          .upload(path, file, {
            cacheControl: "3600",
            upsert: false,
          });

        if (error) {
          toast({
            title: "Upload failed",
            description: error.message,
            variant: "error",
          });
          continue;
        }

        const { data } = supabase.storage.from("item-images").getPublicUrl(path);
        if (data?.publicUrl) {
          uploadedUrls.push(data.publicUrl);
        }
      }

      if (uploadedUrls.length > 0) {
        onChange([...value, ...uploadedUrls]);
        toast({
          title: `Uploaded ${uploadedUrls.length} photo${uploadedUrls.length > 1 ? "s" : ""}`,
          variant: "success",
        });
      }
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const removeUrl = (urlToRemove: string) => {
    onChange(value.filter((u) => u !== urlToRemove));
  };

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        aria-label="Upload item photos"
        className={cn(
          "relative flex cursor-pointer flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed p-7 text-center transition-all duration-200",
          dragging
            ? "scale-[1.01] border-teal-400 bg-teal-500/15 shadow-[0_0_32px_-4px_rgba(45,212,191,0.5)]"
            : "border-teal-400/35 bg-[var(--muted)]/35 shadow-[0_0_24px_-10px_rgba(45,212,191,0.28)] hover:border-teal-400/70 hover:bg-[var(--muted)]/60"
        )}
      >
        {(uploading || scanning) && (
          <div
            aria-hidden="true"
            className="scan-line pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-teal-400 to-transparent shadow-[0_0_14px_rgba(45,212,191,0.9)]"
          />
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          multiple
          className="hidden"
          onChange={(e) => void handleFiles(e.target.files)}
        />
        {uploading ? (
          <>
            <Loader2 className="h-8 w-8 animate-spin text-teal-500" />
            <p className="mt-2 text-sm font-medium">Uploading to secure storage...</p>
          </>
        ) : (
          <>
            <UploadCloud className="h-8 w-8 text-teal-600 dark:text-teal-400" />
            <p className="mt-2 text-sm font-medium">
              Drag &amp; drop photos here, or click to browse
            </p>
            <p className="mt-1 text-xs text-[var(--muted-foreground)]">
              Up to {maxImages} images (PNG, JPG, WebP • max 5 MB each)
            </p>
          </>
        )}
      </div>

      {value.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {value.map((url, idx) => (
            <div
              key={url}
              className="group relative aspect-square overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--muted)] shadow-sm"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Uploaded item photo ${idx + 1}`}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {scanning && (
                <div
                  aria-hidden="true"
                  className="scan-line pointer-events-none absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-teal-400 to-transparent shadow-[0_0_16px_rgba(45,212,191,0.95)]"
                />
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  removeUrl(url);
                }}
                aria-label={`Remove photo ${idx + 1}`}
                className="absolute right-1.5 top-1.5 rounded-lg bg-black/70 p-1.5 text-white opacity-90 transition hover:bg-red-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
          {value.length < maxImages && (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-xs text-[var(--muted-foreground)] hover:border-teal-500 hover:text-teal-600 cursor-pointer"
            >
              <ImagePlus className="mb-1 h-5 w-5" />
              Add more
            </button>
          )}
        </div>
      )}
    </div>
  );
}

