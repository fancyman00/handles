"use client";

import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useCart } from "@/lib/cart/context";
import { useI18n } from "@/lib/i18n/provider";
import { AuthPanel } from "@/components/account/AuthPanel";

/**
 * Optional sign-in at checkout. Signing in never blocks a Guest — it just
 * claims and merges the current cart, then prefills the contact step. A Guest
 * who ignores this can complete checkout as before.
 */
export function CheckoutAuth() {
  const { t } = useI18n();
  const { enabled, signedIn, customer } = useAuth();
  const { cart, mergeGuestCart, resetCart } = useCart();
  const [open, setOpen] = useState(false);
  const claimedCart = useRef<string | null>(null);

  // A Customer can sign in from the Cabinet before opening checkout. A cart
  // created while they were a Guest still needs claiming for group discounts.
  useEffect(() => {
    if (!signedIn || !customer?.id || !cart?.id || cart.customer_id === customer.id) return;
    const key = `${customer.id}:${cart.id}`;
    if (claimedCart.current === key) return;
    claimedCart.current = key;
    if (cart.customer_id) {
      // A previous account's cart can remain in this browser after sign-out.
      void resetCart();
    } else {
      void mergeGuestCart();
    }
  }, [signedIn, customer?.id, cart?.id, cart?.customer_id, mergeGuestCart, resetCart]);

  if (!enabled) return null;

  if (signedIn && customer) {
    return (
      <div className="mb-6 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] px-4 py-3 font-[family-name:var(--font-mono)] text-[15px] tracking-[0.06em] text-[color:var(--color-bone-2)]">
        {customer.email}
      </div>
    );
  }

  return (
    <div className="mb-6 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] p-4">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between font-[family-name:var(--font-mono)] text-[14px] uppercase tracking-[0.2em] text-[color:var(--color-bone-2)]"
      >
        <span>{t("account.haveAccount")}</span>
        <span className="text-[color:var(--color-brass)]">
          {open ? "×" : t("account.signIn")}
        </span>
      </button>

      {open && (
        <div className="mt-4">
          <AuthPanel
            onDone={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
