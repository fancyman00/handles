"use client";

import Script from "next/script";
import { useEffect, useRef } from "react";

type PaymentSession = {
  mountWidget: (node: HTMLElement, options: Record<string, unknown>) => void;
  unmountWidget: (node: HTMLElement) => void;
  destroy?: () => void;
};

declare global {
  interface Window {
    YaPay?: unknown;
  }
}

type WidgetSdk = NonNullable<Window["YaPay"]> & {
  PaymentEnv: { Sandbox: unknown; Production: unknown };
  CurrencyCode: { Rub: unknown };
  WidgetType: { Ultimate: unknown };
  WidgetTheme: { Light: unknown };
  WidgetBackgroundType: { Default: unknown };
  WidgetSize: { Medium: unknown };
  createSession: (
    paymentData: Record<string, unknown>,
    callbacks: {
      onPayButtonClick: () => Promise<string>;
      onFormOpenError: (reason: unknown) => void;
    }
  ) => Promise<PaymentSession>;
};

const merchantId = process.env.NEXT_PUBLIC_YANDEX_PAY_MERCHANT_ID?.trim();

function friendlyYandexPayError(reason: unknown) {
  const raw = reason instanceof Error ? reason.message : String(reason ?? "");
  if (/Incorrect payment params/i.test(raw)) {
    return "Не удалось открыть форму Яндекс Пэй. Используйте кнопку оформления заказа ниже.";
  }
  return raw && !/^\[object Object\]$/.test(raw)
    ? raw
    : "Яндекс Пэй сейчас недоступен. Используйте кнопку оформления заказа ниже.";
}

export function YandexPayWidget({
  amount,
  interactive = false,
  onPay,
  onError,
  className = "",
}: {
  amount: number | null | undefined;
  interactive?: boolean;
  onPay?: () => Promise<string>;
  onError?: (message: string) => void;
  className?: string;
}) {
  const nodeRef = useRef<HTMLDivElement>(null);
  const onPayRef = useRef(onPay);
  const onErrorRef = useRef(onError);
  onPayRef.current = onPay;
  onErrorRef.current = onError;

  useEffect(() => {
    const node = nodeRef.current;
    if (!node || !merchantId || !amount || amount <= 0) return;

    let cancelled = false;
    let timer = 0;
    let attempts = 0;
    let session: PaymentSession | undefined;
    const mount = async () => {
      const sdk = window.YaPay as WidgetSdk | undefined;
      if (cancelled) return;
      if (!sdk?.createSession) {
        if (attempts++ < 100) timer = window.setTimeout(mount, 100);
        return;
      }
      try {
        session = await sdk.createSession(
          {
            env:
              window.location.hostname === "localhost" ||
              window.location.hostname === "127.0.0.1"
                ? sdk.PaymentEnv.Sandbox
                : sdk.PaymentEnv.Production,
            version: 4,
            currencyCode: sdk.CurrencyCode.Rub,
            merchantId,
            totalAmount: Number(amount).toFixed(2),
            availablePaymentMethods: ["CARD", "SPLIT"],
          },
          {
            onPayButtonClick: async () => {
              if (!onPayRef.current) throw new Error("Checkout is not ready");
              return onPayRef.current();
            },
            onFormOpenError: (reason: unknown) =>
              onErrorRef.current?.(friendlyYandexPayError(reason)),
          }
        );
        const mountedSession = session;
        if (!mountedSession) throw new Error("Яндекс Пэй не создал сессию")
        if (cancelled) {
          mountedSession.destroy?.();
          return;
        }
        mountedSession.mountWidget(node, {
          widgetType: sdk.WidgetType.Ultimate,
          theme: sdk.WidgetTheme.Light,
          background: sdk.WidgetBackgroundType.Default,
          size: sdk.WidgetSize.Medium,
          hideWidgetHeader: false,
          withOutline: true,
          borderRadius: 20,
          hasPadding: true,
          hasCheckoutButton: interactive,
        });
      } catch (error) {
        onErrorRef.current?.(
          friendlyYandexPayError(error)
        );
      }
    };
    void mount();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      try {
        if (session && node.isConnected) session.unmountWidget(node);
        session?.destroy?.();
      } catch {
        // SDK may already have removed its iframe during route transitions.
      }
      if (node.isConnected) node.replaceChildren();
    };
  }, [amount, interactive]);

  if (!merchantId || !amount || amount <= 0) return null;
  return (
    <>
      <Script src="https://pay.yandex.ru/sdk/v1/pay.js" strategy="afterInteractive" />
      <div ref={nodeRef} className={`yandex-pay-widget-host w-full ${className}`} />
    </>
  );
}
