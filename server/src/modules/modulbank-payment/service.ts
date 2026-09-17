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
import { MODULBANK_CALLBACK_PATH, type ModulbankPaymentOptions } from "./config"
import { buildReceiptItems, receiptTotal, type SaleLine } from "./receipt"
import { hasValidSignature, modulbankSignature, stringRecord, stringValue } from "./signature"

/** What the bank reports in its callback / transaction API. */
type ModulbankState = "PROCESSING" | "WAITING_FOR_3DS" | "AUTHORIZED" | "COMPLETE" | "FAILED" | "CANCELED"

/**
 * Session data the callback route persists before Medusa authorizes the
 * session, so authorize/refund can work from the stored transaction.
 */
export type ModulbankSessionData = {
  cart_id?: string
  email?: string
  phone?: string
  items?: SaleLine[]
  modulbank_payment_url?: string
  modulbank_form_fields?: Record<string, string>
  modulbank_state?: ModulbankState
  modulbank_transaction_id?: string
  modulbank_callback?: Record<string, string>
}

/**
 * Modulbank internet acquiring: the browser posts a signed form to the bank's
 * hosted page, the bank charges the card in one stage and posts the result to
 * our callback. Receipt lines ride along in the form; the bank fiscalizes them
 * through the cloud cash register ("Облачные чеки") attached in its cabinet.
 */
export default class ModulbankPaymentProviderService extends AbstractPaymentProvider<ModulbankPaymentOptions> {
  static identifier = "modulbank"

  constructor(container: Record<string, unknown>, options: ModulbankPaymentOptions) {
    super(container, options)
  }

  static validateOptions(options: Record<string, unknown>) {
    const required = ["paymentUrl", "apiUrl", "merchant", "secretKey", "storefrontUrl", "backendUrl"]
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
    const data = (input.data ?? {}) as ModulbankSessionData & { session_id?: string }
    const sessionId = stringValue(data.session_id)
    if (!sessionId) throw new Error("Medusa payment session ID is missing.")

    const cartId = stringValue(data.cart_id)
    const email = stringValue(data.email).trim()
    const phone = stringValue(data.phone).trim()
    const amount = new BigNumber(input.amount).numeric
    const amountText = amount.toFixed(2)

    // The receipt needs a contact to deliver the electronic cheque to (54-ФЗ).
    const receiptContact = email || phone
    if (!receiptContact) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Modulbank: an e-mail or phone is required to send the receipt."
      )
    }
    const receiptItems = buildReceiptItems(data.items ?? [], amount, this.config.receipt)
    if (!receiptItems.length || receiptTotal(receiptItems) !== Number(amountText)) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "Modulbank: receipt lines do not add up to the payment amount."
      )
    }

    const returnUrl = new URL("checkout", ensureTrailingSlash(this.config.storefrontUrl))
    if (cartId) returnUrl.searchParams.set("cart_id", cartId)
    const successUrl = new URL(returnUrl)
    successUrl.searchParams.set("modulbank_return", "success")
    const failUrl = new URL(returnUrl)
    failUrl.searchParams.set("modulbank_return", "fail")
    const cancelUrl = new URL(returnUrl)
    cancelUrl.searchParams.set("modulbank_return", "cancel")

    const fields: Record<string, string> = {
      merchant: this.config.merchant,
      amount: amountText,
      currency: "RUB",
      order_id: sessionId,
      description: `Оплата заказа ${cartId || sessionId}`.slice(0, 250),
      success_url: successUrl.toString(),
      fail_url: failUrl.toString(),
      cancel_url: cancelUrl.toString(),
      callback_url: `${this.config.backendUrl.replace(/\/$/, "")}${MODULBANK_CALLBACK_PATH}`,
      callback_on_failure: "1",
      unix_timestamp: String(Math.floor(Date.now() / 1000)),
      salt: crypto.randomBytes(16).toString("hex"),
      testing: this.config.testMode ? "1" : "0",
      receipt_contact: receiptContact,
      receipt_items: JSON.stringify(receiptItems),
      meta: JSON.stringify({ cart_id: cartId }).slice(0, 1000),
    }
    if (email) fields.client_email = email
    if (phone) fields.client_phone = phone
    fields.signature = modulbankSignature(this.config.secretKey, fields)

    return {
      id: sessionId,
      status: PaymentSessionStatus.PENDING,
      data: {
        ...data,
        modulbank_payment_url: this.config.paymentUrl,
        modulbank_form_fields: fields,
      },
    }
  }

  async authorizePayment(input: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
    return { data: input.data, status: statusFromData(input.data) }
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
    const data = (input.data ?? {}) as ModulbankSessionData
    if (!data.modulbank_transaction_id) return { data: input.data }
    const transaction = await this.api("transaction", { transaction: data.modulbank_transaction_id })
    return { data: { ...input.data, modulbank_transaction: transaction } }
  }

  async capturePayment(input: CapturePaymentInput): Promise<CapturePaymentOutput> {
    // One-stage payment: COMPLETE means the money is already taken.
    return { data: input.data }
  }

  async refundPayment(input: RefundPaymentInput): Promise<RefundPaymentOutput> {
    const data = (input.data ?? {}) as ModulbankSessionData
    if (!data.modulbank_transaction_id) {
      throw new MedusaError(
        MedusaError.Types.NOT_ALLOWED,
        "Modulbank: the bank has not reported a transaction for this payment yet."
      )
    }
    const response = await this.api("refund", {
      transaction: data.modulbank_transaction_id,
      amount: new BigNumber(input.amount).numeric.toFixed(2),
    })
    return { data: { ...input.data, modulbank_refund: response } }
  }

  async cancelPayment(input: CancelPaymentInput): Promise<CancelPaymentOutput> {
    // Nothing to void: an unpaid form simply expires at the bank.
    return { data: input.data }
  }

  /**
   * Medusa's generic `/hooks/payment/pp_modulbank_modulbank` would land here
   * too, but the bank is pointed at our own callback route, which first saves
   * the transaction into the session and then emits this same event.
   */
  async getWebhookActionAndData(
    payload: ProviderWebhookPayload["payload"]
  ): Promise<WebhookActionResult> {
    const values = stringRecord(payload.data)
    const sessionId = values.order_id
    const amount = Number(values.amount)
    if (!sessionId || !Number.isFinite(amount)) return { action: PaymentActions.NOT_SUPPORTED }
    if (!this.isGenuineCallback(values)) return { action: PaymentActions.NOT_SUPPORTED }

    if (values.state === "COMPLETE" && values.currency === "RUB") {
      return {
        action: PaymentActions.AUTHORIZED,
        data: { session_id: sessionId, amount: new BigNumber(amount) },
      }
    }
    if (values.state === "FAILED" || values.state === "CANCELED") {
      return { action: PaymentActions.FAILED, data: { session_id: sessionId, amount: new BigNumber(amount) } }
    }
    return { action: PaymentActions.NOT_SUPPORTED }
  }

  isGenuineCallback(values: Record<string, string>) {
    return isGenuineCallback(this.config, values)
  }

  private async api(endpoint: "refund" | "transaction", params: Record<string, string>) {
    const fields: Record<string, string> = {
      ...params,
      merchant: this.config.merchant,
      unix_timestamp: String(Math.floor(Date.now() / 1000)),
      salt: crypto.randomBytes(16).toString("hex"),
    }
    fields.signature = modulbankSignature(this.config.secretKey, fields)

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs)
    try {
      const response = await fetch(`${this.config.apiUrl.replace(/\/$/, "")}/${endpoint}/`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams(fields).toString(),
        signal: controller.signal,
      })
      const text = await response.text()
      let result: Record<string, unknown> = {}
      try {
        result = text ? JSON.parse(text) : {}
      } catch {
        throw new Error(`Modulbank API returned a non-JSON response (${response.status}).`)
      }
      if (!response.ok || result.status !== "ok") {
        throw new Error(
          `Modulbank API error (${response.status}): ${stringValue(result.message) || response.statusText}`
        )
      }
      return result
    } finally {
      clearTimeout(timeout)
    }
  }
}

/** Signature, merchant and test flag must all match this shop. */
export function isGenuineCallback(
  options: Pick<ModulbankPaymentOptions, "merchant" | "secretKey" | "testMode">,
  values: Record<string, string>
) {
  return (
    values.merchant === options.merchant &&
    (values.testing === "1") === options.testMode &&
    hasValidSignature(options.secretKey, values)
  )
}

/** The callback route writes the bank's verdict into the session; that is the only truth we have. */
function statusFromData(data: Record<string, unknown> | undefined): PaymentSessionStatus {
  const state = stringValue(data?.modulbank_state) as ModulbankState | ""
  if (state === "COMPLETE") return PaymentSessionStatus.CAPTURED
  if (state === "AUTHORIZED") return PaymentSessionStatus.AUTHORIZED
  if (state === "FAILED" || state === "CANCELED") return PaymentSessionStatus.ERROR
  return PaymentSessionStatus.PENDING
}

function ensureTrailingSlash(value: string) {
  return value.endsWith("/") ? value : `${value}/`
}
