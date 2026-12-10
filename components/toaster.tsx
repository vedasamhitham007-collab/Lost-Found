"use client";

import React, { useCallback } from "react";
import { Toaster, toast as sonnerToast } from "sonner";
import { useTheme } from "@/components/theme-provider";

type ToastVariant = "default" | "success" | "error";

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  return (
    <>
      {children}
      <Toaster
        position="bottom-right"
        theme={theme}
        richColors
        toastOptions={{
          style: {
            background: "var(--card-solid)",
            border: "1px solid var(--border)",
            color: "var(--foreground)",
            borderRadius: "16px",
            boxShadow: "var(--shadow-glass)",
          },
        }}
      />
    </>
  );
}

export function useToast() {
  const toast = useCallback(
    ({
      title,
      description,
      variant = "default",
    }: {
      title: string;
      description?: string;
      variant?: ToastVariant;
    }) => {
      if (variant === "success") {
        sonnerToast.success(title, { description });
      } else if (variant === "error") {
        sonnerToast.error(title, { description });
      } else {
        sonnerToast(title, { description });
      }
    },
    []
  );

  return { toast };
}
