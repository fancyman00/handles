import { randomInt } from "node:crypto"

/** Bonuses an insert card opens; the holder picks exactly one. */
export const BONUSES = ["discount5", "privilege3", "free_delivery"] as const
export type Bonus = (typeof BONUSES)[number]

export const DISCOUNT_PERCENT = 5
export const PRIVILEGE_PERCENT = 3

/** No 0/O, 1/I/L: the code is retyped from a printed card. */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
const PREFIX = "LN"

/** `LN-7K3Q-9XWD`: 8 random characters, ~10^12 combinations. */
export function newCode(): string {
  let body = ""
  for (let i = 0; i < 8; i++) body += ALPHABET[randomInt(ALPHABET.length)]
  return `${PREFIX}-${body.slice(0, 4)}-${body.slice(4)}`
}

/**
 * What the buyer typed → the stored form, or null if it cannot be a card code.
 * Forgives case, spaces, missing or extra dashes and the look-alikes the
 * alphabet leaves out (O→0 is not in the alphabet, so it never appears).
 */
export function normalizeCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const compact = raw.toUpperCase().replace(/[^0-9A-Z]/g, "")
  if (!compact.startsWith(PREFIX)) return null
  const body = compact.slice(PREFIX.length)
  if (body.length !== 8) return null
  for (const ch of body) if (!ALPHABET.includes(ch)) return null
  return `${PREFIX}-${body.slice(0, 4)}-${body.slice(4)}`
}

export function isBonus(value: unknown): value is Bonus {
  return typeof value === "string" && (BONUSES as readonly string[]).includes(value)
}
