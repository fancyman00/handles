"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { HttpTypes } from "@medusajs/types";
import { useCart } from "@/lib/cart/context";
import { useI18n } from "@/lib/i18n/provider";
import { createMedusaSdk } from "@/lib/sdk";
import { CartMoney } from "@/components/cart/CartMoney";
import { cn } from "@/lib/utils";

const LAST_ORDER_KEY = "handles_last_order";

type AddressForm = {
  email: string;
  first_name: string;
  last_name: string;
  address_1: string;
  city: string;
  postal_code: string;
  phone: string;
};

type PickupPoint = {
  id: string;
  name: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
};

export function CheckoutFlow() {
  const { t } = useI18n();
  const router = useRouter();
  const {
    enabled,
    ready,
    loading,
    error,
    cart,
    region,
    itemCount,
    updateCart,
    addShippingMethod,
    initiatePayment,
    completeCheckout,
    resetCart,
  } = useCart();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState<AddressForm>({
    email: "",
    first_name: "",
    last_name: "",
    address_1: "",
    city: "",
    postal_code: "",
    phone: "",
  });
  const [shippingOptions, setShippingOptions] = useState<
    HttpTypes.StoreCartShippingOption[]
  >([]);
  const [selectedShipping, setSelectedShipping] = useState<string>("");
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [selectedPickupPoint, setSelectedPickupPoint] = useState("");
  const [loadingPickupPoints, setLoadingPickupPoints] = useState(false);
  const [paymentProviders, setPaymentProviders] = useState<
    HttpTypes.StorePaymentProvider[]
  >([]);
  const [selectedPayment, setSelectedPayment] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const handlingBankReturn = useRef(false);

  const countryCode = (region?.countryCode ?? "us").toLowerCase();
  const currency = cart?.currency_code ?? "eur";

  useEffect(() => {
    if (cart?.email) {
      setForm((f) => ({ ...f, email: cart.email ?? f.email }));
    }
    const addr = cart?.shipping_address;
    if (addr) {
      setForm((f) => ({
        ...f,
        first_name: addr.first_name ?? f.first_name,
        last_name: addr.last_name ?? f.last_name,
        address_1: addr.address_1 ?? f.address_1,
        city: addr.city ?? f.city,
        postal_code: addr.postal_code ?? f.postal_code,
        phone: addr.phone ?? f.phone,
      }));
    }
  }, [cart]);

  const preferredPaymentId = useMemo(() => {
    const modulbank = paymentProviders.find((p) => p.id.includes("modulbank"));
    if (modulbank) return modulbank.id;
    const psb = paymentProviders.find((p) => p.id.includes("psb"));
    if (psb) return psb.id;
    const manual = paymentProviders.find((p) =>
      p.id.includes("system_default")
    );
    return manual?.id ?? paymentProviders[0]?.id ?? "";
  }, [paymentProviders]);

  useEffect(() => {
    if (preferredPaymentId && !selectedPayment) {
      setSelectedPayment(preferredPaymentId);
    }
  }, [preferredPaymentId, selectedPayment]);

  const selectedShippingOption = shippingOptions.find(
    (option) => option.id === selectedShipping
  );
  const needsYandexPickup = isCarrierPickup(selectedShippingOption, "yandex");

  useEffect(() => {
    if (step !== 2 || !needsYandexPickup || !form.city) return;
    let cancelled = false;
    setLoadingPickupPoints(true);
    setLocalError(null);

    createMedusaSdk().client
      .fetch<{ pickup_points: PickupPoint[] }>(
        "/store/delivery/yandex/pickup-points",
        { method: "POST", body: { city: form.city } }
      )
      .then(({ pickup_points }) => {
        if (cancelled) return;
        setPickupPoints(pickup_points ?? []);
        setSelectedPickupPoint((current) =>
          pickup_points?.some((point) => point.id === current)
            ? current
            : pickup_points?.[0]?.id ?? ""
        );
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setPickupPoints([]);
          setSelectedPickupPoint("");
          setLocalError(
            reason instanceof Error
              ? reason.message
              : "Не удалось загрузить пункты выдачи Яндекс."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingPickupPoints(false);
      });

    return () => {
      cancelled = true;
    };
  }, [step, needsYandexPickup, form.city]);

  useEffect(() => {
    if (!ready || handlingBankReturn.current) return;
    const params = new URLSearchParams(window.location.search);
    const bankName = params.get("modulbank_return") === "1"
      ? "Модульбанке"
      : params.get("psb_return") === "1"
        ? "ПСБ"
        : "";
    if (!bankName) return;
    const paymentCartId = params.get("cart_id");
    if (!paymentCartId) return;
    handlingBankReturn.current = true;
    setCheckingPayment(true);

    let cancelled = false;
    const finish = async () => {
      setStep(3);
      setLocalError(`Проверяем оплату в ${bankName}…`);
      for (let attempt = 0; attempt < 12 && !cancelled; attempt += 1) {
        if (attempt) await new Promise((resolve) => window.setTimeout(resolve, 2000));
        try {
          const result = await createMedusaSdk().store.cart.complete(paymentCartId, {
            fields: "id,display_id,email,status,total,currency_code,*items",
          });
          if (result.type !== "order" || !result.order) continue;
          const order = result.order;
          sessionStorage.setItem(
            LAST_ORDER_KEY,
            JSON.stringify({
              id: order.id,
              display_id: order.display_id,
              email: order.email ?? form.email,
              total: order.total,
              currency_code: order.currency_code,
            })
          );
          await resetCart();
          router.replace(`/order/${order.id}`);
          return;
        } catch {
          // The callback can arrive a moment after the browser redirect.
        }
      }
      if (!cancelled) {
        setLocalError("Платёж ещё не подтверждён банком. Обновите страницу через минуту или повторите оплату.");
        setCheckingPayment(false);
      }
    };
    void finish();
    return () => { cancelled = true; };
  }, [ready, resetCart, router, form.email]);

  if (!enabled) {
    return (
      <p className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]">
        {t("checkout.commerceOff")}
      </p>
    );
  }

  if (!ready) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
        …
      </p>
    );
  }

  if (checkingPayment) {
    return (
      <div className="py-16 text-center">
        <p className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)]">
          Проверяем оплату в ПСБ…
        </p>
        <p className="mt-3 text-sm text-[color:var(--color-mute)]">
          Обычно это занимает несколько секунд. Не закрывайте страницу.
        </p>
      </div>
    );
  }

  if (!itemCount) {
    return (
      <div className="py-16">
        {localError ? (
          <p className="mb-6 rounded-sm border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-300">
            {localError}
          </p>
        ) : null}
        <Link
          href="/cart"
          className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]"
        >
          {t("checkout.backToCart")}
        </Link>
      </div>
    );
  }

  const setField = (key: keyof AddressForm, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
  };

  const submitAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    try {
      const address = {
        first_name: form.first_name,
        last_name: form.last_name,
        address_1: form.address_1,
        city: form.city,
        postal_code: form.postal_code,
        country_code: countryCode,
        phone: form.phone,
      };
      await updateCart({
        email: form.email,
        shipping_address: address,
        billing_address: address,
      });

      const sdk = createMedusaSdk();
      const { shipping_options } = await sdk.store.fulfillment.listCartOptions({
        cart_id: cart!.id,
      });
      setShippingOptions(shipping_options ?? []);
      if (shipping_options?.[0]) {
        setSelectedShipping(shipping_options[0].id);
      }

      const { payment_providers } = await sdk.store.payment.listPaymentProviders({
        region_id: cart!.region_id ?? region?.id ?? "",
      });
      setPaymentProviders(payment_providers ?? []);

      setStep(2);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("checkout.error"));
    }
  };

  const submitShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!selectedShipping) {
      setLocalError(t("checkout.noShipping"));
      return;
    }
    if (needsYandexPickup && !selectedPickupPoint) {
      setLocalError("Выберите пункт выдачи Яндекс Доставки.");
      return;
    }
    try {
      const pickupPoint = pickupPoints.find(
        (point) => point.id === selectedPickupPoint
      );
      await addShippingMethod(
        selectedShipping,
        needsYandexPickup
          ? {
              pickup_point_id: pickupPoint?.id,
              pickup_point_name: pickupPoint?.name,
              pickup_point_address: pickupPoint?.address,
              delivery_type: "pickup",
            }
          : undefined
      );
      setStep(3);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("checkout.error"));
    }
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!selectedPayment) {
      setLocalError(t("checkout.noPayment"));
      return;
    }
    try {
      const sessionData = await initiatePayment(selectedPayment, {
        cart_id: cart!.id,
        email: form.email,
        phone: form.phone,
      });

      if (selectedPayment.includes("modulbank")) {
        submitBankForm(sessionData, "modulbank", "Модульбанк");
        return;
      }
      if (selectedPayment.includes("psb")) {
        submitBankForm(sessionData, "psb", "ПСБ");
        return;
      }
      const result = await completeCheckout();
      if (!result.ok) {
        setLocalError(result.message);
        return;
      }
      sessionStorage.setItem(
        LAST_ORDER_KEY,
        JSON.stringify({
          id: result.order.id,
          display_id: result.order.display_id,
          email: result.order.email ?? form.email,
          total: result.order.total,
          currency_code: result.order.currency_code,
        })
      );
      router.push(`/order/${result.order.id}`);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("checkout.error"));
    }
  };

  const inputClass =
    "w-full rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none";

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Link
          href="/cart"
          className="mb-8 inline-block font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]"
        >
          {t("checkout.backToCart")}
        </Link>

        <nav className="mb-10 flex gap-6 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em]">
          <StepLabel n={1} active={step >= 1} label={t("checkout.stepContact")} />
          <StepLabel n={2} active={step >= 2} label={t("checkout.stepShipping")} />
          <StepLabel n={3} active={step >= 3} label={t("checkout.stepPayment")} />
        </nav>

        {(localError || error) && (
          <p className="mb-6 rounded-sm border border-red-500/40 bg-red-950/30 px-4 py-3 text-sm text-red-300">
            {localError || error}
          </p>
        )}

        {step === 1 && (
          <form onSubmit={submitAddress} className="space-y-4">
            <Field label={t("checkout.email")}>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("checkout.firstName")}>
                <input
                  required
                  value={form.first_name}
                  onChange={(e) => setField("first_name", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label={t("checkout.lastName")}>
                <input
                  required
                  value={form.last_name}
                  onChange={(e) => setField("last_name", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label={t("checkout.address")}>
              <input
                required
                value={form.address_1}
                onChange={(e) => setField("address_1", e.target.value)}
                className={inputClass}
              />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("checkout.city")}>
                <input
                  required
                  value={form.city}
                  onChange={(e) => setField("city", e.target.value)}
                  className={inputClass}
                />
              </Field>
              <Field label={t("checkout.postal")}>
                <input
                  required
                  value={form.postal_code}
                  onChange={(e) => setField("postal_code", e.target.value)}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field label={t("checkout.phone")}>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                className={inputClass}
              />
            </Field>
            <p className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
              {t("checkout.country")}: {countryCode.toUpperCase()}
            </p>
            <button
              type="submit"
              disabled={loading}
              className="mt-4 w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] disabled:opacity-60"
            >
              {t("checkout.saveAddress")}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={submitShipping} className="space-y-4">
            <h2 className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {t("checkout.shippingMethod")}
            </h2>
            {shippingOptions.length === 0 ? (
              <p className="text-sm text-[color:var(--color-bone-2)]">
                {t("checkout.noShipping")}
              </p>
            ) : (
              <ul className="space-y-2">
                {shippingOptions.map((opt) => (
                  <li key={opt.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-[2px] border border-[color:var(--color-ink-3)] px-4 py-3 transition hover:border-[color:var(--color-brass)]/50">
                      <input
                        type="radio"
                        name="shipping"
                        value={opt.id}
                        checked={selectedShipping === opt.id}
                        onChange={() => setSelectedShipping(opt.id)}
                      />
                      <span className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                        {opt.name}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {needsYandexPickup && (
              <Field label="Пункт выдачи Яндекс Доставки">
                <select
                  required
                  value={selectedPickupPoint}
                  onChange={(event) => setSelectedPickupPoint(event.target.value)}
                  disabled={loadingPickupPoints}
                  className={inputClass}
                >
                  {loadingPickupPoints ? (
                    <option value="">Загружаем пункты выдачи…</option>
                  ) : pickupPoints.length ? (
                    pickupPoints.map((point) => (
                      <option key={point.id} value={point.id}>
                        {point.name}{point.address ? ` — ${point.address}` : ""}
                      </option>
                    ))
                  ) : (
                    <option value="">В этом городе пункты выдачи не найдены</option>
                  )}
                </select>
              </Field>
            )}
            <button
              type="submit"
              disabled={
                loading ||
                !shippingOptions.length ||
                loadingPickupPoints ||
                (needsYandexPickup && !selectedPickupPoint)
              }
              className="mt-4 w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] disabled:opacity-60"
            >
              {t("checkout.stepPayment")} →
            </button>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={placeOrder} className="space-y-4">
            <h2 className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {t("checkout.paymentMethod")}
            </h2>
            {paymentProviders.length === 0 ? (
              <p className="text-sm text-[color:var(--color-bone-2)]">
                {t("checkout.noPayment")}
              </p>
            ) : (
              <ul className="space-y-2">
                {paymentProviders.map((p) => (
                  <li key={p.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-[2px] border border-[color:var(--color-ink-3)] px-4 py-3 transition hover:border-[color:var(--color-brass)]/50">
                      <input
                        type="radio"
                        name="payment"
                        value={p.id}
                        checked={selectedPayment === p.id}
                        onChange={() => setSelectedPayment(p.id)}
                      />
                      <span className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                        {p.id.includes("modulbank")
                          ? "Модульбанк — банковская карта / СБП"
                          : p.id.includes("psb")
                          ? "ПСБ — банковская карта"
                          : p.id.replace(/^pp_/, "").replace(/_/g, " ")}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            {selectedPayment.includes("system_default") && (
              <p className="text-sm text-[color:var(--color-mute)]">
                {t("checkout.manualHint")}
              </p>
            )}
            {selectedPayment.includes("psb") && (
              <p className="text-sm text-[color:var(--color-mute)]">
                После нажатия вы перейдёте на защищённую платёжную страницу ПСБ.
              </p>
            )}
            {selectedPayment.includes("modulbank") && (
              <p className="text-sm text-[color:var(--color-mute)]">
                После нажатия вы перейдёте на защищённую платёжную страницу Модульбанка.
              </p>
            )}
            <button
              type="submit"
              disabled={loading || !paymentProviders.length}
              className="mt-4 w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] disabled:opacity-60"
            >
              {loading ? t("checkout.placing") : t("checkout.placeOrder")}
            </button>
          </form>
        )}
      </div>

      <aside className="lg:col-span-5">
        <div className="sticky top-28 rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-6">
          <ul className="space-y-3 border-b border-[color:var(--color-ink-3)] pb-4">
            {cart?.items?.map((item) => (
              <li
                key={item.id}
                className="flex justify-between gap-4 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]"
              >
                <span>
                  {item.product_title ?? item.title} × {item.quantity}
                </span>
                <CartMoney amount={item.total} currencyCode={currency} />
              </li>
            ))}
          </ul>
          <div className="mt-4 flex justify-between font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-bone)]">
            <span>{t("cart.total")}</span>
            <CartMoney amount={cart?.total} currencyCode={currency} />
          </div>
        </div>
      </aside>
    </div>
  );
}

function isCarrierPickup(
  option: HttpTypes.StoreCartShippingOption | undefined,
  carrier: string
) {
  if (!option) return false;
  const row = option as HttpTypes.StoreCartShippingOption & {
    provider_id?: string;
    data?: Record<string, unknown> | null;
  };
  const haystack = [
    row.provider_id,
    row.name,
    row.data?.id,
    row.data?.service,
    row.data?.delivery_type,
  ]
    .map((value) => String(value ?? "").toLowerCase())
    .join(" ");
  return haystack.includes(carrier) &&
    (haystack.includes("pickup") || haystack.includes("пвз"));
}

function submitBankForm(
  data: Record<string, unknown> | null,
  prefix: "modulbank" | "psb",
  bankName: string
) {
  const gatewayKey = prefix === "modulbank" ? "modulbank_payment_url" : "psb_gateway_url";
  const fieldsKey = prefix === "modulbank" ? "modulbank_form_fields" : "psb_form_fields";
  const gateway = typeof data?.[gatewayKey] === "string" ? data[gatewayKey] : "";
  const fields = data?.[fieldsKey];
  if (!gateway || !fields || typeof fields !== "object") {
    throw new Error(`${bankName} не вернул данные для перехода к оплате.`);
  }

  const form = document.createElement("form");
  form.method = "POST";
  form.action = gateway;
  form.style.display = "none";
  for (const [name, value] of Object.entries(fields as Record<string, unknown>)) {
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = String(value ?? "");
    form.appendChild(input);
  }
  document.body.appendChild(form);
  form.submit();
}

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1 block font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
        {label}
      </span>
      {children}
    </label>
  );
}

function StepLabel({
  n,
  active,
  label,
}: {
  n: number;
  active: boolean;
  label: string;
}) {
  return (
    <span
      className={cn(
        active ? "text-[color:var(--color-brass)]" : "text-[color:var(--color-mute)]"
      )}
    >
      {n}. {label}
    </span>
  );
}
