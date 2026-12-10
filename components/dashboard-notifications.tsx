"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, CheckCheck, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { createClient } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/env";
import type { NotificationRecord } from "@/lib/types/domain";
import { formatRelativeTime } from "@/lib/utils";

export function DashboardNotifications({
  userId,
  initialNotifications,
}: {
  userId: string;
  initialNotifications: NotificationRecord[];
}) {
  const [notifications, setNotifications] =
    useState<NotificationRecord[]>(initialNotifications);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`dashboard-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const next = payload.new as NotificationRecord;
          setNotifications((prev) =>
            prev.some((n) => n.id === next.id) ? prev : [next, ...prev]
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const markAllRead = async () => {
    setMarking(true);
    try {
      const res = await fetch("/api/notifications/mark-read", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      }
    } finally {
      setMarking(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div id="notifications" className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-teal-500" />
          <h2 className="text-lg font-semibold">Realtime Notifications</h2>
          {unreadCount > 0 && <Badge variant="default">{unreadCount} unread</Badge>}
        </div>
        {unreadCount > 0 && (
          <Button
            size="sm"
            variant="outline"
            disabled={marking}
            onClick={() => void markAllRead()}
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark all read
          </Button>
        )}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border)] p-6 text-center text-sm text-[var(--muted-foreground)]">
          No notifications yet. MatchingAgent and HandoverAgent updates will stream here in real time.
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => (
            <div
              key={n.id}
              className={`flex items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                n.read
                  ? "border-[var(--border)] bg-[var(--card)]"
                  : "border-teal-500/40 bg-teal-500/5"
              }`}
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold">{n.title}</span>
                  {!n.read && <Badge variant="default">New</Badge>}
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {n.body}
                </p>
                <span className="mt-1 block text-[11px] text-[var(--muted-foreground)]">
                  {formatRelativeTime(n.created_at)}
                </span>
              </div>
              {n.link && (
                <Link href={n.link}>
                  <Button size="sm" variant="ghost">
                    Open
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Button>
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

