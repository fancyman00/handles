"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { HttpTypes } from "@medusajs/types";
import { useCart } from "@/lib/cart/context";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { createMedusaSdk } from "@/lib/sdk";
import { CheckoutAuth } from "@/components/checkout/CheckoutAuth";
import {
  listSavedPickupPoints,
  savePickupPoint,
  type SavedPickupPoint,
} from "@/lib/account/pickup";
import { CartMoney } from "@/components/cart/CartMoney";
import { YandexPickupWidget } from "@/components/checkout/YandexPickupWidget";
import {
  startRobokassaPayment,
  submitRobokassaForm,
} from "@/lib/checkout/robokassa";
import { ManualPickupPicker } from "@/components/checkout/ManualPickupPicker";
import { cn } from "@/lib/utils";
import { formatRuPhoneInput, parseRuPhone } from "@/lib/ru-phone";
import { loyaltyPercentOf } from "@/lib/account/loyalty";
import { BonusCardChoice } from "@/components/checkout/BonusCardChoice";
import {
  FREE_DELIVERY_META,
  lookupCardCode,
  looksLikeCardCode,
  type CardCode,
} from "@/lib/checkout/bonus-card";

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
  const { customer } = useAuth();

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
  const [manualPickupAddress, setManualPickupAddress] = useState("");
  const [savedPickups, setSavedPickups] = useState<SavedPickupPoint[]>([]);
  const [paymentProviders, setPaymentProviders] = useState<
    HttpTypes.StorePaymentProvider[]
  >([]);
  const [localError, setLocalError] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState("");
  const [promoError, setPromoError] = useState<string | null>(null);
  const [updatingPromo, setUpdatingPromo] = useState(false);
  const [card, setCard] = useState<CardCode | null>(null);
  const [promoNotice, setPromoNotice] = useState<string | null>(null);
  const [checkingPayment, setCheckingPayment] = useState(false);
  const [returnBankName, setReturnBankName] = useState("банке");
  const handlingBankReturn = useRef(false);
  // "online" posts the buyer to Robokassa; "manual" places the order
  // and leaves payment to the manager. Online is the default when available.
  const [paymentChoice, setPaymentChoice] = useState<"online" | "manual">(
    "online"
  );
  const [redirectingToBank, setRedirectingToBank] = useState(false);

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
        phone: addr.phone ? formatRuPhoneInput(addr.phone) : f.phone,
      }));
    }
  }, [cart]);

  // Prefill contact from the signed-in Customer profile (only empty fields, so
  // the shopper can still override anything).
  useEffect(() => {
    if (!customer) return;
    setForm((f) => ({
      ...f,
      email: f.email || customer.email || "",
      first_name: f.first_name || customer.first_name || "",
      last_name: f.last_name || customer.last_name || "",
      phone: f.phone || (customer.phone ? formatRuPhoneInput(customer.phone) : ""),
    }));
  }, [customer]);

  const robokassaProviderId = useMemo(
    () => paymentProviders.find((p) => p.id.includes("robokassa"))?.id ?? null,
    [paymentProviders]
  );
  const payOnline = Boolean(robokassaProviderId) && paymentChoice === "online";

  const checkoutPaymentId = useMemo(() => {
    const withoutYandex = paymentProviders.filter(
      (p) => !p.id.includes("yandex-pay") && !p.id.includes("robokassa")
    );
    return (
      withoutYandex.find((p) => p.id.includes("manual"))?.id ||
      withoutYandex.find((p) => p.id.includes("system_default"))?.id ||
      withoutYandex[0]?.id ||
      ""
    );
  }, [paymentProviders]);

  const selectedShippingOption = shippingOptions.find(
    (option) => option.id === selectedShipping
  );
  const needsYandexPickup = isCarrierPickup(selectedShippingOption, "yandex");
  const needsOzonPickup = isCarrierPickup(selectedShippingOption, "ozon");
  const needsWbPickup = isCarrierPickup(selectedShippingOption, "wb");
  // Ozon and WB pickup are both typed in by hand now, so Yandex is the only
  // carrier that still resolves to a point object from a list.
  const needsPickupPoint = needsYandexPickup;
  const needsManualPickupAddress = needsOzonPickup || needsWbPickup;

  const activePickupCarrier = needsOzonPickup
    ? "ozon"
    : needsYandexPickup
      ? "yandex"
      : needsWbPickup
        ? "wb"
        : null;

  // Offer the signed-in Customer their last-used point for this Carrier (#5).
  useEffect(() => {
    if (!customer || !activePickupCarrier) {
      setSavedPickups([]);
      return;
    }
    let cancelled = false;
    listSavedPickupPoints(activePickupCarrier)
      .then((rows) => {
        if (!cancelled) setSavedPickups(rows);
      })
      .catch(() => {
        if (!cancelled) setSavedPickups([]);
      });
    return () => {
      cancelled = true;
    };
  }, [customer, activePickupCarrier]);

  const applySavedPickup = (saved: SavedPickupPoint) => {
    if (saved.carrier === "wb" || saved.carrier === "ozon") {
      setManualPickupAddress(saved.address);
      setField("city", saved.city);
    } else {
      const point: PickupPoint = {
        id: saved.external_id ?? saved.id,
        name: saved.name,
        address: saved.address,
        city: saved.city,
        postalCode: saved.postal_code ?? "",
        latitude: saved.latitude,
        longitude: saved.longitude,
      };
      setPickupPoints([point]);
      setSelectedPickupPoint(point.id);
      if (saved.city) setField("city", saved.city);
    }
    setLocalError(null);
  };

  useEffect(() => {
    if (!ready || handlingBankReturn.current) return;
    const params = new URLSearchParams(window.location.search);
    const robokassaReturn = params.get("robokassa_return");
    const yandexPayReturn = params.get("yandex_pay_return");
    const bankReturn = robokassaReturn ?? yandexPayReturn;
    if (!bankReturn) return;
    if (bankReturn !== "success") {
      setStep(3);
      setLocalError(t("checkout.paymentCancelled"));
      window.history.replaceState({}, "", window.location.pathname);
      return;
    }
    const bankName = robokassaReturn ? "Робокассе" : "Яндекс Пэй";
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
              paid: true,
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
      <p className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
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
          className="font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]"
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
    const phone = parseRuPhone(form.phone);
    if (!phone) {
      setLocalError(t("checkout.phoneInvalid"));
      return;
    }
    try {
      const contactAddress = {
        first_name: form.first_name,
        last_name: form.last_name,
        country_code: countryCode,
        phone,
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
      // Courier-to-door is not offered: every Order is collected at a pickup
      // point or the warehouse, and delivery is free.
      const options = ((shipping_options ?? []) as ShippingOptionRow[]).filter(
        (opt) => !isCourierOption(opt)
      );
      setShippingOptions(options);
      const preferred =
        options.find((opt) => isCarrierPickup(opt, "yandex")) ??
        options.find((opt) => isCarrierPickup(opt, "ozon")) ??
        options.find((opt) => isCarrierPickup(opt, "wb")) ??
        options[0];
      setSelectedShipping(preferred?.id ?? "");
      setPickupPoints([]);
      setSelectedPickupPoint("");
      setManualPickupAddress("");

      const { payment_providers } = await sdk.store.payment.listPaymentProviders({
        region_id: cart!.region_id ?? region?.id ?? "",
      });
      setPaymentProviders(payment_providers ?? []);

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
    if (needsYandexPickup && !selectedPickupPoint) {
      setLocalError(t("checkout.yandexPickupRequired"));
      return;
    }
    if (
      needsManualPickupAddress &&
      (!manualPickupAddress.trim() || !form.city.trim())
    ) {
      setLocalError(
        needsOzonPickup
          ? t("checkout.ozonPickupRequired")
          : t("checkout.wbPickupRequired")
      );
      return;
    }
    try {
      const pickupPoint = pickupPoints.find(
        (point) => point.id === selectedPickupPoint
      );
      const pickupLabel = needsManualPickupAddress
        ? manualPickupAddress
        : pickupPoint?.address || pickupPoint?.name || "Пункт выдачи Яндекс";
      const deliveryAddress = {
        first_name: form.first_name,
        last_name: form.last_name,
        address_1:
          needsPickupPoint || needsManualPickupAddress
            ? pickupLabel
            : form.address_1,
        city: needsPickupPoint
          ? pickupPoint?.city || form.city || undefined
          : form.city,
        postal_code: needsPickupPoint
          ? pickupPoint?.postalCode || undefined
          : form.postal_code,
        country_code: countryCode,
        phone: parseRuPhone(form.phone) ?? form.phone,
      };
      await updateCart({
        shipping_address: deliveryAddress,
        billing_address: deliveryAddress,
      });

      let shippingData: Record<string, unknown> | undefined;
      if (needsYandexPickup) {
        shippingData = {
          pickup_point_id: pickupPoint?.id,
          pickup_point_name: pickupPoint?.name,
          pickup_point_address: pickupPoint?.address,
          pickup_point_city: pickupPoint?.city,
          pickup_point_postal_code: pickupPoint?.postalCode,
          pickup_point_latitude: pickupPoint?.latitude,
          pickup_point_longitude: pickupPoint?.longitude,
          delivery_type: "pickup",
          // Nothing is collected on receipt: the Yandex claim goes out as
          // `already_paid` and the manager settles the tariff off-site.
        };
      } else if (needsOzonPickup) {
        shippingData = {
          pickup_point_address: manualPickupAddress,
          pickup_point_city: form.city,
          delivery_type: "pickup",
          carrier: "ozon",
          manual_fulfillment: true,
        };
      } else if (needsWbPickup) {
        shippingData = {
          pickup_point_address: manualPickupAddress,
          pickup_point_city: form.city,
          delivery_type: "pickup",
          carrier: "wb",
          manual_fulfillment: true,
        };
      }

      await addShippingMethod(selectedShipping, shippingData);
      setStep(3);
    } catch (err) {
      setLocalError(
        checkoutErrorMessage(
          err instanceof Error ? err.message : t("checkout.error"),
          t
        )
      );
    }
  };

  // Signed-in pickup checkout upserts the point used (Ozon/Yandex/WB only —
  // warehouse pickup and courier Address are never saved). #5
  // Ozon and WB have no point id to key on, so they dedup on city+address.
  const rememberPickupPoint = () => {
    if (!customer) return;
    const pickupPoint = pickupPoints.find(
      (point) => point.id === selectedPickupPoint
    );
    if (needsManualPickupAddress && manualPickupAddress.trim()) {
      void savePickupPoint({
        carrier: needsWbPickup ? "wb" : "ozon",
        external_id: null,
        name: manualPickupAddress,
        address: manualPickupAddress,
        city: form.city,
      });
    } else if (needsYandexPickup && pickupPoint) {
      void savePickupPoint({
        carrier: "yandex",
        external_id: pickupPoint.id,
        name: pickupPoint.name,
        address: pickupPoint.address,
        city: pickupPoint.city || form.city,
        postal_code: pickupPoint.postalCode || null,
        latitude: pickupPoint.latitude,
        longitude: pickupPoint.longitude,
      });
    }
  };

  // Mark carts completed while signed in so the Cabinet can tell them from
  // Guest Orders before the email is Verified (#4). Order inherits this.
  const markPlacedSignedIn = async () => {
    if (customer && cart) {
      await updateCart({
        metadata: {
          ...(cart.metadata ?? {}),
          placed_signed_in: true,
        },
      });
    }
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (payOnline && cart) {
      // The bank page replaces the checkout, so everything that normally
      // follows the order is done before leaving; the order itself is created
      // on return (or by the bank callback if the buyer never comes back).
      setRedirectingToBank(true);
      try {
        await markPlacedSignedIn();
        rememberPickupPoint();
        submitRobokassaForm(await startRobokassaPayment(cart.id));
        return;
      } catch (err) {
        setRedirectingToBank(false);
        setLocalError(
          checkoutErrorMessage(
            err instanceof Error ? err.message : t("checkout.error"),
            t
          )
        );
        return;
      }
    }

    const providerId = checkoutPaymentId;
    if (!providerId) {
      setLocalError(t("checkout.noPayment"));
      return;
    }
    try {
      await markPlacedSignedIn();
      await initiatePayment(providerId);
      const result = await completeCheckout();
      if (!result.ok) {
        setLocalError(checkoutErrorMessage(result.message, t));
        return;
      }
      rememberPickupPoint();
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
      setLocalError(
        checkoutErrorMessage(
          err instanceof Error ? err.message : t("checkout.error"),
          t
        )
      );
    }
  };

  const submitPromoCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoCode.trim();
    if (!code) return;

    setPromoError(null);
    setPromoNotice(null);
    setUpdatingPromo(true);
    try {
      // An insert-card code opens the bonus choice instead of applying as is.
      if (looksLikeCardCode(code)) {
        const found = await lookupCardCode(code);
        if (found) {
          if (found.status === "used") setPromoError(t("checkout.card.used"));
          else {
            setCard(found);
            setPromoCode("");
          }
          return;
        }
      }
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

  const freeDeliveryRaw = (cart?.metadata as Record<string, unknown> | null | undefined)?.[
    FREE_DELIVERY_META
  ];
  const freeDeliveryCode = typeof freeDeliveryRaw === "string" ? freeDeliveryRaw : null;

  const inputClass =
    "w-full rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none";

  return (
    <div className="grid grid-cols-1 gap-12 lg:grid-cols-12">
      <div className="lg:col-span-7">
        <Link
          href="/cart"
          className="mb-8 inline-block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]"
        >
          {t("checkout.backToCart")}
        </Link>

        <nav className="mb-10 flex flex-wrap gap-x-5 gap-y-2 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.18em] sm:gap-x-6 sm:tracking-[0.25em]">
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
            <CheckoutAuth />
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
                inputMode="tel"
                autoComplete="tel"
                required
                placeholder={t("checkout.phonePlaceholder")}
                value={form.phone}
                onChange={(e) => setField("phone", formatRuPhoneInput(e.target.value))}
                className={inputClass}
              />
            </Field>
            <p className="text-sm text-[color:var(--color-mute)]">
              {t("checkout.addressStepHint")}
            </p>
            <button
              type="submit"
              disabled={loading}
              className="mt-4 w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] disabled:opacity-60"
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
            <h2 className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {t("checkout.shippingMethod")}
            </h2>
            {shippingOptions.length === 0 ? (
              <p className="text-sm text-[color:var(--color-bone-2)]">
                {t("checkout.noShipping")}
              </p>
            ) : (
              <ul className="space-y-2">
                {shippingOptions.map((opt) => {
                  return (
                    <li key={opt.id}>
                      <label
                        className={cn(
                          "flex cursor-pointer flex-wrap items-center justify-between gap-x-3 gap-y-1 rounded-[2px] border px-4 py-3 transition",
                          selectedShipping === opt.id
                            ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/5"
                            : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <input
                            type="radio"
                            name="shipping"
                            value={opt.id}
                            checked={selectedShipping === opt.id}
                            onChange={() => {
                              setSelectedShipping(opt.id);
                              setPickupPoints([]);
                              setSelectedPickupPoint("");
                              setManualPickupAddress("");
                            }}
                          />
                          <span className="font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                            {shippingOptionLabel(opt)}
                          </span>
                        </span>
                        <span className="ml-auto shrink-0 whitespace-nowrap font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.15em] text-[color:var(--color-brass)]">
                          {t("checkout.shippingFree")}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            )}
            {activePickupCarrier && savedPickups.length > 0 && (
              <div className="space-y-2 border border-[color:var(--color-brass)]/30 bg-[color:var(--color-ink-2)] p-4">
                <p className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
                  {t("account.tabPickup")}
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedPickups.map((saved) => (
                    <button
                      key={saved.id}
                      type="button"
                      onClick={() => applySavedPickup(saved)}
                      className="rounded-[2px] border border-[color:var(--color-ink-3)] px-3 py-1.5 text-left text-[13px] text-[color:var(--color-bone-2)] transition hover:border-[color:var(--color-brass)] hover:text-[color:var(--color-bone)]"
                    >
                      {saved.name}
                      <span className="block text-[color:var(--color-mute)]">
                        {[saved.city, saved.address].filter(Boolean).join(", ")}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            {needsYandexPickup && (
              <div className="space-y-3 border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-4">
                <p className="text-sm text-[color:var(--color-mute)]">
                  {t("checkout.yandexPickupHint")}
                </p>
                <YandexPickupWidget
                  city={form.city}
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
            {needsManualPickupAddress && (
              <div className="space-y-3 border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-4">
                <ManualPickupPicker
                  city={form.city}
                  address={manualPickupAddress}
                  carrierLabel={
                    needsWbPickup
                      ? "Wildberries пункт выдачи"
                      : "Ozon пункт выдачи"
                  }
                  onCityChange={(city) => setField("city", city)}
                  onAddressChange={(address) => {
                    setManualPickupAddress(address);
                    setLocalError(null);
                  }}
                  inputClass={inputClass}
                  labels={{
                    city: t("checkout.city"),
                    address: needsWbPickup
                      ? t("checkout.wbPickupAddress")
                      : t("checkout.ozonPickupAddress"),
                    hint: needsWbPickup
                      ? t("checkout.wbPickupHint")
                      : t("checkout.ozonPickupHint"),
                    placeholder: needsWbPickup
                      ? t("checkout.wbPickupPlaceholder")
                      : t("checkout.ozonPickupPlaceholder"),
                    openOnMap: needsWbPickup
                      ? t("checkout.wbPickupOpenOnMap")
                      : t("checkout.ozonPickupOpenOnMap"),
                  }}
                />
              </div>
            )}
            {/* The logistics step takes no money — say so before the buyer
                worries about where the card form is. */}
            <p className="rounded-[2px] border border-[color:var(--color-brass)]/30 bg-[color:var(--color-brass)]/5 px-4 py-3 text-sm leading-relaxed text-[color:var(--color-bone-2)]">
              {robokassaProviderId
                ? t("checkout.paymentNextStepHint")
                : t("checkout.paymentLaterHint")}
            </p>
            <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="w-full rounded-[2px] border border-[color:var(--color-ink-3)] py-4 sm:flex-1 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)]"
              >
                ← {t("checkout.stepContact")}
              </button>
              <button
                type="submit"
                disabled={
                  loading ||
                  !shippingOptions.length ||
                  (needsPickupPoint && !selectedPickupPoint) ||
                  (needsManualPickupAddress &&
                    (!manualPickupAddress.trim() || !form.city.trim()))
                }
                className="w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 sm:flex-[2] font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] disabled:opacity-60"
              >
                {`${t("checkout.stepPayment")} →`}
              </button>
            </div>
          </form>
        )}

        {step === 3 && (
          <form onSubmit={placeOrder} className="space-y-4">
            <h2 className="font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.3em] text-[color:var(--color-brass)]">
              {robokassaProviderId
                ? t("checkout.paymentChoice")
                : t("checkout.paymentMethod")}
            </h2>
            {robokassaProviderId ? (
              <ul className="space-y-2">
                {(
                  [
                    {
                      id: "online" as const,
                      label: t("checkout.payOnline"),
                      hint: t("checkout.payOnlineHint"),
                    },
                    {
                      id: "manual" as const,
                      label: t("checkout.payManual"),
                      hint: t("checkout.manualHint"),
                    },
                  ] as const
                ).map((choice) => (
                  <li key={choice.id}>
                    <label
                      className={cn(
                        "flex cursor-pointer items-start gap-3 rounded-[2px] border px-4 py-3 transition",
                        paymentChoice === choice.id
                          ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/5"
                          : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                      )}
                    >
                      <input
                        type="radio"
                        name="payment"
                        value={choice.id}
                        checked={paymentChoice === choice.id}
                        onChange={() => setPaymentChoice(choice.id)}
                        className="mt-1 accent-[color:var(--color-brass)]"
                      />
                      <span className="min-w-0">
                        <span className="block font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                          {choice.label}
                        </span>
                        <span className="mt-1 block text-[13px] leading-relaxed text-[color:var(--color-mute)]">
                          {choice.hint}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-[color:var(--color-bone-2)]">
                {t("checkout.manualHint")}
              </p>
            )}
            <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="w-full rounded-[2px] border border-[color:var(--color-ink-3)] py-4 sm:flex-1 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)]"
              >
                ← {t("checkout.stepShipping")}
              </button>
              <button
                type="submit"
                disabled={loading || redirectingToBank}
                className="w-full rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] py-4 sm:flex-[2] font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] disabled:opacity-60"
              >
                {redirectingToBank
                  ? t("checkout.redirectingToBank")
                  : loading
                    ? t("checkout.placing")
                    : payOnline
                      ? t("checkout.payNow")
                      : t("checkout.placeOrder")}
              </button>
            </div>
          </form>
        )}
      </div>

      <aside className="lg:col-span-5">
        <div className="sticky top-28 rounded-sm border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-6">
          <h2 className="mb-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-brass)]">
            {t("checkout.orderContents")}
          </h2>
          <ul className="space-y-4 border-b border-[color:var(--color-ink-3)] pb-4">
            {cart?.items?.map((item) => (
              <li
                key={item.id}
                className="flex items-start justify-between gap-4 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone-2)]"
              >
                <span className="min-w-0">
                  <span className="block text-[color:var(--color-bone)]">
                    {item.product_title ?? item.title}
                  </span>
                  {item.variant_title ? (
                    <span className="mt-1 block text-[13px] text-[color:var(--color-mute)]">
                      {item.variant_title}
                    </span>
                  ) : null}
                  {item.variant?.sku ? (
                    <span className="mt-1 block font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.14em] text-[color:var(--color-mute)]">
                      {t("checkout.sku")}: {item.variant.sku}
                    </span>
                  ) : null}
                  <span className="mt-1 block text-[13px] text-[color:var(--color-mute)]">
                    {t("cart.qty")}: {item.quantity}
                  </span>
                </span>
                <span className="shrink-0 text-[color:var(--color-bone)]">
                  <CartMoney amount={item.total} currencyCode={currency} />
                </span>
              </li>
            ))}
          </ul>
          <form
            onSubmit={submitPromoCode}
            className="border-b border-[color:var(--color-ink-3)] py-4"
          >
            <label
              htmlFor="checkout-promo-code"
              className="mb-2 block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]"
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
                className="rounded-[2px] border border-[color:var(--color-brass)] px-4 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] disabled:opacity-50"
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
            {card ? (
              <BonusCardChoice
                card={card}
                onDone={(message) => {
                  setCard(null);
                  setPromoNotice(message);
                }}
                onCancel={() => setCard(null)}
              />
            ) : null}
            {promoNotice ? (
              <p className="mt-3 font-[family-name:var(--font-body)] text-sm font-medium text-[color:var(--color-bone)]">
                {promoNotice}
              </p>
            ) : null}
            {freeDeliveryCode ? (
              <p className="mt-3 text-[13px] text-[color:var(--color-bone-2)]">
                {t("checkout.card.freeDeliveryLine", { code: freeDeliveryCode })}
              </p>
            ) : null}
            {cart?.promotions?.length ? (
              <ul className="mt-3 space-y-2">
                {cart.promotions.map((promotion) => (
                  <li
                    key={promotion.id}
                    className="flex items-center justify-between gap-3 text-[13px] text-[color:var(--color-bone-2)]"
                  >
                    <span>
                      {loyaltyPercentOf(promotion.code) != null
                        ? t("checkout.loyaltyDiscount", {
                            percent: String(loyaltyPercentOf(promotion.code)),
                          })
                        : promotion.code?.startsWith("LN-")
                          ? t("checkout.card.discountLine", { code: promotion.code })
                          : promotion.code || t("checkout.automaticDiscount")}
                    </span>
                    {promotion.code && !promotion.is_automatic ? (
                      <button
                        type="button"
                        disabled={updatingPromo}
                        onClick={() => void removeAppliedPromo(promotion.code!)}
                        className="font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)] disabled:opacity-50"
                      >
                        {t("checkout.promoRemove")}
                      </button>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </form>
          <dl className="mt-4 space-y-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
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
                {(cart?.shipping_total ?? 0) > 0 ? (
                  <CartMoney
                    amount={cart?.shipping_total}
                    currencyCode={currency}
                  />
                ) : (
                  t("checkout.shippingFree")
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex justify-between border-t border-[color:var(--color-ink-3)] pt-4 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-bone)]">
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

function shippingOptionLabel(option: ShippingOptionRow) {
  if (String(option.data?.id ?? "") === "manual-pickup") {
    return "Самовывоз — Волгоград, ул. Менделеева, 100";
  }
  if (isCarrierPickup(option, "yandex")) return "Яндекс Доставка — ПВЗ";
  if (isCarrierPickup(option, "ozon")) return "Ozon — ПВЗ";
  if (isCarrierPickup(option, "wb")) return "Wildberries — ПВЗ";
  if (option.name?.trim()) return option.name;
  return option.id;
}

function isCourierOption(option: ShippingOptionRow) {
  const haystack = [option.name, option.data?.id, option.data?.delivery_type]
    .map((value) => String(value ?? "").toLowerCase())
    .join(" ");
  return haystack.includes("courier") || haystack.includes("курьер");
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
  if (
    /not found station|склад-источник не найден|пункт отгрузки не найден|YANDEX_DELIVERY_(DROP_OFF_)?STATION_ID|самопривоза на СЦ/i.test(
      raw
    )
  ) {
    return t("checkout.yandexStationMissing");
  }
  if (/Яндекс Доставка:/i.test(raw) || /Yandex Delivery/i.test(raw)) {
    return raw.replace(/^Yandex Delivery \d+:\s*/i, "Яндекс Доставка: ");
  }
  if (/An unknown error occurred/i.test(raw)) {
    return t("checkout.error");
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
      <span className="mb-1 block font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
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
        active
          ? "text-[color:var(--color-brass)]"
          : "text-[color:var(--color-mute)]"
      )}
    >
      {n}. {label}
    </span>
  );
}
