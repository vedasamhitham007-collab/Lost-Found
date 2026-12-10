import Link from "next/link";
import {
  ArrowRight,
  BrainCircuit,
  CheckCircle2,
  Compass,
  Lock,
  PlusCircle,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { TiltCard } from "@/components/ui/tilt-card";
import { Hero3D } from "@/components/hero-3d";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

async function getStats(): Promise<{
  total_items: number;
  total_matches: number;
  total_returned: number;
}> {
  const supabase = await createClient();
  if (!supabase) {
    return { total_items: 0, total_matches: 0, total_returned: 0 };
  }
  try {
    const { data, error } = await supabase.rpc("get_platform_stats");
    if (error || !data) {
      return { total_items: 0, total_matches: 0, total_returned: 0 };
    }
    return {
      total_items: Number(data.total_items ?? 0),
      total_matches: Number(data.total_matches ?? 0),
      total_returned: Number(data.total_returned ?? 0),
    };
  } catch {
    return { total_items: 0, total_matches: 0, total_returned: 0 };
  }
}

export default async function HomePage() {
  const stats = await getStats();

  const pipelineSteps = [
    {
      icon: Sparkles,
      title: "1. Intake Agent",
      desc: "Analyzes photos & descriptions with Gemini Vision + OCR, extracts structured attributes, and builds a 768-dim embedding.",
      accent: "text-teal-400 bg-teal-500/15 border-teal-400/25",
    },
    {
      icon: BrainCircuit,
      title: "2. Matching Agent",
      desc: "Runs pgvector similarity + weighted scoring (semantic 40%, attributes 25%, location 20%, time 15%) with AI reasoning.",
      accent: "text-indigo-400 bg-indigo-500/15 border-indigo-400/25",
    },
    {
      icon: ShieldCheck,
      title: "3. Verification Agent",
      desc: "Generates 3 ownership questions from the finder's hidden details and judges answers semantically without leaking secrets.",
      accent: "text-violet-400 bg-violet-500/15 border-violet-400/25",
    },
    {
      icon: QrCode,
      title: "4. Handover Agent",
      desc: "Unlocks private Realtime chat, schedules pickup, and issues a one-time 6-digit code & QR to confirm safe return.",
      accent: "text-emerald-400 bg-emerald-500/15 border-emerald-400/25",
    },
  ];

  return (
    <div className="relative overflow-hidden">
      <section className="mx-auto max-w-7xl px-4 pb-16 pt-10 sm:px-6 lg:px-8 lg:pt-14">
        {/* Two-column 3D Hero */}
        <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Badge variant="default" className="mb-4 px-3.5 py-1">
              <Sparkles className="h-3.5 w-3.5" />
              Autonomous Multi-Agent Lost &amp; Found
            </Badge>
            <h1 className="font-heading text-4xl font-bold tracking-tight text-[var(--foreground)] sm:text-5xl lg:text-6xl">
              Lost it? Found it?{" "}
              <span className="bg-gradient-to-r from-teal-400 via-cyan-300 to-indigo-400 bg-clip-text text-transparent">
                Let AI connect you.
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--muted-foreground)] sm:text-lg">
              ReFind replaces manual lost-and-found spreadsheets with an autonomous agent pipeline: multimodal attribute extraction, vector + geospatial matching, zero-leak ownership verification, and QR-confirmed handover.
            </p>

            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row">
              <Link href="/report/lost" className="w-full sm:w-auto">
                <Button size="lg" className="w-full sm:w-auto">
                  <Compass className="h-5 w-5" />
                  I Lost Something
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/report/found" className="w-full sm:w-auto">
                <Button size="lg" variant="indigo" className="w-full sm:w-auto">
                  <PlusCircle className="h-5 w-5" />
                  I Found Something
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-5 text-sm text-[var(--muted-foreground)]">
              <Link
                href="/browse"
                className="inline-flex items-center gap-1.5 font-medium text-teal-600 hover:underline dark:text-teal-300"
              >
                <Search className="h-4 w-4" />
                Browse found items
              </Link>
              <span aria-hidden="true">•</span>
              <Link
                href="/demo"
                className="inline-flex items-center gap-1.5 font-medium hover:text-[var(--foreground)] hover:underline"
              >
                Try Interactive Demo
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Hero3D />
          </div>
        </div>

        {/* Live Stats with 3D TiltCards */}
        <div className="mt-16 grid grid-cols-1 gap-5 sm:grid-cols-3">
          <TiltCard gradient>
            <CardContent className="p-6 text-center">
              <p className="font-heading text-4xl font-bold text-[var(--foreground)]">
                {stats.total_items}
              </p>
              <p className="mt-1.5 text-xs font-medium uppercase tracking-widest text-[var(--muted-foreground)]">
                Items Reported
              </p>
            </CardContent>
          </TiltCard>
          <TiltCard gradient>
            <CardContent className="p-6 text-center">
              <p className="font-heading text-4xl font-bold text-teal-500 dark:text-teal-300">
                {stats.total_matches}
              </p>
              <p className="mt-1.5 text-xs font-medium uppercase tracking-widest text-[var(--muted-foreground)]">
                AI Matches Found
              </p>
            </CardContent>
          </TiltCard>
          <TiltCard gradient>
            <CardContent className="p-6 text-center">
              <p className="font-heading text-4xl font-bold text-indigo-500 dark:text-indigo-300">
                {stats.total_returned}
              </p>
              <p className="mt-1.5 text-xs font-medium uppercase tracking-widest text-[var(--muted-foreground)]">
                Safely Returned
              </p>
            </CardContent>
          </TiltCard>
        </div>

        {/* Agentic Pipeline Overview */}
        <div className="mt-20">
          <div className="mb-8 text-center">
            <h2 className="font-heading text-2xl font-bold tracking-tight sm:text-3xl">
              How the Agentic Pipeline Works
            </h2>
            <p className="mt-2 text-sm text-[var(--muted-foreground)]">
              Every action is logged transparently to the Agent Activity timeline.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {pipelineSteps.map((step) => {
              const Icon = step.icon;
              return (
                <TiltCard key={step.title}>
                  <CardContent className="p-6">
                    <div
                      className={`mb-4 flex h-11 w-11 items-center justify-center rounded-xl border ${step.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="font-heading text-base font-semibold text-[var(--foreground)]">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[var(--muted-foreground)]">
                      {step.desc}
                    </p>
                  </CardContent>
                </TiltCard>
              );
            })}
          </div>
        </div>

        {/* Privacy Promise */}
        <TiltCard gradient className="mt-14">
          <CardContent className="flex flex-col items-start justify-between gap-4 p-6 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-teal-400/30 bg-teal-500/15 text-teal-400">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="font-heading font-semibold">Zero-Leak Ownership Protection</h3>
                <p className="mt-1 text-sm text-[var(--muted-foreground)]">
                  Hidden details and exact storage locations are protected by Postgres Row Level Security and are never revealed to claimants before verification passes.
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-2 rounded-full border border-teal-400/30 bg-teal-500/10 px-3.5 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-200">
              <CheckCircle2 className="h-4 w-4" />
              RLS + Server-Side AI
            </div>
          </CardContent>
        </TiltCard>
      </section>
    </div>
  );
}
