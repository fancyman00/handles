"use client";

import { useEffect, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import { CartMoney } from "@/components/cart/CartMoney";
import { getMyOrder, orderDestination, type CabinetOrder } from "@/lib/account/orders";
import { Notice, ghostButtonClass } from "./ui";
import { DeliveryStatus } from "./DeliveryStatus";

export function OrderCard({
  orderId,
  onBack,
}: {
  orderId: string;
  onBack: () => void;
}) {
  const { t } = useI18n();
  const [order, setOrder] = useState<CabinetOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const row = await getMyOrder(orderId);
        if (!cancelled) setOrder(row);
      } catch {
        if (!cancelled) setError(t("account.genericError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId, t]);

  return (
    <div className="space-y-6">
      <button type="button" onClick={onBack} className={ghostButtonClass}>
        <ArrowLeft className="mr-2 inline h-3.5 w-3.5" /> {t("account.orderBack")}
      </button>

      {error && <Notice tone="error">{error}</Notice>}
      {!order && !error && (
        <p className="font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
          {t("account.loading")}
        </p>
      )}

      {order && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-[family-name:var(--font-editorial)] text-2xl italic text-[color:var(--color-bone)]">
              {t("account.orderNumber")} #{order.display_id}
            </h2>
            <span className="rounded-[2px] border border-[color:var(--color-ink-3)] px-2 py-1 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.16em] text-[color:var(--color-bone-2)]">
              {order.delivery?.stage_label ?? order.status}
            </span>
          </div>

          {order.delivery && <DeliveryStatus delivery={order.delivery} />}

          <div className="border border-[color:var(--color-ink-3)]">
            <p className="border-b border-[color:var(--color-ink-3)] px-4 py-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
              {t("account.orderItems")}
            </p>
            <ul className="divide-y divide-[color:var(--color-ink-3)]">
              {order.items?.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-3 px-4 py-3"
                >
                  <span className="min-w-0 truncate text-sm text-[color:var(--color-bone)]">
                    {item.product_title ?? item.title}
                    {item.variant_title ? ` · ${item.variant_title}` : ""}
                    <span className="text-[color:var(--color-mute)]"> × {item.quantity}</span>
                  </span>
                  <span className="font-[family-name:var(--font-mono)] text-sm text-[color:var(--color-bone-2)]">
                    <CartMoney amount={item.total} currencyCode={order.currency_code} />
                  </span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-[color:var(--color-ink-3)] px-4 py-3">
              <span className="font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                {t("account.orderTotal")}
              </span>
              <span className="font-[family-name:var(--font-mono)] text-[color:var(--color-brass)]">
                <CartMoney amount={order.total} currencyCode={order.currency_code} />
              </span>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="border border-[color:var(--color-ink-3)] p-4">
              <p className="mb-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                {t("account.orderContact")}
              </p>
              <p className="text-sm text-[color:var(--color-bone)]">{order.email}</p>
              {order.shipping_address?.phone && (
                <p className="text-sm text-[color:var(--color-bone-2)]">
                  {order.shipping_address.phone}
                </p>
              )}
            </div>
            <div className="border border-[color:var(--color-ink-3)] p-4">
              <p className="mb-2 font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                {t("account.orderReceipt")}
              </p>
              <p className="text-sm text-[color:var(--color-bone)]">
                {order.shipping_methods?.[0]?.name}
              </p>
              <p className="text-sm text-[color:var(--color-bone-2)]">
                {orderDestination(order)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
