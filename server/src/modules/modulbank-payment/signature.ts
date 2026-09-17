import crypto from "node:crypto"

/**
 * Modulbank signs a request as sha1(secret + sha1(secret + payload)) where
 * payload is `key=base64(value)` for every non-empty field except `signature`,
 * joined by `&` in key order. The same algorithm signs the payment form, the
 * API calls and the callback the bank posts back.
 */
export function modulbankSignature(secretKey: string, values: Record<string, unknown>) {
  const payload = Object.keys(values)
    .filter((key) => key !== "signature")
    .sort()
    .map((key) => [key, stringValue(values[key])] as const)
    .filter(([, value]) => value !== "")
    .map(([key, value]) => `${key}=${Buffer.from(value, "utf8").toString("base64")}`)
    .join("&")
  const inner = crypto.createHash("sha1").update(secretKey + payload, "utf8").digest("hex")
  return crypto.createHash("sha1").update(secretKey + inner, "utf8").digest("hex")
}

export function hasValidSignature(secretKey: string, values: Record<string, unknown>) {
  const actual = stringValue(values.signature).toLowerCase()
  const expected = modulbankSignature(secretKey, values)
  if (!/^[a-f\d]{40}$/.test(actual)) return false
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"))
}

/** Callback bodies arrive form-encoded; nested values (if any) are kept as JSON. */
export function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      item != null && typeof item === "object" ? JSON.stringify(item) : stringValue(item),
    ])
  )
}

export function stringValue(value: unknown) {
  return value == null ? "" : String(value)
}
