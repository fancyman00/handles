/** Medusa v2 store money fields are already in major currency units. */
export function medusaAmount(amount: number | null | undefined): number {
  if (amount == null || Number.isNaN(amount)) return 0;
  return Number(amount);
}
