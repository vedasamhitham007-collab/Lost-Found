"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Compass,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  Moon,
  PlusCircle,
  Search,
  Shield,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";
import { cn } from "@/lib/utils";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

interface NavbarProps {
  userEmail?: string | null;
  userName?: string | null;
  avatarUrl?: string | null;
  userId?: string | null;
  isAdmin?: boolean;
  initialUnreadCount?: number;
}

export function Navbar({
  userEmail,
  userName,
  avatarUrl,
  userId,
  isAdmin = false,
  initialUnreadCount = 0,
}: NavbarProps) {
  const pathname = usePathname();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [liveUnreadCount, setLiveUnreadCount] = useState<number | null>(null);
  const unreadCount = liveUnreadCount ?? initialUnreadCount;

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 14);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!userId || !isSupabaseConfigured()) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`navbar-notifications-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        async () => {
          const { count } = await supabase
            .from("notifications")
            .select("id", { count: "exact", head: true })
            .eq("user_id", userId)
            .eq("read", false);
          if (typeof count === "number") {
            setLiveUnreadCount(count);
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId]);

  const handleSignOut = async () => {
    if (!isSupabaseConfigured()) return;
    const supabase = createClient();
    await supabase.auth.signOut();
    window.location.assign(window.location.origin);
  };

  const navLinks = [
    { href: "/browse", label: "Browse Found", icon: Search },
    { href: "/report/lost", label: "Report Lost", icon: Compass },
    { href: "/report/found", label: "Report Found", icon: PlusCircle },
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/demo", label: "Demo", icon: Sparkles },
  ];

  if (isAdmin) {
    navLinks.push({ href: "/admin", label: "Admin", icon: Shield });
  }

  return (
    <header className="sticky top-3 z-40 mx-auto w-full max-w-7xl px-3 sm:px-6 lg:px-8">
      <div
        className={cn(
          "flex h-15 items-center justify-between rounded-2xl border px-4 transition-all duration-300",
          scrolled
            ? "border-teal-400/25 bg-[var(--card)]/90 shadow-[0_14px_40px_-10px_rgba(2,6,23,0.6)] backdrop-blur-2xl"
            : "border-[var(--border)] bg-[var(--card)]/70 shadow-sm backdrop-blur-md"
        )}
      >
        <div className="flex items-center gap-5">
          <Link href="/" className="flex items-center gap-2.5 font-bold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 via-teal-500 to-indigo-600 text-white shadow-[0_0_18px_rgba(45,212,191,0.45)]">
              <Sparkles className="h-5 w-5" />
            </span>
            <span className="font-heading text-lg text-[var(--foreground)]">
              Re<span className="text-teal-500 dark:text-teal-400">Find</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Main navigation">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium transition-all",
                    active
                      ? "border border-teal-400/25 bg-teal-500/15 text-teal-800 shadow-[0_0_16px_-4px_rgba(45,212,191,0.35)] dark:text-teal-200"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark or light theme"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)]/70 text-[var(--muted-foreground)] transition hover:border-teal-400/40 hover:text-[var(--foreground)] cursor-pointer"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>

          {userEmail ? (
            <>
              <Link
                href="/dashboard#notifications"
                aria-label="Notifications"
                className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card)]/70 text-[var(--muted-foreground)] transition hover:border-teal-400/40 hover:text-[var(--foreground)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-gradient-to-r from-teal-400 to-indigo-500 px-1 text-[10px] font-bold text-slate-950">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
              <div className="flex items-center gap-2">
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={avatarUrl}
                    alt={userName ?? userEmail}
                    className="h-8 w-8 rounded-full border border-teal-400/40 object-cover shadow-sm"
                  />
                ) : (
                  <span className="flex h-8 w-8 items-center justify-center rounded-full border border-teal-400/30 bg-teal-500/15 text-xs font-semibold text-teal-700 dark:text-teal-200">
                    {(userName ?? userEmail).slice(0, 1).toUpperCase()}
                  </span>
                )}
                <span className="hidden max-w-[140px] truncate text-xs font-medium text-[var(--muted-foreground)] lg:inline">
                  {userName ?? userEmail}
                </span>
              </div>
              <Button variant="outline" size="sm" onClick={handleSignOut}>
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button size="sm" variant="default">
                <LogIn className="h-3.5 w-3.5" />
                Sign in
              </Button>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle mobile menu"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border)] md:hidden cursor-pointer"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="glass-card mt-2 p-3 md:hidden">
          <div className="flex flex-col gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    "flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium",
                    active
                      ? "bg-teal-500/15 text-teal-700 dark:text-teal-200"
                      : "text-[var(--muted-foreground)] hover:bg-[var(--muted)]"
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
            {userEmail && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  void handleSignOut();
                }}
                className="mt-2 flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-red-500 hover:bg-red-500/10"
              >
                <LogOut className="h-4 w-4" />
                Sign out ({userName ?? userEmail})
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
