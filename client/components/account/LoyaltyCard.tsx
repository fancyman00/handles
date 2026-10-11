"use client";

import { useEffect, useState } from "react";
import { useI18n } from "@/lib/i18n/provider";
import { CartMoney } from "@/components/cart/CartMoney";
import { getMyLoyalty, type LoyaltyStatus } from "@/lib/account/loyalty";

/** Cabinet card: current discount, paid total and the ladder with progress. */
export function LoyaltyCard() {
  const { t } = useI18n();
  const [status, setStatus] = useState<LoyaltyStatus | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMyLoyalty()
      .then((value) => {
        if (!cancelled) setStatus(value);
      })
      .catch(() => {
        // The card is a bonus; the Cabinet works without it.
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (!status) return null;

  const top = status.tiers[status.tiers.length - 1]?.threshold || 1;
  const progress = Math.min(100, (status.spent / top) * 100);

  return (
    <section className="border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-4 py-5 md:px-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
          {t("account.loyaltyTitle")}
        </h2>
        <p className="font-[family-name:var(--font-editorial)] text-2xl italic text-[color:var(--color-brass)]">
          {status.percent > 0
            ? t("account.loyaltyCurrent", { percent: String(status.percent) })
            : t("account.loyaltyNone")}
        </p>
      </div>

      <p className="mt-2 text-sm text-[color:var(--color-bone-2)]">
        {t("account.loyaltySpent")}{" "}
        <span className="text-[color:var(--color-bone)]">
          <CartMoney amount={status.spent} currencyCode="RUB" />
        </span>
        {status.next ? (
          <>
            {" · "}
            {t("account.loyaltyNextBefore")}{" "}
            <span className="text-[color:var(--color-bone)]">
              <CartMoney amount={status.next.remaining} currencyCode="RUB" />
            </span>{" "}
            {t("account.loyaltyNextAfter", { percent: String(status.next.percent) })}
          </>
        ) : (
          <> · {t("account.loyaltyMax")}</>
        )}
      </p>

      <div
        className="relative mt-5 h-1 rounded-full bg-[color:var(--color-ink-3)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={top}
        aria-valuenow={Math.min(status.spent, top)}
      >
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-[color:var(--color-brass)]"
          style={{ width: `${progress}%` }}
        />
      </div>
      <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {status.tiers.map((tier) => {
          const reached = status.spent >= tier.threshold;
          return (
            <li
              key={tier.threshold}
              className={
                "rounded-[2px] border px-3 py-2 font-[family-name:var(--font-mono)] text-[12px] " +
                (tier.percent === status.percent
                  ? "border-[color:var(--color-brass)] text-[color:var(--color-brass)]"
                  : reached
                    ? "border-[color:var(--color-ink-3)] text-[color:var(--color-bone-2)]"
                    : "border-[color:var(--color-ink-3)] text-[color:var(--color-mute)]")
              }
            >
              <span className="block text-[15px]">−{tier.percent}%</span>
              {t("account.loyaltyFrom")}{" "}
              <CartMoney amount={tier.threshold} currencyCode="RUB" />
            </li>
          );
        })}
      </ol>
      <p className="mt-3 text-[13px] text-[color:var(--color-mute)]">
        {t("account.loyaltyHint")}
      </p>
    </section>
  );
}
