import crypto from "node:crypto"
import {
  AbstractPaymentProvider,
  BigNumber,
  MedusaError,
  PaymentActions,
  PaymentSessionStatus,
} from "@medusajs/framework/utils"
import type {
  AuthorizePaymentInput,
  AuthorizePaymentOutput,
  CancelPaymentInput,
  CancelPaymentOutput,
  CapturePaymentInput,
  CapturePaymentOutput,
  DeletePaymentInput,
  DeletePaymentOutput,
  GetPaymentStatusInput,
  GetPaymentStatusOutput,
  InitiatePaymentInput,
  InitiatePaymentOutput,
  ProviderWebhookPayload,
  RefundPaymentInput,
  RefundPaymentOutput,
  RetrievePaymentInput,
  RetrievePaymentOutput,
  UpdatePaymentInput,
  UpdatePaymentOutput,
  WebhookActionResult,
} from "@medusajs/framework/types"

export type PsbPaymentOptions = {
  gatewayUrl: string
  terminal: string
  merchant: string
  merchantName: string
  component1: string
  component2: string
  storefrontUrl: string
  backendUrl: string
}

const PAYMENT_SIGNATURE_FIELDS = [
  "AMOUNT", "CURRENCY", "ORDER", "MERCH_NAME", "MERCHANT", "TERMINAL",
  "EMAIL", "TRTYPE", "TIMESTAMP", "NONCE", "BACKREF",
] as const

const CALLBACK_SIGNATURE_FIELDS = [
  ...PAYMENT_SIGNATURE_FIELDS, "RESULT", "RC", "RCTEXT", "AUTHCODE", "RRN", "INT_REF",
] as const

export default class PsbPaymentProviderService extends AbstractPaymentProvider<PsbPaymentOptions> {
  static identifier = "psb"

  constructor(container: Record<string, unknown>, options: PsbPaymentOptions) {
    super(container, options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const required = [
      "gatewayUrl", "terminal", "merchant", "merchantName", "component1",
      "component2", "storefrontUrl", "backendUrl",
    ]
    const missing = required.filter((key) => !String(options[key] ?? "").trim())
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `PSB payment options are missing: ${missing.join(", ")}`
      )
    }
    for (const key of ["component1", "component2"] as const) {
      const value = String(options[key])
      if (!/^[a-f\d]+$/i.test(value) || value.length % 2 !== 0) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `PSB ${key} must be an even-length hexadecimal string.`
        )
      }
    }
    if (String(options.component1).length !== String(options.component2).length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "PSB key components must have the same length."
      )
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    if (input.currency_code.toUpperCase() !== "RUB") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "PSB acquiring is configured for RUB payments only."
      )
    }

    const sessionId = stringValue(input.data?.session_id)
    if (!sessionId) throw new Error("Medusa payment session ID is missing.")
    const cartId = stringValue(input.data?.cart_id)
    const email = stringValue(input.data?.email)
    const amount = new BigNumber(input.amount).numeric.toFixed(2)
    const backref = new URL("checkout", ensureTrailingSlash(this.config.storefrontUrl))
    backref.searchParams.set("psb_return", "1")
    if (cartId) backref.searchParams.set("cart_id", cartId)

    const fields: Record<string, string> = {
      AMOUNT: amount,
      CURRENCY: "RUB",
      ORDER: sessionId,
      DESC: `Order ${cartId || sessionId}`,
      TERMINAL: this.config.terminal,
      TRTYPE: "1",
      MERCH_NAME: this.config.merchantName,
      MERCHANT: this.config.merchant,
      EMAIL: email,
      TIMESTAMP: utcTimestamp(),
      NONCE: crypto.randomBytes(16).toString("hex"),
      BACKREF: backref.toString(),
      NOTIFY_URL: `${this.config.backendUrl.replace(/\/$/, "")}/hooks/payment/pp_psb_psb`,
    }
    fields.P_SIGN = this.sign(fields, PAYMENT_SIGNATURE_FIELDS)

    return {
      id: sessionId,
      status: PaymentSessionStatus.PENDING,
      data: {
        psb_gateway_url: this.config.gatewayUrl,
        psb_form_fields: fields,
        psb_order: sessionId,
        cart_id: cartId,
      },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    // Reached by Medusa only after the signed callback below has been validated.
    return { data: input.data, status: PaymentSessionStatus.CAPTURED }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return { data: input.data, status: PaymentSessionStatus.PENDING }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: input.data, status: PaymentSessionStatus.PENDING }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    return { data: input.data }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    // TRTYPE=1 is a one-stage payment, so PSB has already captured it.
    return { data: input.data }
  }

  async refundPayment(_input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "PSB refunds require RRN and INT_REF reconciliation and are not enabled yet."
    )
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const values = upperCaseRecord(payload.data)
    const sessionId = values.ORDER
    const amount = Number(values.AMOUNT)
    if (!sessionId || !Number.isFinite(amount)) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    const expected = this.sign(values, CALLBACK_SIGNATURE_FIELDS)
    if (!safeEqualHex(values.P_SIGN ?? "", expected)) {
      return { action: PaymentActions.FAILED }
    }
    if (values.RESULT !== "0" || values.RC?.toUpperCase() !== "00") {
      return { action: PaymentActions.FAILED }
    }

    return {
      action: PaymentActions.AUTHORIZED,
      data: { session_id: sessionId, amount: new BigNumber(amount) },
    }
  }

  private sign(values: Record<string, string>, fields: readonly string[]) {
    const message = fields.map((field) => {
      const value = values[field] ?? ""
      return value ? `${Buffer.byteLength(value, "utf8")}${value}` : "-"
    }).join("")
    return crypto
      .createHmac("sha256", xorHex(this.config.component1, this.config.component2))
      .update(message, "utf8")
      .digest("hex")
      .toUpperCase()
  }
}

function xorHex(first: string, second: string) {
  const a = Buffer.from(first, "hex")
  const b = Buffer.from(second, "hex")
  const result = Buffer.alloc(a.length)
  for (let index = 0; index < a.length; index += 1) result[index] = a[index] ^ b[index]
  return result
}

function upperCaseRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key.toUpperCase(), item == null ? "" : String(item),
    ])
  )
}

function safeEqualHex(actual: string, expected: string) {
  if (!/^[a-f\d]+$/i.test(actual) || actual.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"))
}

function stringValue(value: unknown) {
  return value == null ? "" : String(value).trim()
}

function utcTimestamp() {
  return new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14)
}

function ensureTrailingSlash(value: string) {
  return value.endsWith("/") ? value : `${value}/`
}
