"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export const inputClass =
  "w-full rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none";

export const primaryButtonClass =
  "w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-3 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] transition hover:opacity-90 disabled:opacity-60";

export const ghostButtonClass =
  "rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-4 py-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)] transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-bone)] disabled:opacity-60";

export function Field({
  label,
  children,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="block space-y-1.5">
      <span className="block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
        {label}
      </span>
      {children}
    </label>
  );
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "info" | "error" | "success";
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "rounded-[2px] border px-4 py-3 text-sm",
        tone === "error" &&
          "border-red-500/40 bg-red-950/30 text-red-300",
        tone === "success" &&
          "border-emerald-500/40 bg-emerald-950/20 text-emerald-300",
        tone === "info" &&
          "border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] text-[color:var(--color-bone-2)]",
        className
      )}
    >
      {children}
    </p>
  );
}
