import React from "react";

export function AuroraBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-20 overflow-hidden"
    >
      {/* Subtle radial base */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_80%_60%_at_50%_-10%,rgba(45,212,191,0.12),transparent_70%)] dark:bg-[radial-gradient(ellipse_85%_65%_at_50%_-10%,rgba(45,212,191,0.16),rgba(99,102,241,0.1)_45%,transparent_75%)]" />

      {/* Top-left teal aura */}
      <div className="aurora-blob absolute -left-36 -top-28 h-[460px] w-[460px] rounded-full bg-teal-400/15 blur-[110px] dark:bg-teal-500/20" />

      {/* Top-right violet/indigo aura */}
      <div className="aurora-blob-delayed absolute -right-32 top-16 h-[500px] w-[500px] rounded-full bg-indigo-400/15 blur-[120px] dark:bg-violet-600/20" />

      {/* Bottom ambient glow */}
      <div className="aurora-blob absolute -bottom-44 left-1/3 h-[420px] w-[540px] rounded-full bg-cyan-400/10 blur-[130px] dark:bg-indigo-500/15" />

      {/* Crisp faint grid overlay */}
      <div
        className="absolute inset-0 opacity-[0.03] dark:opacity-[0.045]"
        style={{
          backgroundImage:
            "linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)",
          backgroundSize: "56px 56px",
        }}
      />
    </div>
  );
}

