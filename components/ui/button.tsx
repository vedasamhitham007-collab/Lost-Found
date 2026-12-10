import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 cursor-pointer",
  {
    variants: {
      variant: {
        default:
          "bg-gradient-to-r from-teal-600 via-teal-500 to-cyan-500 text-white shadow-[0_6px_22px_-6px_rgba(20,184,166,0.55)] hover:brightness-110 hover:shadow-[0_10px_28px_-4px_rgba(45,212,191,0.6)] dark:text-slate-950 dark:font-semibold",
        indigo:
          "bg-gradient-to-r from-indigo-600 via-indigo-500 to-violet-600 text-white shadow-[0_6px_22px_-6px_rgba(99,102,241,0.55)] hover:brightness-110 hover:shadow-[0_10px_28px_-4px_rgba(129,140,248,0.6)]",
        secondary:
          "border border-[var(--border)] bg-[var(--muted)] text-[var(--foreground)] backdrop-blur-md hover:border-teal-400/40 hover:bg-[var(--card)]",
        outline:
          "border border-[var(--border)] bg-[var(--card)]/60 text-[var(--foreground)] backdrop-blur-md hover:border-teal-400/50 hover:bg-[var(--card)]",
        ghost:
          "bg-transparent text-[var(--foreground)] hover:bg-[var(--muted)]",
        destructive:
          "bg-gradient-to-r from-red-600 to-rose-600 text-white shadow-[0_6px_20px_-6px_rgba(220,38,38,0.5)] hover:brightness-110",
      },
      size: {
        default: "h-10 px-4 py-2",
        sm: "h-8 rounded-lg px-3 text-xs",
        lg: "h-12 rounded-2xl px-6 text-base",
        icon: "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(buttonVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";
