import { createMedusaSdk } from "@/lib/sdk";

/** Loyalty ladder status — mirrors `server/src/modules/loyalty`. */
export type LoyaltyStatus = {
  /** Paid for non-canceled orders, net of refunds, ₽. */
  spent: number;
  percent: number;
  next: { threshold: number; percent: number; remaining: number } | null;
  tiers: { threshold: number; percent: number }[];
};

export async function getMyLoyalty(): Promise<LoyaltyStatus> {
  const sdk = createMedusaSdk();
  const { loyalty } = await sdk.client.fetch<{ loyalty: LoyaltyStatus }>(
    "/store/customers/me/loyalty"
  );
  return loyalty;
}

/** `LOYALTY-5` → 5; anything else → null. */
export function loyaltyPercentOf(code: string | null | undefined): number | null {
  const match = code?.match(/^LOYALTY-(\d+(?:\.\d+)?)$/i);
  return match ? Number(match[1]) : null;
}
