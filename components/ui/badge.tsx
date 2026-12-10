import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium backdrop-blur-sm transition-colors",
  {
    variants: {
      variant: {
        default:
          "border border-teal-500/25 bg-teal-500/15 text-teal-800 dark:text-teal-200",
        indigo:
          "border border-indigo-500/25 bg-indigo-500/15 text-indigo-800 dark:text-indigo-200",
        violet:
          "border border-violet-500/25 bg-violet-500/15 text-violet-800 dark:text-violet-200",
        amber:
          "border border-amber-500/30 bg-amber-500/15 text-amber-800 dark:text-amber-200",
        emerald:
          "border border-emerald-500/30 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200",
        red:
          "border border-red-500/30 bg-red-500/15 text-red-800 dark:text-red-200",
        muted:
          "border border-[var(--border)] bg-[var(--muted)] text-[var(--muted-foreground)]",
        outline:
          "border border-[var(--border)] bg-transparent text-[var(--foreground)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant, className }))} {...props} />
  );
}
