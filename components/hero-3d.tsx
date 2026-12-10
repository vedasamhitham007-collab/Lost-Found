"use client";

import React, { Suspense, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Briefcase, CreditCard, KeyRound, Search, Smartphone, Wallet } from "lucide-react";

const Hero3DCanvas = dynamic(() => import("@/components/hero-3d-canvas"), {
  ssr: false,
  loading: () => <HeroFallbackScene animated />,
});

function HeroFallbackScene({ animated }: { animated: boolean }) {
  const items = [
    { icon: Wallet, label: "Wallet", pos: "left-6 top-8", color: "text-teal-400" },
    { icon: Smartphone, label: "Phone", pos: "right-8 top-10", color: "text-indigo-400" },
    { icon: Briefcase, label: "Backpack", pos: "left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 scale-125", color: "text-violet-400" },
    { icon: KeyRound, label: "Keys", pos: "left-8 bottom-14", color: "text-amber-400" },
    { icon: CreditCard, label: "ID Card", pos: "right-8 bottom-14", color: "text-cyan-400" },
  ];

  return (
    <div className="relative h-[320px] w-full overflow-hidden rounded-3xl border border-[var(--border)] bg-gradient-to-br from-teal-500/10 via-indigo-500/10 to-violet-500/10 p-6 shadow-[var(--shadow-glass)] backdrop-blur-xl sm:h-[380px] lg:h-[460px]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(45,212,191,0.16),transparent_65%)]" />
      <div className="relative h-full w-full">
        {items.map((item, idx) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className={`glass-card absolute flex items-center gap-2 px-3.5 py-2.5 text-xs font-medium ${item.pos} ${
                animated && idx % 2 === 0 ? "aurora-blob" : animated ? "aurora-blob-delayed" : ""
              }`}
            >
              <Icon className={`h-4 w-4 ${item.color}`} />
              <span>{item.label}</span>
            </div>
          );
        })}

        <div className="absolute left-1/2 top-1/2 flex h-20 w-20 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-teal-400/70 bg-teal-400/10 shadow-[0_0_32px_rgba(45,212,191,0.35)]">
          <Search className="h-8 w-8 text-teal-400" />
        </div>
      </div>

      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--card)]/75 px-3.5 py-2 text-[11px] text-[var(--muted-foreground)] backdrop-blur-md">
        <span>AI Multimodal Item Matching</span>
        <span className="font-mono text-teal-500 dark:text-teal-300">Ready</span>
      </div>
    </div>
  );
}

export function Hero3D() {
  const [canUseWebGL, setCanUseWebGL] = useState(false);

  useEffect(() => {
    const check = () => {
      const isDesktop = window.innerWidth >= 768;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const cores = navigator.hardwareConcurrency ?? 4;
      setCanUseWebGL(isDesktop && !reduced && cores > 2);
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  if (!canUseWebGL) {
    return <HeroFallbackScene animated />;
  }

  return (
    <Suspense fallback={<HeroFallbackScene animated />}>
      <Hero3DCanvas />
    </Suspense>
  );
}

