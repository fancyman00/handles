"use client";

import { useState } from "react";
import {
  handlePurchasable,
  pickVariantForHandle,
  type Finish,
  type Handle,
} from "@/lib/handles";
import { useCart } from "@/lib/cart/context";
import { useI18n } from "@/lib/i18n/provider";
import { formatPrice } from "@/lib/utils";
import { cn } from "@/lib/utils";

type Props = {
  handle: Handle;
  finishId: Finish["id"];
  sizeMm?: number;
  quantity: number;
  className?: string;
};

export function AddToBagButton({
  handle,
  finishId,
  sizeMm,
  quantity,
  className,
}: Props) {
  const { t } = useI18n();
  const { enabled, loading, addVariant } = useCart();
  const [status, setStatus] = useState<"idle" | "ok" | "err">("idle");

  const variant = pickVariantForHandle(handle, finishId, sizeMm);
  const purchasable = enabled && handlePurchasable(handle) && variant;
  const linePrice = (variant?.price ?? handle.price) * quantity;
  const currency = variant?.currency ?? handle.currency;

  const onClick = async () => {
    if (!purchasable || !variant) return;
    setStatus("idle");
    try {
      await addVariant(variant.id, quantity);
      setStatus("ok");
      setTimeout(() => setStatus("idle"), 2000);
    } catch {
      setStatus("err");
    }
  };

  if (!enabled) {
    return (
      <p
        className={cn(
          "mt-4 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]",
          className
        )}
      >
        {t("product.commerceOff")}
      </p>
    );
  }

  if (!purchasable) {
    return (
      <p
        className={cn(
          "mt-4 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-mute)]",
          className
        )}
      >
        {t("product.commerceOff")}
      </p>
    );
  }

  const label =
    status === "ok"
      ? t("product.added")
      : status === "err"
        ? t("product.addError")
        : loading
          ? t("product.adding")
          : t("product.addToBag", { qty: String(quantity) });

  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      className={cn(
        "group relative mt-4 flex w-full items-center justify-between rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)] px-6 py-5 font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.3em] text-[color:var(--color-bone)] transition hover:bg-[color:var(--color-brass-deep)] disabled:opacity-60",
        className
      )}
    >
      <span>
        {label} —{" "}
        <span className="whitespace-nowrap text-[15px] font-bold tracking-[0.12em]">
          {formatPrice(linePrice, currency)}
        </span>
      </span>
      <span>↗</span>
    </button>
  );
}
