"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { HttpTypes } from "@medusajs/types";
import { useCart } from "@/lib/cart/context";
import { useI18n } from "@/lib/i18n/provider";
import { createMedusaSdk } from "@/lib/sdk";
import { CartMoney } from "@/components/cart/CartMoney";
import { YandexPickupWidget } from "@/components/checkout/YandexPickupWidget";
import { cn } from "@/lib/utils";
import { YandexPayWidget } from "@/components/yandex-pay/YandexPayWidget";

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
  city: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
};

type ShippingOptionRow = HttpTypes.StoreCartShippingOption & {
  provider_id?: string;
  amount?: number | null;
  price_type?: string;
  data?: Record<string, unknown> | null;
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
    applyPromoCode,
    removePromoCode,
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
  const [shippingOptions, setShippingOptions] = useState<ShippingOptionRow[]>(
    []
  );
  const [selectedShipping, setSelectedShipping] = useState<string>("");
  const [pickupPoints, setPickupPoints] = useState<PickupPoint[]>([]);
  const [selectedPickupPoint, setSelectedPickupPoint] = useState("");
  const [paymentProviders, setPaymentProviders] = useState<
    HttpTypes.StorePaymentProvider[]
  >([]);
  const [selectedPayment, setSelectedPayment] = useState<string>("");
  const [localError, setLocalError] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [updatingPromo, setUpdatingPromo] = useState(false);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [returnBankName, setReturnBankName] = useState("банке");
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
    return (
      paymentProviders.find((p) => p.id.includes("yandex-pay"))?.id ??
      paymentProviders[0]?.id ??
      ""
    );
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
  const needsCourierAddress =
    isCarrierOption(selectedShippingOption, "yandex") && !needsYandexPickup;

  useEffect(() => {
    if (!ready || handlingBankReturn.current) return;
    const params = new URLSearchParams(window.location.search);
    const yandexPayReturn = params.get("yandex_pay_return");
    if (!yandexPayReturn) return;
    if (yandexPayReturn !== "success") {
      setStep(3);
      setLocalError(t("checkout.paymentCancelled"));
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }
    const bankName = "Яндекс Пэй";
    const paymentCartId = params.get("cart_id");
    if (!paymentCartId) return;
    handlingBankReturn.current = true;
    setReturnBankName(bankName);
    setCheckingPayment(true);

    let cancelled = false;
    const finish = async () => {
      setStep(3);
      setLocalError(`Проверяем оплату в ${bankName}…`);
      for (let attempt = 0; attempt < 12 && !cancelled; attempt += 1) {
        if (attempt)
          await new Promise((resolve) => window.setTimeout(resolve, 2000));
        try {
          const result = await createMedusaSdk().store.cart.complete(
            paymentCartId,
            {
              fields: "id,display_id,email,status,total,currency_code,*items",
            }
          );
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
        setLocalError(t("checkout.paymentPending"));
        setCheckingPayment(false);
      }
    };
    void finish();
    return () => {
      cancelled = true;
    };
  }, [ready, resetCart, router, form.email, t]);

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
          {t("checkout.checkingPayment", { bank: returnBankName })}
        </p>
        <p className="mt-3 text-sm text-[color:var(--color-mute)]">
          {t("checkout.checkingPaymentHint")}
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

  const submitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    try {
      const contactAddress = {
        first_name: form.first_name,
        last_name: form.last_name,
        country_code: countryCode,
        phone: form.phone,
      };
      await updateCart({
        email: form.email,
        shipping_address: contactAddress,
        billing_address: contactAddress,
      });

      const sdk = createMedusaSdk();
      const { shipping_options } = await sdk.store.fulfillment.listCartOptions({
        cart_id: cart!.id,
      });
      const options = (shipping_options ?? []) as ShippingOptionRow[];
      setShippingOptions(options);
      const preferred =
        options.find((opt) => isCarrierPickup(opt, "yandex")) ??
        options.find((opt) => isCarrierOption(opt, "yandex")) ??
        options[0];
      setSelectedShipping(preferred?.id ?? "");
      setPickupPoints([]);
      setSelectedPickupPoint("");

      const { payment_providers } = await sdk.store.payment.listPaymentProviders({
        region_id: cart!.region_id ?? region?.id ?? "",
      });
      setPaymentProviders(payment_providers ?? []);
      setSelectedPayment("");

      setStep(2);
    } catch (err) {
      setLocalError(
        checkoutErrorMessage(
          err instanceof Error ? err.message : t("checkout.error"),
          t
        )
      );
    }
  };

  const submitShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!selectedShipping) {
      setLocalError(t("checkout.noShipping"));
      return;
    }
    if (needsCourierAddress && !form.address_1.trim()) {
      setLocalError(t("checkout.courierAddressRequired"));
      return;
    }
    if (needsCourierAddress && (!form.city.trim() || !form.postal_code.trim())) {
      setLocalError(t("checkout.courierLocationRequired"));
      return;
    }
    if (needsYandexPickup && !selectedPickupPoint) {
      setLocalError(t("checkout.yandexPickupRequired"));
      return;
    }
    try {
      const pickupPoint = pickupPoints.find(
        (point) => point.id === selectedPickupPoint
      );
      const deliveryAddress = {
        first_name: form.first_name,
        last_name: form.last_name,
        address_1: needsYandexPickup
          ? pickupPoint?.address || pickupPoint?.name || "Пункт выдачи Яндекс"
          : form.address_1,
        city: needsYandexPickup ? pickupPoint?.city || undefined : form.city,
        postal_code: needsYandexPickup
          ? pickupPoint?.postalCode || undefined
          : form.postal_code,
        country_code: countryCode,
        phone: form.phone,
      };
      await updateCart({
        shipping_address: deliveryAddress,
        billing_address: deliveryAddress,
      });
      await addShippingMethod(
        selectedShipping,
        needsYandexPickup
          ? {
              pickup_point_id: pickupPoint?.id,
              pickup_point_name: pickupPoint?.name,
              pickup_point_address: pickupPoint?.address,
              pickup_point_city: pickupPoint?.city,
              pickup_point_postal_code: pickupPoint?.postalCode,
              pickup_point_latitude: pickupPoint?.latitude,
              pickup_point_longitude: pickupPoint?.longitude,
              delivery_type: "pickup",
            }
          : isCarrierOption(selectedShippingOption, "yandex")
            ? { delivery_type: "courier" }
            : undefined
      );
      setStep(3);
    } catch (err) {
      setLocalError(err instanceof Error ? err.message : t("checkout.error"));
    }
  };

  const createYandexPaymentUrl = async () => {
    setLocalError(null);
    const sessionData = await initiatePayment(selectedPayment, {
        cart_id: cart!.id,
        email: form.email,
        phone: form.phone,
        items: yandexPaymentItems(cart!),
      });
    const paymentUrl =
      typeof sessionData?.yandex_pay_payment_url === "string"
        ? sessionData.yandex_pay_payment_url
        : "";
    if (!paymentUrl) throw new Error(t("checkout.yandexPayRedirectError"));
    return paymentUrl;
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    if (!selectedPayment) {
      setLocalError(t("checkout.noPayment"));
      return;
    }
    try {

      if (selectedPayment.includes("yandex-pay")) {
        window.location.assign(await createYandexPaymentUrl());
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

  const submitPromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim();
    if (!code) return;

    setPromoError(null);
    setUpdatingPromo(true);
    try {
      await applyPromoCode(code);
      setPromoCode("");
    } catch (err) {
      setPromoError(
        checkoutErrorMessage(
          err instanceof Error && err.message
            ? err.message
            : t("checkout.promoInvalid"),
          t,
          code
        )
      );
    } finally {
      setUpdatingPromo(false);
    }
  };

  const removeAppliedPromo = async (code: string) => {
    setPromoError(null);
    setUpdatingPromo(true);
    try {
      await removePromoCode(code);
    } catch (err) {
      setPromoError(
        err instanceof Error && err.message
          ? err.message
          : t("checkout.promoRemoveError")
      );
    } finally {
      setUpdatingPromo(false);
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
            {checkoutErrorMessage(localError || error || "", t)}
          </p>
        )}

        {step === 1 && (
          <form onSubmit={submitContact} className="space-y-4">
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
            <Field label={t("checkout.phone")}>
              <input
                type="tel"
                required
                value={form.phone}
                onChange={(e) => setField("phone", e.target.value)}
                className={inputClass}
              />
            </Field>
            <p className="text-sm text-[color:var(--color-mute)]">
              {t("checkout.addressStepHint")}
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

        {(step === 2 || shippingOptions.length > 0) && (
          <form
            onSubmit={submitShipping}
            className={cn("space-y-4", step !== 2 && "hidden")}
            aria-hidden={step !== 2}
          >
            <h2 className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {t("checkout.shippingMethod")}
            </h2>
            {shippingOptions.length === 0 ? (
              <p className="text-sm text-[color:var(--color-bone-2)]">
                {t("checkout.noShipping")}
              </p>
            ) : (
              <ul className="space-y-2">
                {shippingOptions.map((opt) => {
                  const amount = shippingOptionAmount(opt);
                  return (
                    <li key={opt.id}>
                      <label
                        className={cn(
                          "flex cursor-pointer items-center justify-between gap-3 rounded-[2px] border px-4 py-3 transition",
                          selectedShipping === opt.id
                            ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/5"
                            : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <input
                            type="radio"
                            name="shipping"
                            value={opt.id}
                            checked={selectedShipping === opt.id}
                            onChange={() => {
                              setSelectedShipping(opt.id);
                              setPickupPoints([]);
                              setSelectedPickupPoint("");
                            }}
                          />
                          <span className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                            {shippingOptionLabel(opt)}
                          </span>
                        </span>
                        <span className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.15em] text-[color:var(--color-mute)]">
                          {opt.price_type === "calculated" && amount == null
                            ? t("checkout.shippingCalculated")
                            : amount === 0
                              ? t("checkout.shippingFree")
                              : (
                                  <CartMoney
                                    amount={amount}
                                    currencyCode={currency}
                                  />
                                )}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {needsCourierAddress && (
              <div className="space-y-4 border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-4">
                <p className="text-sm text-[color:var(--color-mute)]">
                  {t("checkout.courierAddressHint")}
                </p>
                <Field label={t("checkout.address")}>
                  <input
                    required
                    value={form.address_1}
                    onChange={(e) => setField("address_1", e.target.value)}
                    className={inputClass}
                    placeholder={t("checkout.addressHint")}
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
              </div>
            )}
            {needsYandexPickup && (
              <div className="space-y-3 border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-4">
                <p className="text-sm text-[color:var(--color-mute)]">
                  {t("checkout.yandexPickupHint")}
                </p>
                <YandexPickupWidget
                  selectedPoint={
                    pickupPoints.find((point) => point.id === selectedPickupPoint) ?? null
                  }
                  onSelect={(point) => {
                    setPickupPoints([point]);
                    setSelectedPickupPoint(point.id);
                    setLocalError(null);
                  }}
                />
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="mt-4 flex-1 rounded-[2px] border border-[color:var(--color-ink-3)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-bone)]"
              >
                ← {t("checkout.stepContact")}
              </button>
              <button
                type="submit"
                disabled={
                  loading ||
                  !shippingOptions.length ||
                  (needsYandexPickup && !selectedPickupPoint)
                }
                className="mt-4 flex-[2] rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] disabled:opacity-60"
              >
                {t("checkout.stepPayment")} →
              </button>
            </div>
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
                    <label
                      className={cn(
                        "flex cursor-pointer items-center gap-3 rounded-[2px] border px-4 py-3 transition",
                        selectedPayment === p.id
                          ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/5"
                          : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                      )}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={p.id}
                        checked={selectedPayment === p.id}
                        onChange={() => setSelectedPayment(p.id)}
                      />
                      <span className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                        {paymentProviderLabel(p.id)}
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
            {selectedPayment.includes("yandex-pay") && (
              <div className="space-y-3 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-4">
                <p className="font-[family-name:var(--font-body)] text-sm leading-relaxed text-[color:var(--color-mute)]">
                  {t("checkout.yandexPayHint")}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <PaymentFeature title="Яндекс Пэй" detail="Карта и баллы Плюса" />
                  <PaymentFeature title="Сплит" detail="Оплата частями" />
                  <PaymentFeature
                    title="СБП · QR"
                    detail="Ожидает подключения"
                    pending
                  />
                </div>
                <p className="text-xs leading-relaxed text-[color:var(--color-mute)]">
                  Для оплаты по СБП необходимо подключить QR-код в кабинете
                  Яндекс Пэй и добавить токен Software-Authorization.
                </p>
                <YandexPayWidget
                  amount={cart?.total ?? 0}
                  interactive
                  onPay={createYandexPaymentUrl}
                  onError={(message) =>
                    setLocalError(checkoutErrorMessage(message, t))
                  }
                />
              </div>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="mt-4 flex-1 rounded-[2px] border border-[color:var(--color-ink-3)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-bone)]"
              >
                ← {t("checkout.stepShipping")}
              </button>
              <button
                type="submit"
                disabled={loading || !paymentProviders.length}
                className="mt-4 flex-[2] rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-ink)] disabled:opacity-60"
              >
                {loading ? t("checkout.placing") : t("checkout.placeOrder")}
              </button>
            </div>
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
          <form
            onSubmit={submitPromoCode}
            className="border-b border-[color:var(--color-ink-3)] py-4"
          >
            <label
              htmlFor="checkout-promo-code"
              className="mb-2 block font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]"
            >
              {t("checkout.promoCode")}
            </label>
            <div className="flex gap-2">
              <input
                id="checkout-promo-code"
                value={promoCode}
                onChange={(event) => {
                  setPromoCode(event.target.value.toUpperCase());
                  setPromoError(null);
                }}
                autoComplete="off"
                placeholder={t("checkout.promoPlaceholder")}
                className={`${inputClass} min-w-0 uppercase`}
              />
              <button
                type="submit"
                disabled={updatingPromo || !promoCode.trim()}
                className="rounded-[2px] border border-[color:var(--color-brass)] px-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] disabled:opacity-50"
              >
                {updatingPromo ? "…" : t("checkout.promoApply")}
              </button>
            </div>
            {promoError ? (
              <p
                role="alert"
                className="mt-3 rounded-[2px] border border-red-400/60 bg-red-950/70 px-3 py-2.5 font-[family-name:var(--font-body)] text-sm font-medium leading-relaxed text-red-100 shadow-[0_0_0_1px_rgba(248,113,113,0.08)]"
              >
                {promoError}
              </p>
            ) : null}
            {cart?.promotions?.length ? (
              <ul className="mt-3 space-y-2">
                {cart.promotions.map((promotion) => (
                  <li
                    key={promotion.id}
                    className="flex items-center justify-between gap-3 text-xs text-[color:var(--color-bone-2)]"
                  >
                    <span>
                      {promotion.code || t("checkout.automaticDiscount")}
                    </span>
                    {promotion.code && !promotion.is_automatic ? (
                      <button
                        type="button"
                        disabled={updatingPromo}
                        onClick={() => void removeAppliedPromo(promotion.code!)}
                        className="font-[family-name:var(--font-mono)] text-[9px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)] disabled:opacity-50"
                      >
                        {t("checkout.promoRemove")}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
          <dl className="mt-4 space-y-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
            <div className="flex justify-between gap-4">
              <dt>{t("cart.subtotal")}</dt>
              <dd className="text-[color:var(--color-bone)]">
                <CartMoney
                  amount={cart?.original_item_total ?? cart?.item_total}
                  currencyCode={currency}
                />
              </dd>
            </div>
            {(cart?.discount_total ?? 0) > 0 ? (
              <div className="flex justify-between gap-4 text-[color:var(--color-brass)]">
                <dt>{t("checkout.discount")}</dt>
                <dd>
                  −
                  <CartMoney
                    amount={cart?.discount_total}
                    currencyCode={currency}
                  />
                </dd>
              </div>
            ) : null}
            <div className="flex justify-between gap-4">
              <dt>{t("cart.shipping")}</dt>
              <dd className="text-[color:var(--color-bone)]">
                {cart?.shipping_methods?.length ? (
                  <CartMoney
                    amount={cart?.shipping_total}
                    currencyCode={currency}
                  />
                ) : (
                  "—"
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-[color:var(--color-ink-3)] pt-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-bone)]">
            <span>{t("cart.total")}</span>
            <CartMoney amount={cart?.total} currencyCode={currency} />
          </div>
          {cart?.shipping_methods?.[0] ? (
            <p className="mt-3 text-sm text-[color:var(--color-mute)]">
              {String(
                (cart.shipping_methods[0] as { name?: string }).name ??
                  t("checkout.shippingMethod")
              )}
            </p>
          ) : null}
        </div>
      </aside>
    </div>
  );
}

function shippingOptionAmount(option: ShippingOptionRow) {
  if (typeof option.amount === "number") return option.amount;
  return null;
}

function shippingOptionLabel(option: ShippingOptionRow) {
  if (String(option.data?.id ?? "") === "manual-pickup") return "Самовывоз со склада";
  if (isCarrierPickup(option, "yandex")) return "Яндекс Доставка — ПВЗ";
  if (option.name?.trim()) return option.name;
  if (isCarrierOption(option, "yandex")) return "Яндекс Доставка — курьер";
  return option.id;
}

function paymentProviderLabel(id: string) {
  if (id.includes("yandex-pay")) return "Яндекс Пэй";
  if (id.includes("system_default")) return "Оплата при подтверждении";
  return id.replace(/^pp_/, "").replace(/_/g, " ");
}

function isCarrierOption(
  option: ShippingOptionRow | undefined,
  carrier: string
) {
  if (!option) return false;
  const haystack = [
    option.provider_id,
    option.name,
    option.data?.id,
    option.data?.service,
    option.data?.delivery_type,
    option.data?.carrier,
  ]
    .map((value) => String(value ?? "").toLowerCase())
    .join(" ");
  return haystack.includes(carrier);
}

function isCarrierPickup(
  option: ShippingOptionRow | undefined,
  carrier: string
) {
  if (!isCarrierOption(option, carrier)) return false;
  const haystack = [
    option?.provider_id,
    option?.name,
    option?.data?.id,
    option?.data?.service,
    option?.data?.delivery_type,
  ]
    .map((value) => String(value ?? "").toLowerCase())
    .join(" ");
  return haystack.includes("pickup") || haystack.includes("пвз");
}

function yandexPaymentItems(cart: HttpTypes.StoreCart) {
  const items = (cart.items ?? []).map((item) => ({
    product_id: item.variant_id ?? item.id,
    title: item.product_title ?? item.title ?? "Товар",
    quantity: item.quantity ?? 1,
    total: item.total ?? 0,
  }));
  if ((cart.shipping_total ?? 0) > 0) {
    items.push({
      product_id: "shipping-" + (cart.shipping_methods?.[0]?.id ?? "delivery"),
      title: "Доставка",
      quantity: 1,
      total: cart.shipping_total ?? 0,
    });
  }
  return items;
}

function checkoutErrorMessage(
  message: string,
  t: (key: string, vars?: Record<string, string | number>) => string,
  promoCode?: string
) {
  const raw = message.trim();
  const invalidPromo = raw.match(/The promotion code\s+(.+?)\s+is invalid/i);
  if (invalidPromo || promoCode) {
    return t("checkout.promoInvalidCode", {
      code: (invalidPromo?.[1] ?? promoCode ?? "").replace(/^["']|["']$/g, ""),
    });
  }
  if (/Yandex\.Pay:\s*Incorrect payment params/i.test(raw)) {
    return t("checkout.yandexPayIncorrectParams");
  }
  if (/Checkout is not ready/i.test(raw)) {
    return t("checkout.yandexPayNotReady");
  }
  return raw || t("checkout.error");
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

function PaymentFeature({
  title,
  detail,
  pending = false,
}: {
  title: string;
  detail: string;
  pending?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-[2px] border px-3 py-3",
        pending
          ? "border-dashed border-[color:var(--color-ink-3)] opacity-70"
          : "border-[color:var(--color-brass)]/35 bg-[color:var(--color-brass)]/5"
      )}
    >
      <p className="font-[family-name:var(--font-body)] text-sm font-medium text-[color:var(--color-bone)]">
        {title}
      </p>
      <p className="mt-1 text-xs text-[color:var(--color-mute)]">{detail}</p>
    </div>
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
        active
          ? "text-[color:var(--color-brass)]"
          : "text-[color:var(--color-mute)]"
      )}
    >
      {n}. {label}
    </span>
  );
}
