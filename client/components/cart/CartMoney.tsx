"use client";

import { formatPrice } from "@/lib/utils";
import { medusaAmount } from "@/lib/cart/money";

export function CartMoney({
  amount,
  currencyCode,
}: {
  amount: number | null | undefined;
  currencyCode?: string | null;
}) {
  const currency = (currencyCode ?? "EUR").toUpperCase();
  return <>{formatPrice(medusaAmount(amount), currency)}</>;
}
