import { createMedusaSdk } from "@/lib/sdk";

/** Mirrors `server/src/modules/bonus-card`. */
export type CardBonus = "discount5" | "privilege3" | "free_delivery";

export type CardCode = {
  code: string;
  status: "new" | "chosen" | "used";
  bonus: CardBonus | null;
  /** One-order discount, % (null on old codes = 5). */
  percent: number | null;
};

/** Cart metadata key the server sets for the free-delivery bonus. */
export const FREE_DELIVERY_META = "bonus_free_delivery_code";

/** A Seller-issued code, or null when the text is an ordinary promo code. */
export async function lookupBonusCode(raw: string): Promise<CardCode | null> {
  const sdk = createMedusaSdk();
  try {
    return await sdk.client.fetch<CardCode>(
      `/store/bonus-codes/${encodeURIComponent(raw.trim())}`
    );
  } catch {
    return null;
  }
}

/** Apply the code's bonus to this cart (and the signed-in Customer). */
export async function applyBonusCode(code: string, cartId: string) {
  const sdk = createMedusaSdk();
  return sdk.client.fetch<CardCode>(`/store/bonus-codes/${encodeURIComponent(code)}`, {
    method: "POST",
    body: { cart_id: cartId },
  });
}
