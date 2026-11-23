"use client";

import Link from "next/link";
import { useMemo } from "react";
import type { Handle } from "@/lib/handles";
import { useCart } from "@/lib/cart/context";
import { medusaAmount } from "@/lib/cart/money";
import { useI18n } from "@/lib/i18n/provider";
import { formatPrice } from "@/lib/utils";

/**
 * What of this handle is already in the bag, size by size, with one total.
 * Furniture makers buy several lengths of the same profile; they want the sum
 * here on the product page, not only in the cart.
 */
export function ProductBagSummary({ handle }: { handle: Handle }) {
  const { t } = useI18n();
  const { cart, loading, updateLineQuantity, removeLine } = useCart();

  const lines = useMemo(() => {
    const variants = new Map((handle.variants ?? []).map((v) => [v.id, v]));
    return (cart?.items ?? [])
      .filter((item) => item.variant_id && variants.has(item.variant_id))
      .map((item) => {
        const v = variants.get(item.variant_id!)!;
        const label = [
          v.sizeMm ? `${v.sizeMm} ${t("common.mm")}` : null,
          v.finish ? t(`finishes.${v.finish}`) : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return {
          id: item.id,
          label: label || item.variant_title || item.title,
          quantity: item.quantity,
          total: medusaAmount(item.total),
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label, "ru", { numeric: true }));
  }, [cart?.items, handle.variants, t]);

  if (lines.length === 0) return null;

  const currency = (cart?.currency_code ?? handle.currency ?? "RUB").toUpperCase();
  const pieces = lines.reduce((s, l) => s + l.quantity, 0);
  const total = lines.reduce((s, l) => s + l.total, 0);

  return (
    <div className="mt-6 border-t border-[color:var(--color-ink-3)] pt-6">
      <p className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
        {t("product.inBagTitle")}
      </p>
      <ul className="mt-3 divide-y divide-[color:var(--color-ink-3)]">
        {lines.map((line) => (
          <li key={line.id} className="flex items-center gap-3 py-2">
            <span className="flex-1 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.12em] text-[color:var(--color-bone-2)]">
              {line.label}
            </span>
            <div className="flex items-center rounded-[2px] border border-[color:var(--color-ink-3)]">
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  line.quantity <= 1
                    ? removeLine(line.id)
                    : updateLineQuantity(line.id, line.quantity - 1)
                }
                className="h-7 w-7 text-[15px] text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)] disabled:opacity-40"
                aria-label={t("product.decrease")}
              >
                –
              </button>
              <span className="min-w-[3ch] text-center font-[family-name:var(--font-mono)] text-[14px] text-[color:var(--color-bone)]">
                {line.quantity}
              </span>
              <button
                type="button"
                disabled={loading}
                onClick={() => updateLineQuantity(line.id, line.quantity + 1)}
                className="h-7 w-7 text-[15px] text-[color:var(--color-bone-2)] transition hover:text-[color:var(--color-brass)] disabled:opacity-40"
                aria-label={t("product.increase")}
              >
                +
              </button>
            </div>
            <span className="min-w-[6rem] text-right font-[family-name:var(--font-mono)] text-[15px] text-[color:var(--color-bone)]">
              {formatPrice(line.total, currency)}
            </span>
          </li>
        ))}
      </ul>
      <div className="mt-3 flex items-baseline justify-between gap-3 border-t border-[color:var(--color-bone-3)] pt-3">
        <span className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-bone-2)]">
          {t("product.inBagTotal", { qty: String(pieces) })}
        </span>
        <span className="font-[family-name:var(--font-body)] text-2xl font-semibold tabular-nums text-[color:var(--color-bone)]">
          {formatPrice(total, currency)}
        </span>
      </div>
      <Link
        href="/cart"
        className="mt-3 inline-flex font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-brass)] underline decoration-[color:var(--color-brass)]/40 underline-offset-4 transition hover:decoration-[color:var(--color-brass)]"
      >
        {t("product.inBagOpen")} →
      </Link>
    </div>
  );
}
