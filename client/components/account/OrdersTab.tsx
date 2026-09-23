"use client";

import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { CartMoney } from "@/components/cart/CartMoney";
import {
  listMyOrders,
  orderDestination,
  type CabinetOrder,
} from "@/lib/account/orders";
import { Notice } from "./ui";
import { OrderCard } from "./OrderCard";

export function OrdersTab() {
  const { t, locale } = useI18n();
  const { emailVerified } = useAuth();
  const [orders, setOrders] = useState<CabinetOrder[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const rows = await listMyOrders();
        if (!cancelled) setOrders(rows);
      } catch {
        if (!cancelled) setError(t("account.genericError"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [t]);

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!orders) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        {t("account.loading")}
      </p>
    );
  }

  if (openId) {
    return (
      <OrderCard orderId={openId} onBack={() => setOpenId(null)} />
    );
  }

  if (orders.length === 0) {
    return (
      <div className="space-y-2">
        <Notice tone="info">{t("account.ordersEmpty")}</Notice>
        {!emailVerified && (
          <p className="text-sm text-[color:var(--color-mute)]">
            {t("account.ordersEmptyGuestHint")}
          </p>
        )}
      </div>
    );
  }

  const dateFmt = new Intl.DateTimeFormat(locale === "ru" ? "ru-RU" : "en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  return (
    <ul className="divide-y divide-[color:var(--color-ink-3)] border border-[color:var(--color-ink-3)]">
      {orders.map((order) => (
        <li key={order.id}>
          <button
            type="button"
            onClick={() => setOpenId(order.id)}
            className="flex w-full flex-wrap items-center justify-between gap-3 px-4 py-4 text-left transition hover:bg-[color:var(--color-ink-2)]"
          >
            <div className="min-w-0">
              <p className="font-[family-name:var(--font-mono)] text-[14px] text-[color:var(--color-bone)]">
                {t("account.orderNumber")} #{order.display_id}
              </p>
              <p className="mt-0.5 truncate text-[13px] text-[color:var(--color-mute)]">
                {order.created_at
                  ? dateFmt.format(new Date(order.created_at))
                  : ""}{" "}
                · {orderDestination(order)}
              </p>
            </div>
            <div className="flex items-center gap-4">
              <span className="rounded-[2px] border border-[color:var(--color-ink-3)] px-2 py-1 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.16em] text-[color:var(--color-bone-2)]">
                {order.delivery?.stage_label ?? order.status}
              </span>
              <span className="font-[family-name:var(--font-mono)] text-[14px] text-[color:var(--color-brass)]">
                <CartMoney amount={order.total} currencyCode={order.currency_code} />
              </span>
            </div>
          </button>
        </li>
      ))}
    </ul>
  );
}
