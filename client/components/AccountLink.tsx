"use client";

import Link from "next/link";
import { User } from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

/**
 * Header entry: "Sign in" when signed out, the Cabinet when a Customer session
 * exists. Hidden until commerce is configured.
 */
export function AccountLink({ className }: { className?: string }) {
  const { t } = useI18n();
  const { enabled, ready, signedIn, customer } = useAuth();

  if (!enabled) return null;

  const label =
    signedIn && ready
      ? customer?.first_name?.trim() || t("account.cabinet")
      : t("account.signIn");

  return (
    <Link
      href="/account"
      className={cn(
        "group relative inline-flex items-center gap-2 overflow-hidden rounded-[2px] border border-[color:var(--color-brass)]/40 bg-[color:var(--color-ink-2)] px-3 py-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-bone)] transition hover:border-[color:var(--color-brass)]",
        className
      )}
    >
      <User className="relative z-10 h-3.5 w-3.5 text-[color:var(--color-brass)]" strokeWidth={1.5} />
      <span className="relative z-10 max-w-[10ch] truncate">{label}</span>
      <span className="absolute inset-0 z-0 translate-y-full bg-[color:var(--color-brass)]/10 transition-transform duration-500 group-hover:translate-y-0" />
    </Link>
  );
}
