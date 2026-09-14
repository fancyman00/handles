"use client";

import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import { cn } from "@/lib/utils";

export const ECO_CERTIFICATE_URL = "/docs/eco-certificate-lonso.jpg";
export const ECO_CERTIFICATE_ANCHOR = "/about#documents";

/**
 * The eco mark: a thin ring with a leaf, drawn in the site's muted palette so
 * it reads as a stamp rather than a marketing sticker. `currentColor` drives
 * every stroke, so the parent decides the tint.
 */
export function EcoMark({
  className,
  size = 20,
}: {
  className?: string;
  size?: number;
}) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={cn("shrink-0", className)}
    >
      <circle cx="16" cy="16" r="14.5" stroke="currentColor" strokeWidth="1" />
      <circle
        cx="16"
        cy="16"
        r="11.5"
        stroke="currentColor"
        strokeWidth="0.6"
        strokeDasharray="1.2 2.2"
        opacity="0.7"
      />
      {/* leaf */}
      <path
        d="M21.8 10.4c-5.6.2-9.6 2.6-10.6 7.2-.3 1.4-.1 2.8.4 3.9 3.9-.1 7.4-2.4 8.9-6.2.6-1.5 1-3.2 1.3-4.9Z"
        stroke="currentColor"
        strokeWidth="1"
        strokeLinejoin="round"
      />
      <path
        d="M11.6 21.5c2.2-3.4 4.9-6 8.3-8"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeLinecap="round"
      />
    </svg>
  );
}

type BadgeProps = {
  className?: string;
  /** "chip": bordered pill with label; "mark": just the ring, for tight spots. */
  variant?: "chip" | "mark";
  /** Where the badge leads. Defaults to the Documents block on About. */
  href?: string;
};

/** Small "Eco-certified" pill that leads to the certificate. */
export function EcoBadge({ className, variant = "chip", href = ECO_CERTIFICATE_ANCHOR }: BadgeProps) {
  const { t } = useI18n();
  if (variant === "mark") {
    return (
      <Link
        href={href}
        title={t("eco.badgeHint")}
        aria-label={t("eco.badge")}
        className={cn(
          "inline-flex items-center justify-center text-[color:var(--color-eco)] transition hover:text-[color:var(--color-bone)]",
          className
        )}
      >
        <EcoMark size={22} />
      </Link>
    );
  }
  return (
    <Link
      href={href}
      title={t("eco.badgeHint")}
      className={cn(
        "group inline-flex items-center gap-2 rounded-full border border-[color:var(--color-eco)]/45 py-1.5 pl-1.5 pr-3.5 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-eco)] transition hover:border-[color:var(--color-eco)] hover:bg-[color:var(--color-eco)]/8",
        className
      )}
    >
      <EcoMark size={20} />
      <span>{t("eco.badge")}</span>
    </Link>
  );
}
