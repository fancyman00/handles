/**
 * Loyalty ladder: the more a Customer has paid for their Orders, the bigger
 * the discount on every next Order. Amounts are roubles, inclusive.
 *
 * The ladder lives here, not in Admin: the promotions that grant the discount
 * are re-synced to these numbers on every boot.
 */
export type LoyaltyTier = {
  /** Paid total that opens the tier, ₽. */
  threshold: number
  /** Discount on the whole order, %. */
  percent: number
}

export const LOYALTY_TIERS: LoyaltyTier[] = [
  { threshold: 50_000, percent: 3 },
  { threshold: 100_000, percent: 5 },
  { threshold: 250_000, percent: 10 },
  { threshold: 500_000, percent: 15 },
]

/** Promotion code of the automatic discount for a tier — `LOYALTY-5`. */
export const LOYALTY_CODE_PREFIX = "LOYALTY-"

export function loyaltyCode(tier: LoyaltyTier) {
  return `${LOYALTY_CODE_PREFIX}${tier.percent}`
}

/** The highest tier `spent` reaches, or null below the first step. */
export function tierFor(spent: number): LoyaltyTier | null {
  let hit: LoyaltyTier | null = null
  for (const tier of LOYALTY_TIERS) {
    if (spent >= tier.threshold) hit = tier
  }
  return hit
}

/** The step after `spent`, or null at the top of the ladder. */
export function nextTierFor(spent: number): LoyaltyTier | null {
  return LOYALTY_TIERS.find((tier) => spent < tier.threshold) ?? null
}
