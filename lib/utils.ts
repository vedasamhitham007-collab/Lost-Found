import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return "unknown time";
  const diffMs = Date.now() - date.getTime();
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  if (absSec < 60) return "just now";
  const mins = Math.floor(absSec / 60);
  if (mins < 60) return `${mins}m ${diffMs >= 0 ? "ago" : "from now"}`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ${diffMs >= 0 ? "ago" : "from now"}`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ${diffMs >= 0 ? "ago" : "from now"}`;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function formatDateTime(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function truncate(text: string, maxLen = 140): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Wrap untrusted user-supplied text in XML-like delimiters and strip delimiter lookalikes
 * to mitigate prompt injection inside LLM prompts.
 */
export function wrapUserData(label: string, value: string | null | undefined): string {
  if (!value) return `<${label}>(none provided)</${label}>`;
  const cleaned = value
    .replaceAll(`<${label}>`, "")
    .replaceAll(`</${label}>`, "")
    .replaceAll("<user_data>", "")
    .replaceAll("</user_data>", "")
    .trim();
  return `<${label}>\n${cleaned}\n</${label}>`;
}

