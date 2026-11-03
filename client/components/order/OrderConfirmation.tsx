"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useI18n } from "@/lib/i18n/provider";
import { CartMoney } from "@/components/cart/CartMoney";
import { ORDER_FIELDS, commerceConfigured } from "@/lib/medusa/config";
import { createMedusaSdk } from "@/lib/sdk";
import { submitRobokassaForm } from "@/lib/checkout/robokassa";
import {
  getOrderPaymentState,
  startOrderPayment,
  type OrderPaymentState,
} from "@/lib/checkout/order-payment";

const LAST_ORDER_KEY = "handles_last_order";

type OrderSnapshot = {
  id: string;
  display_id?: number;
  email?: string;
  total?: number;
  currency_code?: string;
  /** True when the card payment was captured before the order was placed. */
  paid?: boolean;
};

export function OrderConfirmation({ orderId }: { orderId: string }) {
  const { t } = useI18n();
  const [order, setOrder] = useState<OrderSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [payment, setPayment] = useState<OrderPaymentState | null>(null);
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  // Paid or not, and can it be paid online — asked of the server every time,
  // since a manager-payment order can be paid later from this very page.
  useEffect(() => {
    if (!commerceConfigured()) return;
    let cancelled = false;
    const returned =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("robokassa_return") === "success";
    (async () => {
      if (returned) setChecking(true);
      // ResultURL can trail the buyer's return by a few seconds.
      for (let attempt = 0; attempt < (returned ? 10 : 1); attempt++) {
        try {
          const state = await getOrderPaymentState(orderId);
          if (cancelled) return;
          setPayment(state);
          if (state.paid) break;
        } catch {
          break;
        }
        if (returned) await new Promise((r) => setTimeout(r, 3000));
      }
      if (!cancelled) setChecking(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [orderId]);

  const pay = async () => {
    setPaying(true);
    setPayError(null);
    try {
      submitRobokassaForm(await startOrderPayment(orderId));
    } catch (err) {
      setPayError(err instanceof Error && err.message ? err.message : t("order.payError"));
      setPaying(false);
    }
  };

  useEffect(() => {
    let cancelled = false;

    const fromCache = (): OrderSnapshot | null => {
      try {
        const raw = sessionStorage.getItem(LAST_ORDER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw) as OrderSnapshot;
        return parsed.id === orderId ? parsed : null;
      } catch {
        return null;
      }
    };

    (async () => {
      const cached = fromCache();
      if (cached) {
        if (!cancelled) {
          setOrder(cached);
          setLoading(false);
        }
        return;
      }

      if (!commerceConfigured()) {
        if (!cancelled) setLoading(false);
        return;
      }

      try {
        const sdk = createMedusaSdk();
        const { order: remote } = await sdk.store.order.retrieve(orderId, {
          fields: `${ORDER_FIELDS},payment_status`,
        });
        if (!cancelled && remote) {
          setOrder({
            id: remote.id,
            display_id: remote.display_id,
            email: remote.email ?? undefined,
            total: remote.total,
            currency_code: remote.currency_code,
            paid: remote.payment_status === "captured",
          });
        }
      } catch {
        // Guest orders may not be retrievable without auth; the payment route
        // answers by order id alone, enough to show the number, sum and "pay".
        try {
          const state = await getOrderPaymentState(orderId);
          if (!cancelled) {
            setOrder({
              id: state.id,
              display_id: state.display_id ?? undefined,
              total: state.total,
              currency_code: state.currency_code,
              paid: state.paid,
            });
          }
        } catch {
          /* really not found */
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (loading) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
        {t("order.loading")}
      </p>
    );
  }

  if (!order) {
    return (
      <div className="py-16">
        <p className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
          {t("order.notFound")}
        </p>
        <Link
          href="/catalog"
          className="mt-6 inline-block font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]"
        >
          {t("order.continue")}
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-xl py-16">
      <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
        {t("order.confirmed")}
      </p>
      <h1 className="mt-4 font-[family-name:var(--font-editorial)] text-5xl italic tracking-tight text-[color:var(--color-bone)]">
        {t("order.thanks")}
      </h1>
      <p className="mt-6 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.22em] text-[color:var(--color-bone-2)]">
        {t("order.number")}{" "}
        <span className="text-[color:var(--color-brass)]">
          #{order.display_id ?? order.id.slice(-8)}
        </span>
      </p>
      {order.total != null && (
        <p className="mt-2 font-[family-name:var(--font-mono)] text-sm text-[color:var(--color-bone)]">
          <CartMoney amount={order.total} currencyCode={order.currency_code} />
        </p>
      )}
      {order.email && (
        <p className="mt-4 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]">
          {t("order.emailSent", { email: order.email })}
        </p>
      )}
      {/* Paid orders say so; unpaid ones can be paid here or wait for the manager. */}
      <p className="mt-6 max-w-lg rounded-[2px] border border-[color:var(--color-brass)]/30 bg-[color:var(--color-brass)]/5 px-4 py-3 text-left font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-bone-2)]">
        {checking
          ? t("order.payChecking")
          : t(
              (payment?.paid ?? order.paid)
                ? "order.paidNext"
                : payment?.payable
                  ? "order.payHint"
                  : "order.managerNext"
            )}
      </p>
      {!checking && payment && !payment.paid && payment.payable ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => void pay()}
            disabled={paying}
            className="inline-flex rounded-[2px] border border-[color:var(--color-bone)] bg-[color:var(--color-bone)] px-6 py-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.25em] text-[color:var(--color-ink)] transition hover:opacity-90 disabled:opacity-60"
          >
            {paying ? t("order.paying") : `${t("order.payNow")} — `}
            {paying ? null : <CartMoney amount={payment.total} currencyCode={payment.currency_code} />}
          </button>
          {payError ? (
            <p role="alert" className="mt-3 font-[family-name:var(--font-body)] text-sm text-red-500">
              {payError}
            </p>
          ) : null}
        </div>
      ) : null}
      {!checking && payment && !payment.paid && typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("robokassa_return") === "success" ? (
        <p className="mt-3 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]">
          {t("order.payPending")}
        </p>
      ) : null}
      <Link
        href="/catalog"
        className="mt-10 inline-flex rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-6 py-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-brass-deep)]"
      >
        {t("order.continue")}
      </Link>
    </div>
  );
}
