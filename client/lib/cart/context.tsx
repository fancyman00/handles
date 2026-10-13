"use client";

import type { HttpTypes } from "@medusajs/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { CART_FIELDS, commerceConfigured } from "@/lib/medusa/config";
import { resolveStoreRegion, type StoreRegionInfo } from "@/lib/medusa/region";
import { createMedusaSdk } from "@/lib/sdk";
import {
  clearStoredCartId,
  getStoredCartId,
  rememberOrderId,
  setStoredCartId,
} from "@/lib/cart/storage";

type CartContextValue = {
  enabled: boolean;
  ready: boolean;
  loading: boolean;
  error: string | null;
  cart: HttpTypes.StoreCart | null;
  region: StoreRegionInfo | null;
  itemCount: number;
  refreshCart: () => Promise<void>;
  addVariant: (variantId: string, quantity: number) => Promise<void>;
  updateLineQuantity: (lineId: string, quantity: number) => Promise<void>;
  removeLine: (lineId: string) => Promise<void>;
  updateCart: (body: HttpTypes.StoreUpdateCart) => Promise<void>;
  applyPromoCode: (code: string) => Promise<void>;
  removePromoCode: (code: string) => Promise<void>;
  addShippingMethod: (
    optionId: string,
    data?: Record<string, unknown>
  ) => Promise<void>;
  initiatePayment: (
    providerId: string,
    data?: Record<string, unknown>
  ) => Promise<Record<string, unknown> | null>;
  completeCheckout: () => Promise<
    | { ok: true; order: HttpTypes.StoreOrder }
    | { ok: false; message: string }
  >;
  resetCart: () => Promise<void>;
  /** After sign-in: claim this cart for the Customer and fold in their other carts. */
  mergeGuestCart: () => Promise<void>;
};

const CartContext = createContext<CartContextValue | null>(null);

async function retrieveCart(cartId: string) {
  const sdk = createMedusaSdk();
  return sdk.store.cart.retrieve(cartId, { fields: CART_FIELDS });
}

export function CartProvider({ children }: { children: ReactNode }) {
  const enabled = commerceConfigured();
  const [ready, setReady] = useState(!enabled);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cart, setCart] = useState<HttpTypes.StoreCart | null>(null);
  const [region, setRegion] = useState<StoreRegionInfo | null>(null);

  const ensureCart = useCallback(async (): Promise<HttpTypes.StoreCart> => {
    const sdk = createMedusaSdk();
    const reg = region ?? (await resolveStoreRegion());
    if (!region) setRegion(reg);

    const storedId = getStoredCartId();
    if (storedId) {
      try {
        const { cart: existing } = await retrieveCart(storedId);
        if (existing?.id && !existing.completed_at) {
          setCart(existing);
          return existing;
        }
        clearStoredCartId();
      } catch {
        clearStoredCartId();
      }
    }

    const { cart: created } = await sdk.store.cart.create({
      region_id: reg.id,
    });
    setStoredCartId(created.id);
    setCart(created);
    return created;
  }, [region]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        await ensureCart();
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to initialize cart");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
          setReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enabled, ensureCart]);

  const refreshCart = useCallback(async () => {
    if (!enabled || !cart?.id) return;
    const { cart: next } = await retrieveCart(cart.id);
    setCart(next);
  }, [enabled, cart?.id]);

  const withCartMutation = useCallback(
    async <T,>(fn: (cartId: string) => Promise<T>): Promise<T> => {
      setLoading(true);
      setError(null);
      try {
        const current = cart ?? (await ensureCart());
        const result = await fn(current.id);
        const { cart: next } = await retrieveCart(current.id);
        setCart(next);
        return result;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Cart operation failed";
        setError(msg);
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [cart, ensureCart]
  );

  const addVariant = useCallback(
    async (variantId: string, quantity: number) => {
      await withCartMutation((cartId) =>
        createMedusaSdk().store.cart.createLineItem(
          cartId,
          { variant_id: variantId, quantity },
          { fields: CART_FIELDS }
        )
      );
    },
    [withCartMutation]
  );

  const updateLineQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      if (quantity < 1) {
        await withCartMutation((cartId) =>
          createMedusaSdk().store.cart.deleteLineItem(cartId, lineId, {
            fields: CART_FIELDS,
          })
        );
        return;
      }
      await withCartMutation((cartId) =>
        createMedusaSdk().store.cart.updateLineItem(
          cartId,
          lineId,
          { quantity },
          { fields: CART_FIELDS }
        )
      );
    },
    [withCartMutation]
  );

  const removeLine = useCallback(
    async (lineId: string) => {
      await withCartMutation((cartId) =>
        createMedusaSdk().store.cart.deleteLineItem(cartId, lineId, {
          fields: CART_FIELDS,
        })
      );
    },
    [withCartMutation]
  );

  const updateCart = useCallback(
    async (body: HttpTypes.StoreUpdateCart) => {
      await withCartMutation((cartId) =>
        createMedusaSdk().store.cart.update(cartId, body, { fields: CART_FIELDS })
      );
    },
    [withCartMutation]
  );

  const setPromoCodes = useCallback(
    async (promoCodes: string[]) => {
      await updateCart({ promo_codes: promoCodes });
    },
    [updateCart]
  );

  const applyPromoCode = useCallback(
    async (code: string) => {
      const normalizedCode = code.trim().toUpperCase();
      if (!normalizedCode) return;

      const currentCodes = (cart?.promotions ?? [])
        .filter((promotion) => !promotion.is_automatic)
        .map((promotion) => promotion.code?.trim())
        .filter(
          (promotionCode): promotionCode is string => Boolean(promotionCode)
        );

      if (
        currentCodes.some(
          (promotionCode) => promotionCode.toUpperCase() === normalizedCode
        )
      ) {
        return;
      }

      await setPromoCodes([...currentCodes, normalizedCode]);
    },
    [cart?.promotions, setPromoCodes]
  );

  const removePromoCode = useCallback(
    async (code: string) => {
      const normalizedCode = code.trim().toUpperCase();
      const remainingCodes = (cart?.promotions ?? [])
        .filter((promotion) => !promotion.is_automatic)
        .map((promotion) => promotion.code?.trim())
        .filter(
          (promotionCode): promotionCode is string =>
            typeof promotionCode === "string" &&
            promotionCode.toUpperCase() !== normalizedCode
        );
      await setPromoCodes(remainingCodes);
    },
    [cart?.promotions, setPromoCodes]
  );

  const addShippingMethod = useCallback(
    async (optionId: string, data?: Record<string, unknown>) => {
      await withCartMutation((cartId) =>
        createMedusaSdk().store.cart.addShippingMethod(
          cartId,
          { option_id: optionId, data },
          { fields: CART_FIELDS }
        )
      );
    },
    [withCartMutation]
  );

  const initiatePayment = useCallback(
    async (providerId: string, data?: Record<string, unknown>) => {
      const current = cart ?? (await ensureCart());
      const sdk = createMedusaSdk();
      setLoading(true);
      setError(null);
      try {
        const result = await sdk.store.payment.initiatePaymentSession(current, {
          provider_id: providerId,
          data,
        });
        const { cart: next } = await retrieveCart(current.id);
        setCart(next);
        const session = result.payment_collection?.payment_sessions?.find(
          (item) => item.provider_id === providerId
        );
        return (session?.data as Record<string, unknown> | undefined) ?? null;
      } catch (e) {
        const msg = e instanceof Error ? e.message : "Payment setup failed";
        setError(msg);
        throw e;
      } finally {
        setLoading(false);
      }
    },
    [cart, ensureCart]
  );

  const completeCheckout = useCallback(async () => {
    if (!cart?.id) {
      return { ok: false as const, message: "Cart is empty" };
    }
    setLoading(true);
    setError(null);
    try {
      const sdk = createMedusaSdk();
      const result = await sdk.store.cart.complete(cart.id, {
        fields: "id,display_id,email,status,total,currency_code,*items",
      });

      if (result.type === "order" && result.order) {
        rememberOrderId(result.order.id);
        clearStoredCartId();
        setCart(null);
        await ensureCart();
        return { ok: true as const, order: result.order };
      }

      const msg =
        result.type === "cart" && result.error
          ? String(result.error.message ?? result.error)
          : "Could not complete checkout";
      if (result.type === "cart" && result.cart) {
        setCart(result.cart);
      }
      return { ok: false as const, message: msg };
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Checkout failed";
      setError(msg);
      return { ok: false as const, message: msg };
    } finally {
      setLoading(false);
    }
  }, [cart?.id, ensureCart]);

  const resetCart = useCallback(async () => {
    clearStoredCartId();
    setCart(null);
    await ensureCart();
  }, [ensureCart]);

  const mergeGuestCart = useCallback(async () => {
    const current = cart ?? (await ensureCart());
    const sdk = createMedusaSdk();
    setLoading(true);
    setError(null);
    try {
      await sdk.client.fetch(`/store/carts/${current.id}/merge`, {
        method: "POST",
      });
      const { cart: next } = await retrieveCart(current.id);
      setCart(next);
    } catch (e) {
      // Not signed in, or nothing to merge — keep the current cart as-is.
      setError(e instanceof Error ? e.message : null);
    } finally {
      setLoading(false);
    }
  }, [cart, ensureCart]);

  const itemCount = useMemo(
    () =>
      cart?.items?.reduce((sum, item) => sum + (item.quantity ?? 0), 0) ?? 0,
    [cart?.items]
  );

  const value = useMemo<CartContextValue>(
    () => ({
      enabled,
      ready,
      loading,
      error,
      cart,
      region,
      itemCount,
      refreshCart,
      addVariant,
      updateLineQuantity,
      removeLine,
      updateCart,
      applyPromoCode,
      removePromoCode,
      addShippingMethod,
      initiatePayment,
      completeCheckout,
      resetCart,
      mergeGuestCart,
    }),
    [
      enabled,
      ready,
      loading,
      error,
      cart,
      region,
      itemCount,
      refreshCart,
      addVariant,
      updateLineQuantity,
      removeLine,
      updateCart,
      applyPromoCode,
      removePromoCode,
      addShippingMethod,
      initiatePayment,
      completeCheckout,
      resetCart,
      mergeGuestCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart must be used within CartProvider");
  }
  return ctx;
}
