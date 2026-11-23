"use client";

import Link from "next/link";
import { useCart } from "@/lib/cart/context";
import { useI18n } from "@/lib/i18n/provider";
import { CartMoney } from "@/components/cart/CartMoney";
import { cn } from "@/lib/utils";

export function CartView() {
  const { t } = useI18n();
  const {
    enabled,
    ready,
    loading,
    error,
    cart,
    itemCount,
    updateLineQuantity,
    removeLine,
  } = useCart();

  if (!enabled) {
    return (
      <p className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]">
        {t("cart.commerceOff")}
      </p>
    );
  }

  if (!ready) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
        …
      </p>
    );
  }

  const items = cart?.items ?? [];
  const currency = cart?.currency_code ?? "eur";

  if (!itemCount) {
    return (
      <div className="py-20 text-center">
        <p className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
          {t("cart.empty")}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-4">
          <Link
            href="/catalog"
            className="inline-block font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]"
          >
            {t("cart.emptyCta")}
          </Link>
          <Link
            href="/#profiles"
            className="inline-block font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.3em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)]"
          >
            {t("cart.emptyCompare")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
      <ul className="space-y-6 lg:col-span-7">
        {items.map((item) => (
          <li
            key={item.id}
            className="flex gap-6 border-b border-[color:var(--color-ink-3)] pb-6"
          >
            <div className="flex-1">
              <Link
                href={
                  item.product_handle
                    ? `/handle/${item.product_handle}`
                    : "/catalog"
                }
                className="font-[family-name:var(--font-editorial)] text-2xl italic text-[color:var(--color-bone)] hover:text-[color:var(--color-brass)]"
              >
                {item.product_title ?? item.title}
              </Link>
              {item.variant_title && (
                <p className="mt-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                  {item.variant_title}
                </p>
              )}
              <div className="mt-4 flex flex-wrap items-center gap-4">
                <div className="flex items-center gap-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
                  <span>{t("cart.qty")}</span>
                  <div className="flex items-center rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)]">
                    <button
                      type="button"
                      disabled={loading || item.quantity <= 1}
                      onClick={() =>
                        updateLineQuantity(item.id, Math.max(1, item.quantity - 1))
                      }
                      className="flex h-8 w-8 items-center justify-center text-base text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-ink-3)] hover:text-[color:var(--color-brass)] disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={t("product.decrease")}
                    >
                      −
                    </button>
                    <span
                      className="min-w-9 border-x border-[color:var(--color-ink-3)] px-2 text-center text-[15px] text-[color:var(--color-bone)]"
                      aria-live="polite"
                    >
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => updateLineQuantity(item.id, item.quantity + 1)}
                      className="flex h-8 w-8 items-center justify-center text-base text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-ink-3)] hover:text-[color:var(--color-brass)] disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={t("product.increase")}
                    >
                      +
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => removeLine(item.id)}
                  className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.22em] text-[color:var(--color-mute)] transition hover:text-[color:var(--color-brass)]"
                >
                  {t("cart.remove")}
                </button>
              </div>
              </div>
            <div className="text-right font-[family-name:var(--font-mono)] text-sm text-[color:var(--color-bone)]">
              <CartMoney amount={item.total} currencyCode={currency} />
            </div>
          </li>
        ))}
      </ul>

      <aside className="lg:col-span-5">
        <div className="sticky top-28 rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-6">
          <h2 className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
            {t("cart.title")}
          </h2>
          <dl className="mt-6 space-y-3 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em]">
            <div className="flex justify-between text-[color:var(--color-bone-2)]">
              <dt>{t("cart.subtotal")}</dt>
              <dd>
                <CartMoney amount={cart?.item_total} currencyCode={currency} />
              </dd>
            </div>
            {(cart?.shipping_total ?? 0) > 0 && (
              <div className="flex justify-between text-[color:var(--color-bone-2)]">
                <dt>{t("cart.shipping")}</dt>
                <dd>
                  <CartMoney
                    amount={cart?.shipping_total}
                    currencyCode={currency}
                  />
                </dd>
              </div>
            )}
            {(cart?.tax_total ?? 0) > 0 && (
              <div className="flex justify-between text-[color:var(--color-bone-2)]">
                <dt>{t("cart.tax")}</dt>
                <dd>
                  <CartMoney amount={cart?.tax_total} currencyCode={currency} />
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-[color:var(--color-ink-3)] pt-4 text-[color:var(--color-bone)]">
              <dt>{t("cart.total")}</dt>
              <dd>
                <CartMoney amount={cart?.total} currencyCode={currency} />
              </dd>
            </div>
          </dl>

          {error && <p className="mt-4 text-sm text-red-400">{error}</p>}

          <Link
            href="/checkout"
            className={cn(
              "mt-8 flex w-full items-center justify-center rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-brass-deep)]"
            )}
          >
            {t("cart.checkout")}
          </Link>
          <Link
            href="/catalog"
            className="mt-4 block text-center font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]"
          >
            {t("cart.continue")}
          </Link>
        </div>
      </aside>
    </div>
  );
}
