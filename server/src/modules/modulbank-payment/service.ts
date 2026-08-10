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

export type ModulbankPaymentOptions = {
  paymentUrl: string
  merchant: string
  secretKey: string
  testMode: boolean
  storefrontUrl: string
  backendUrl: string
}

export default class ModulbankPaymentProviderService extends AbstractPaymentProvider<ModulbankPaymentOptions> {
  static identifier = "modulbank"

  constructor(container: Record<string, unknown>, options: ModulbankPaymentOptions) {
    super(container, options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const required = ["paymentUrl", "merchant", "secretKey", "storefrontUrl", "backendUrl"]
    const missing = required.filter((key) => !String(options[key] ?? "").trim())
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Modulbank payment options are missing: ${missing.join(", ")}`
      )
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    if (input.currency_code.toUpperCase() !== "RUB") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Modulbank acquiring is configured for RUB payments only."
      )
    }

    const sessionId = stringValue(input.data?.session_id)
    if (!sessionId) throw new Error("Medusa payment session ID is missing.")
    const cartId = stringValue(input.data?.cart_id)
    const email = stringValue(input.data?.email)
    const phone = stringValue(input.data?.phone)
    const returnUrl = new URL("checkout", ensureTrailingSlash(this.config.storefrontUrl))
    returnUrl.searchParams.set("modulbank_return", "1")
    if (cartId) returnUrl.searchParams.set("cart_id", cartId)

    const fields: Record<string, string> = {
      merchant: this.config.merchant,
      amount: new BigNumber(input.amount).numeric.toFixed(2),
      order_id: sessionId,
      description: `Оплата заказа ${cartId || sessionId}`.slice(0, 250),
      success_url: returnUrl.toString(),
      callback_url: `${this.config.backendUrl.replace(/\/$/, "")}/hooks/payment/pp_modulbank_modulbank`,
      callback_on_failure: "1",
      unix_timestamp: String(Math.floor(Date.now() / 1000)),
      salt: crypto.randomBytes(16).toString("hex"),
      testing: this.config.testMode ? "1" : "0",
    }
    if (email) fields.client_email = email
    if (phone) fields.client_phone = phone
    fields.signature = modulbankSignature(this.config.secretKey, fields)

    return {
      id: sessionId,
      status: PaymentSessionStatus.PENDING,
      data: {
        modulbank_payment_url: this.config.paymentUrl,
        modulbank_form_fields: fields,
        modulbank_order: sessionId,
        cart_id: cartId,
      },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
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
    // The payment form creates a one-stage payment, already captured by Modulbank.
    return { data: input.data }
  }

  async refundPayment(_input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Modulbank refunds require the transaction_id from the callback and are not enabled yet."
    )
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const values = stringRecord(payload.data)
    const sessionId = values.order_id
    const amount = Number(values.amount)
    if (!sessionId || !Number.isFinite(amount)) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }

    const expectedSignature = modulbankSignature(this.config.secretKey, values)
    if (
      values.merchant !== this.config.merchant ||
      !safeEqualHex(values.signature ?? "", expectedSignature)
    ) {
      return { action: PaymentActions.FAILED }
    }

    if (values.state === "COMPLETE" && values.currency === "RUB") {
      return {
        action: PaymentActions.AUTHORIZED,
        data: { session_id: sessionId, amount: new BigNumber(amount) },
      }
    }
    if (values.state === "FAILED") return { action: PaymentActions.FAILED }
    return { action: PaymentActions.NOT_SUPPORTED }
  }
}

export function modulbankSignature(secretKey: string, values: Record<string, unknown>) {
  const signedValues = Object.keys(values)
    .filter((key) => key !== "signature" && values[key] !== "" && values[key] != null)
    .sort()
    .map((key) => `${key}=${Buffer.from(stringValue(values[key]), "utf8").toString("base64")}`)
    .join("&")
  const inner = crypto.createHash("sha1").update(secretKey + signedValues, "utf8").digest("hex")
  return crypto.createHash("sha1").update(secretKey + inner, "utf8").digest("hex")
}

function stringRecord(value: unknown): Record<string, string> {
  if (!value || typeof value !== "object") return {}
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, item]) => [
      key,
      item != null && typeof item === "object" ? JSON.stringify(item) : stringValue(item),
    ])
  )
}

function safeEqualHex(actual: string, expected: string) {
  if (!/^[a-f\d]+$/i.test(actual) || actual.length !== expected.length) return false
  return crypto.timingSafeEqual(Buffer.from(actual, "hex"), Buffer.from(expected, "hex"))
}

function stringValue(value: unknown) {
  return value == null ? "" : String(value)
}

function ensureTrailingSlash(value: string) {
  return value.endsWith("/") ? value : `${value}/`
}
