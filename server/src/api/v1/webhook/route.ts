import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules, PaymentWebhookEvents } from "@medusajs/framework/utils"

type YandexWebhookPayload = {
  merchantId?: string
  event?: string
  order?: { orderId?: string; paymentStatus?: string }
}

type YandexJwk = {
  kid?: string
  alg?: string
  kty: string
  crv?: string
  x?: string
  y?: string
  use?: string
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const token = Buffer.isBuffer(req.rawBody)
      ? req.rawBody.toString("utf8").trim()
      : typeof req.body === "string"
        ? req.body.trim()
        : ""

    const payload = await verifyYandexToken(token)
    const expectedMerchantId = process.env.YANDEX_PAY_MERCHANT_ID?.trim()
    if (!expectedMerchantId || payload.merchantId !== expectedMerchantId) {
      return res.status(401).json({
        status: "fail",
        reasonCode: "UNAUTHORIZED",
        reason: "Merchant ID does not match",
      })
    }

    const eventBus = req.scope.resolve(Modules.EVENT_BUS)
    await eventBus.emit({
      name: PaymentWebhookEvents.WebhookReceived,
      data: {
        provider: "pp_yandex-pay_yandex-pay",
        payload: {
          data: payload,
          rawData: req.rawBody,
          headers: req.headers,
        },
      },
    })

    return res.status(200).json({ status: "success" })
  } catch (error) {
    const expired = error instanceof Error && error.message === "TOKEN_EXPIRED"
    return res.status(400).json({
      status: "fail",
      reasonCode: expired ? "TOKEN_EXPIRED" : "UNAUTHORIZED",
      reason: error instanceof Error ? error.message : "Invalid webhook token",
    })
  }
}

async function verifyYandexToken(token: string): Promise<YandexWebhookPayload> {
  const [encodedHeader, encodedPayload, encodedSignature] = token.split(".")
  if (!encodedHeader || !encodedPayload || !encodedSignature) {
    throw new Error("JWT token is malformed")
  }

  const header = decodePart<{ alg?: string; kid?: string; typ?: string }>(encodedHeader)
  if (header.alg !== "ES256" || header.typ !== "JWT" || !header.kid) {
    throw new Error("JWT header is invalid")
  }

  const apiUrl = process.env.YANDEX_PAY_API_URL || "https://pay.yandex.ru"
  const response = await fetch(`${apiUrl.replace(/\/$/, "")}/api/jwks`)
  if (!response.ok) throw new Error("Could not load Yandex Pay public keys")
  const jwks = await response.json() as { keys?: YandexJwk[] }
  const jwk = jwks.keys?.find((key) => key.kid === header.kid && key.alg === "ES256")
  if (!jwk) throw new Error("JWT signing key was not found")

  const key = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "ECDSA", namedCurve: "P-256" },
    false,
    ["verify"]
  )
  const valid = await crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    base64UrlBytes(encodedSignature),
    new TextEncoder().encode(`${encodedHeader}.${encodedPayload}`)
  )
  if (!valid) throw new Error("JWT signature is invalid")

  const payload = decodePart<YandexWebhookPayload & { exp?: number; iat?: number }>(encodedPayload)
  const now = Math.floor(Date.now() / 1000)
  if (!payload.exp || payload.exp <= now) throw new Error("TOKEN_EXPIRED")
  if (!payload.iat || payload.iat > now + 60) throw new Error("JWT issue time is invalid")
  return payload
}

function decodePart<T>(value: string): T {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as T
}

function base64UrlBytes(value: string) {
  return Uint8Array.from(Buffer.from(value, "base64url"))
}
