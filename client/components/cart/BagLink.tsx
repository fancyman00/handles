"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart/context";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export function BagLink({ className }: { className?: string }) {
  const { t } = useI18n();
  const { enabled, itemCount } = useCart();

  return (
    <Link
      href={enabled ? "/cart" : "/catalog"}
      className={cn(
        "group relative inline-flex items-center gap-2 overflow-hidden rounded-[2px] border border-[color:var(--color-brass)]/40 bg-[color:var(--color-ink-2)] px-3 py-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-bone)] transition hover:border-[color:var(--color-brass)]",
        className
      )}
    >
      <span className="relative z-10">{t("nav.bag")}</span>
      <span className="relative z-10 text-[color:var(--color-brass)]">
        ({enabled ? itemCount : 0})
      </span>
      <span className="absolute inset-0 z-0 translate-y-full bg-[color:var(--color-brass)]/10 transition-transform duration-500 group-hover:translate-y-0" />
    </Link>
  );
}
