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
import type { RobokassaPaymentOptions } from "./config"
import {
  buildReceiptItems,
  receiptTotal,
  refundInvoiceItems,
  type ReceiptItem,
  type SaleLine,
} from "./receipt"
import {
  createRefundToken,
  hasValidResultSignature,
  opStateSignature,
  paymentSignature,
  stringRecord,
  stringValue,
  valueOf,
} from "./signature"

export type RobokassaSessionData = {
  cart_id?: string
  /** Set when an already placed Order is paid later (order-payment.ts). */
  order_id?: string
  order_display_id?: string
  email?: string
  phone?: string
  items?: SaleLine[]
  robokassa_payment_url?: string
  robokassa_form_fields?: Record<string, string>
  robokassa_invoice_id?: string
  robokassa_amount?: string
  robokassa_state?: "PENDING" | "COMPLETE" | "FAILED"
  robokassa_op_key?: string
  robokassa_receipt_items?: ReceiptItem[]
  robokassa_callback?: Record<string, string>
  robokassa_refund?: Record<string, unknown>
}

/** Robokassa hosted payment-page provider with server-side receipt generation. */
export default class RobokassaPaymentProviderService extends AbstractPaymentProvider<RobokassaPaymentOptions> {
  static identifier = "robokassa"

  constructor(container: Record<string, unknown>, options: RobokassaPaymentOptions) {
    super(container, options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const required = [
      "paymentUrl",
      "opStateUrl",
      "refundUrl",
      "merchantLogin",
      "password1",
      "password2",
      "storefrontUrl",
    ]
    const missing = required.filter((key) => !String(options[key] ?? "").trim())
    if (missing.length) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        `Robokassa payment options are missing: ${missing.join(", ")}`
      )
    }
  }

  async initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
    if (input.currency_code.toUpperCase() !== "RUB") {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Robokassa is configured for RUB payments only."
      )
    }
    const data = (input.data ?? {}) as RobokassaSessionData & { session_id?: string }
    const sessionId = stringValue(data.session_id)
    if (!sessionId) throw new Error("Medusa payment session ID is missing.")

    const cartId = stringValue(data.cart_id)
    const orderId = stringValue(data.order_id)
    const email = stringValue(data.email).trim()
    const amount = new BigNumber(input.amount).numeric
    const outSum = amount.toFixed(2)
    const receiptItems = buildReceiptItems(data.items ?? [], amount, this.config.receipt)
    if (!email) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, "Robokassa: receipt e-mail is required.")
    }
    if (!receiptItems.length || receiptTotal(receiptItems) !== Number(outSum)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Robokassa: receipt lines do not add up to the payment amount."
      )
    }

    // Robokassa requires a positive signed 64-bit invoice number. A random
    // 48-bit value remains exactly representable in JavaScript and collision
    // probability is negligible; Shp_session carries Medusa's actual id.
    const invId = String(crypto.randomBytes(6).readUIntBE(0, 6) || 1)
    // An Order paid later returns to its own page; a checkout to the checkout.
    const returnUrl = orderId
      ? new URL(`order/${encodeURIComponent(orderId)}`, ensureTrailingSlash(this.config.storefrontUrl))
      : new URL("checkout", ensureTrailingSlash(this.config.storefrontUrl))
    if (cartId && !orderId) returnUrl.searchParams.set("cart_id", cartId)
    const successUrl = new URL(returnUrl)
    successUrl.searchParams.set("robokassa_return", "success")
    const failUrl = new URL(returnUrl)
    failUrl.searchParams.set("robokassa_return", "fail")

    const receipt = encodeURIComponent(
      JSON.stringify({ sno: this.config.receipt.sno, items: receiptItems })
    )
    const fields: Record<string, string> = {
      MerchantLogin: this.config.merchantLogin,
      OutSum: outSum,
      InvId: invId,
      Description: (data.order_display_id
        ? `Оплата заказа №${data.order_display_id}`
        : `Оплата заказа ${cartId || invId}`
      ).slice(0, 100),
      Email: email,
      Culture: "ru",
      Encoding: "utf-8",
      IsTest: this.config.testMode ? "1" : "0",
      Receipt: receipt,
      SuccessUrl2: encodeURIComponent(successUrl.toString()),
      SuccessUrl2Method: "GET",
      FailUrl2: encodeURIComponent(failUrl.toString()),
      FailUrl2Method: "GET",
      Shp_session: sessionId,
    }
    fields.SignatureValue = paymentSignature(
      this.config.hashAlgorithm,
      this.config.merchantLogin,
      outSum,
      invId,
      [receipt, fields.SuccessUrl2, fields.SuccessUrl2Method, fields.FailUrl2, fields.FailUrl2Method],
      this.config.password1,
      fields
    )

    return {
      id: sessionId,
      status: PaymentSessionStatus.PENDING,
      data: {
        ...data,
        robokassa_invoice_id: invId,
        robokassa_amount: outSum,
        robokassa_payment_url: this.config.paymentUrl,
        robokassa_form_fields: fields,
        robokassa_receipt_items: receiptItems,
        robokassa_state: "PENDING",
      },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    const data = (input.data ?? {}) as RobokassaSessionData
    // An Order paid later is captured by capturePaymentWorkflow (order-payment.ts),
    // which also records the Order transaction; report it authorized here.
    if (data.order_id) {
      const status = statusFromData(input.data)
      return {
        data: input.data,
        status: status === PaymentSessionStatus.CAPTURED ? PaymentSessionStatus.AUTHORIZED : status,
      }
    }
    const currentStatus = statusFromData(input.data)
    if (
      currentStatus !== PaymentSessionStatus.PENDING ||
      this.config.testMode ||
      !data.robokassa_invoice_id
    ) {
      return { data: input.data, status: currentStatus }
    }

    // ResultURL is a server-to-server notification, but delivery can fail because
    // of a stale cabinet URL or a transient network error. Reconcile with
    // Robokassa before refusing an otherwise completed checkout.
    try {
      const operation = await this.retrieveOperation(data.robokassa_invoice_id)
      const expectedAmount =
        data.robokassa_amount ?? data.robokassa_form_fields?.OutSum
      const expected = Number(expectedAmount)
      const received = Number(operation.outSum)
      if (
        operation.resultCode === "0" &&
        operation.stateCode === "100" &&
        Number.isFinite(expected) &&
        Number.isFinite(received) &&
        received.toFixed(2) === expected.toFixed(2)
      ) {
        return {
          status: PaymentSessionStatus.CAPTURED,
          data: {
            ...input.data,
            robokassa_state: "COMPLETE",
            robokassa_op_key: operation.opKey,
          },
        }
      }
    } catch {
      // Keep the payment pending so a later ResultURL delivery or checkout
      // retry can reconcile it without treating a network error as a decline.
    }

    return { data: input.data, status: currentStatus }
  }

  async getPaymentStatus(input: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
    return { data: input.data, status: statusFromData(input.data) }
  }

  async updatePayment(input: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
    return { data: input.data, status: statusFromData(input.data) }
  }

  async deletePayment(input: DeletePaymentInput): Promise<DeletePaymentOutput> {
    return { data: input.data }
  }

  async retrievePayment(input: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
    const data = (input.data ?? {}) as RobokassaSessionData
    if (!data.robokassa_invoice_id || this.config.testMode) return { data: input.data }
    const operation = await this.retrieveOperation(data.robokassa_invoice_id)
    return { data: { ...input.data, robokassa_operation: operation } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    return { data: input.data }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    if (!this.config.password3) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Robokassa: ROBOKASSA_PASSWORD_3 is required for refunds."
      )
    }
    const data = (input.data ?? {}) as RobokassaSessionData
    if (!data.robokassa_invoice_id) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Robokassa invoice id is missing.")
    }
    const operation = data.robokassa_op_key
      ? { opKey: data.robokassa_op_key }
      : await this.retrieveOperation(data.robokassa_invoice_id)
    if (!operation.opKey) {
      throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Robokassa operation key was not found.")
    }

    const refundAmount = new BigNumber(input.amount).numeric
    const receiptItems = buildReceiptItems(data.items ?? [], refundAmount, this.config.receipt)
    const payload: Record<string, unknown> = {
      OpKey: operation.opKey,
      RefundSum: Number(refundAmount.toFixed(2)),
    }
    if (receiptItems.length) payload.InvoiceItems = refundInvoiceItems(receiptItems)
    const response = await this.fetchJson(this.config.refundUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(createRefundToken(this.config.password3, payload)),
    })
    if (response.success !== true) {
      throw new Error(`Robokassa refund failed: ${stringValue(response.message) || "unknown error"}`)
    }
    return { data: { ...input.data, robokassa_op_key: operation.opKey, robokassa_refund: response } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    return { data: input.data }
  }

  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const values = stringRecord(payload.data)
    const sessionId = stringValue(valueOf(values, "Shp_session"))
    const amount = Number(valueOf(values, "OutSum"))
    if (!sessionId || !Number.isFinite(amount) || !this.isGenuineCallback(values)) {
      return { action: PaymentActions.NOT_SUPPORTED }
    }
    return {
      action: PaymentActions.AUTHORIZED,
      data: { session_id: sessionId, amount: new BigNumber(amount) },
    }
  }

  isGenuineCallback(values: Record<string, string>) {
    return isGenuineCallback(this.config, values)
  }

  private async retrieveOperation(invId: string) {
    const url = new URL(this.config.opStateUrl)
    url.searchParams.set("MerchantLogin", this.config.merchantLogin)
    url.searchParams.set("InvoiceID", invId)
    url.searchParams.set(
      "Signature",
      opStateSignature(this.config.hashAlgorithm, this.config.merchantLogin, invId, this.config.password2)
    )
    const xml = await this.fetchText(url.toString(), { method: "GET" })
    return {
      resultCode: xmlSectionElement(xml, "Result", "Code"),
      stateCode: xmlSectionElement(xml, "State", "Code"),
      outSum: xmlSectionElement(xml, "Info", "OutSum"),
      opKey: xmlSectionElement(xml, "Info", "OpKey"),
      raw: xml,
    }
  }

  private async fetchJson(url: string, init: RequestInit) {
    const text = await this.fetchText(url, init)
    try {
      return (text ? JSON.parse(text) : {}) as Record<string, unknown>
    } catch {
      throw new Error("Robokassa returned a non-JSON response.")
    }
  }

  private async fetchText(url: string, init: RequestInit) {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs)
    try {
      const response = await fetch(url, { ...init, signal: controller.signal })
      const text = await response.text()
      if (!response.ok) throw new Error(`Robokassa API error (${response.status}): ${text}`)
      return text
    } finally {
      clearTimeout(timeout)
    }
  }
}

export function isGenuineCallback(
  options: Pick<RobokassaPaymentOptions, "password2" | "hashAlgorithm">,
  values: Record<string, string>
) {
  return hasValidResultSignature(options.hashAlgorithm, options.password2, values)
}

function statusFromData(data: Record<string, unknown> | undefined): PaymentSessionStatus {
  const state = stringValue(data?.robokassa_state)
  if (state === "COMPLETE") return PaymentSessionStatus.CAPTURED
  if (state === "FAILED") return PaymentSessionStatus.ERROR
  return PaymentSessionStatus.PENDING
}

function xmlElement(xml: string, name: string) {
  const match = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([^<]*)</${name}>`, "i"))
  return match?.[1]?.trim() ?? ""
}

function xmlSectionElement(xml: string, section: string, name: string) {
  const match = xml.match(
    new RegExp(`<${section}(?:\\s[^>]*)?>([\\s\\S]*?)</${section}>`, "i")
  )
  return match ? xmlElement(match[1], name) : ""
}

function ensureTrailingSlash(value: string) {
  return value.endsWith("/") ? value : `${value}/`
}
