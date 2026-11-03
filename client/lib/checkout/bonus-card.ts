import { createMedusaSdk } from "@/lib/sdk";

/** Mirrors `server/src/modules/bonus-card`. */
export type CardBonus = "discount5" | "privilege3" | "free_delivery";

export type CardCode = {
  code: string;
  status: "new" | "chosen" | "used";
  bonus: CardBonus | null;
};

/** Cart metadata key the server sets for the free-delivery bonus. */
export const FREE_DELIVERY_META = "bonus_free_delivery_code";

/** Insert-card codes look like `LN-7K3Q-9XWD`; anything else is a plain promo code. */
export function looksLikeCardCode(raw: string): boolean {
  return /^LN[^0-9A-Z]*[0-9A-Z]{4}[^0-9A-Z]*[0-9A-Z]{4}$/i.test(raw.trim());
}

export async function lookupCardCode(raw: string): Promise<CardCode | null> {
  const sdk = createMedusaSdk();
  try {
    return await sdk.client.fetch<CardCode>(
      `/store/bonus-codes/${encodeURIComponent(raw.trim())}`
    );
  } catch {
    return null;
  }
}

export async function chooseCardBonus(code: string, bonus: CardBonus, cartId: string) {
  const sdk = createMedusaSdk();
  return sdk.client.fetch<CardCode>(`/store/bonus-codes/${encodeURIComponent(code)}`, {
    method: "POST",
    body: { bonus, cart_id: cartId },
  });
}
