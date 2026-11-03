import { randomInt } from "node:crypto"

/** Bonuses a code can carry; the Seller picks one when creating the code. */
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
 * A generated card code as the buyer may retype it → its stored form, or null.
 * Forgives case, spaces and missing or extra dashes.
 */
export function normalizeCardCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const compact = raw.toUpperCase().replace(/[^0-9A-Z]/g, "")
  if (!compact.startsWith(PREFIX)) return null
  const body = compact.slice(PREFIX.length)
  if (body.length !== 8) return null
  for (const ch of body) if (!ALPHABET.includes(ch)) return null
  return `${PREFIX}-${body.slice(0, 4)}-${body.slice(4)}`
}

/** A code the Seller typed themselves: letters (Latin or Cyrillic), digits, dashes. */
export function normalizeCustomCode(raw: unknown): string | null {
  if (typeof raw !== "string") return null
  const code = raw.trim().toUpperCase().replace(/\s+/g, "")
  return /^[\p{L}\d][\p{L}\d-]{2,31}$/u.test(code) ? code : null
}

/** Every stored form the typed text could stand for, most literal first. */
export function lookupForms(raw: unknown): string[] {
  const forms = [normalizeCustomCode(raw), normalizeCardCode(raw)].filter(
    (code): code is string => Boolean(code)
  )
  return [...new Set(forms)]
}

export function isBonus(value: unknown): value is Bonus {
  return typeof value === "string" && (BONUSES as readonly string[]).includes(value)
}
