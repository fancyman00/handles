import crypto from "node:crypto"
import type { RobokassaHashAlgorithm } from "./config"

function digest(algorithm: RobokassaHashAlgorithm, value: string) {
  return crypto.createHash(algorithm).update(value, "utf8").digest("hex")
}

function shpParts(values: Record<string, unknown>) {
  return Object.entries(values)
    .filter(([key]) => key.toLowerCase().startsWith("shp_"))
    .map(([key, value]) => [key, stringValue(value)] as const)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, value]) => `${key}=${value}`)
}

export function paymentSignature(
  algorithm: RobokassaHashAlgorithm,
  merchantLogin: string,
  outSum: string,
  invId: string,
  modifiers: string[],
  password1: string,
  values: Record<string, unknown>
) {
  return digest(
    algorithm,
    [merchantLogin, outSum, invId, ...modifiers, password1, ...shpParts(values)].join(":")
  )
}

export function resultSignature(
  algorithm: RobokassaHashAlgorithm,
  password2: string,
  values: Record<string, unknown>
) {
  return digest(
    algorithm,
    [stringValue(valueOf(values, "OutSum")), stringValue(valueOf(values, "InvId")), password2, ...shpParts(values)].join(":")
  )
}

export function hasValidResultSignature(
  algorithm: RobokassaHashAlgorithm,
  password2: string,
  values: Record<string, unknown>
) {
  const actual = stringValue(valueOf(values, "SignatureValue")).toLowerCase()
  const expected = resultSignature(algorithm, password2, values)
  if (!/^[a-f\d]+$/.test(actual) || actual.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"))
}

export function opStateSignature(
  algorithm: RobokassaHashAlgorithm,
  merchantLogin: string,
  invId: string,
  password2: string
) {
  return digest(algorithm, `${merchantLogin}:${invId}:${password2}`)
}

export function createRefundToken(password3: string, payload: Record<string, unknown>) {
  const header = base64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }))
  const body = base64Url(JSON.stringify(payload))
  const signature = crypto.createHmac("sha256", password3).update(`${header}.${body}`, "utf8").digest("base64url")
  return `${header}.${body}.${signature}`
}

export function valueOf(values: Record<string, unknown>, wanted: string) {
  const key = Object.keys(values).find((candidate) => candidate.toLowerCase() === wanted.toLowerCase())
  return key ? values[key] : undefined
}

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

function base64Url(value: string) {
  return Buffer.from(value, "utf8").toString("base64url")
}
