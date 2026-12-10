import type { Metadata } from "next";
import { Inter, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/toaster";
import { Navbar } from "@/components/navbar";
import { AuroraBackground } from "@/components/aurora-background";
import { PageTransition } from "@/components/page-transition";
import { ErrorBoundary } from "@/components/error-boundary";
import { getCurrentProfile, getCurrentUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-heading",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ReFind — AI-Powered Lost & Found",
  description:
    "Autonomous multi-agent lost & found platform matching items by vision, embeddings, location, and ownership verification.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getCurrentUser();
  const profile = user ? await getCurrentProfile() : null;

  let unreadCount = 0;
  if (user) {
    const supabase = await createClient();
    if (supabase) {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("read", false);
      unreadCount = count ?? 0;
    }
  }

  return (
    <html
      lang="en"
      className={`dark ${inter.variable} ${spaceGrotesk.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">
        <ThemeProvider>
          <ToastProvider>
            <AuroraBackground />
            <div className="relative flex min-h-screen flex-col">
              <Navbar
                userEmail={user?.email ?? null}
                userName={profile?.display_name ?? null}
                avatarUrl={profile?.avatar_url ?? null}
                userId={user?.id ?? null}
                isAdmin={profile?.role === "admin"}
                initialUnreadCount={unreadCount}
              />
              <main className="flex-1 pt-2">
                <ErrorBoundary>
                  <PageTransition>{children}</PageTransition>
                </ErrorBoundary>
              </main>
              <footer className="mt-16 border-t border-[var(--border)] bg-[var(--card)]/40 py-6 text-center text-xs text-[var(--muted-foreground)] backdrop-blur-md">
                <div className="mx-auto max-w-7xl px-4">
                  ReFind • Privacy-first AI Lost &amp; Found • Hidden item details &amp; storage locations stay private until ownership verification passes.
                </div>
              </footer>
            </div>
          </ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
