import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  MedusaError,
  Modules,
  PaymentCollectionStatus,
} from "@medusajs/framework/utils"
import {
  capturePaymentWorkflow,
  createOrUpdateOrderPaymentCollectionWorkflow,
  createPaymentSessionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { ROBOKASSA_PROVIDER_ID } from "./config"
import type { SaleLine } from "./receipt"
import type { RobokassaSessionData } from "./service"

/**
 * Paying an Order placed with "оплата через менеджера" later, by card or SBP
 * QR on Robokassa's page: the manual (unpaid) payment collection is replaced
 * by a fresh one with a Robokassa session, and the ResultURL callback captures
 * it like a checkout payment.
 */

const ORDER_FIELDS = [
  "id",
  "display_id",
  "email",
  "status",
  "currency_code",
  "total",
  "summary.*",
  // Medusa derives totals from the full item/method projection; picking only
  // `items.total` silently computes every total (and the summary) as 0.
  "items.*",
  "shipping_methods.*",
  "shipping_address.phone",
  "billing_address.phone",
  "payment_collections.id",
  "payment_collections.status",
]

export type OrderPaymentState = {
  id: string
  display_id: number | null
  total: number
  currency_code: string
  paid: boolean
  /** Can be paid online now: not canceled, nothing captured yet, RUB. */
  payable: boolean
}

async function loadOrder(container: MedusaContainer, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_FIELDS,
    filters: { id: orderId },
  })
  return (data?.[0] as any) ?? null
}

function describe(order: any): OrderPaymentState {
  // `payment_status` is not a queryable field; the summary carries the money.
  const total = Number(order.total)
  const paidTotal = Number(order.summary?.paid_total ?? 0)
  const paid = total > 0 && paidTotal >= total - 0.005
  const pending = Number(order.summary?.pending_difference ?? total)
  return {
    id: order.id,
    display_id: order.display_id ?? null,
    total: Number(order.total),
    currency_code: order.currency_code,
    paid,
    payable:
      !paid &&
      order.status !== "canceled" &&
      String(order.currency_code).toUpperCase() === "RUB" &&
      // A part already captured would make the receipt lines disagree with
      // the amount due — those Orders stay with the manager.
      Math.abs(pending - Number(order.total)) < 0.005 &&
      pending > 0,
  }
}

export async function orderPaymentState(container: MedusaContainer, orderId: string) {
  const order = await loadOrder(container, orderId)
  return order ? describe(order) : null
}

/** Start a Robokassa payment for the whole Order; returns the signed form. */
export async function startOrderPayment(container: MedusaContainer, orderId: string) {
  const order = await loadOrder(container, orderId)
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Заказ не найден.")
  const state = describe(order)
  if (state.paid) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Заказ уже оплачен.")
  if (!state.payable) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Этот заказ нельзя оплатить на сайте — свяжитесь с менеджером."
    )
  }
  const email = String(order.email ?? "").trim()
  if (!email) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "В заказе нет e-mail для чека — свяжитесь с менеджером.")
  }

  // Cancels the manual "authorized" collection and opens a new one for the
  // amount due (or reuses an unpaid one from an earlier attempt).
  await createOrUpdateOrderPaymentCollectionWorkflow(container).run({
    input: { order_id: order.id },
  })
  const fresh = await loadOrder(container, orderId)
  const collection = (fresh.payment_collections ?? []).find((c: any) =>
    [PaymentCollectionStatus.NOT_PAID, PaymentCollectionStatus.AWAITING].includes(c?.status)
  )
  if (!collection) throw new Error(`No open payment collection for order ${orderId}`)

  const items: SaleLine[] = (order.items ?? []).map((item: any) => ({
    title: [item.product_title ?? item.title, item.variant_title]
      .filter((part: string | null) => part && part.trim() && part !== "Default")
      .join(", "),
    quantity: Number(item.quantity),
    total: Number(item.total),
  }))
  for (const method of order.shipping_methods ?? []) {
    if (Number(method.total) > 0) {
      items.push({
        title: method.name || "Доставка",
        quantity: 1,
        total: Number(method.total),
        paymentObject: "service",
      })
    }
  }

  const data: RobokassaSessionData = {
    order_id: order.id,
    order_display_id: order.display_id ? String(order.display_id) : undefined,
    email,
    phone: order.shipping_address?.phone?.trim() || order.billing_address?.phone?.trim() || "",
    items,
  }
  await createPaymentSessionsWorkflow(container).run({
    input: {
      payment_collection_id: collection.id,
      provider_id: ROBOKASSA_PROVIDER_ID,
      data,
    },
  })

  const paymentModule = container.resolve(Modules.PAYMENT)
  const [session] = await paymentModule.listPaymentSessions(
    { payment_collection_id: collection.id, provider_id: ROBOKASSA_PROVIDER_ID },
    { take: 1, order: { created_at: "DESC" } }
  )
  const sessionData = (session?.data ?? {}) as RobokassaSessionData
  if (!sessionData.robokassa_payment_url || !sessionData.robokassa_form_fields) {
    throw new Error("Робокасса не вернула платёжную форму.")
  }
  return {
    payment_session_id: session.id,
    payment_url: sessionData.robokassa_payment_url,
    form_fields: sessionData.robokassa_form_fields,
  }
}

/**
 * ResultURL confirmed a session. A checkout session is finished by cart
 * completion; an Order's own session has no cart, so authorize and capture it
 * here so the paid e-mail and loyalty follow as for a card checkout.
 */
export async function settleOrderSession(container: MedusaContainer, sessionId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const paymentModule = container.resolve(Modules.PAYMENT)
  const session = await paymentModule.retrievePaymentSession(sessionId, {
    select: ["id", "payment_collection_id"],
  })
  const { data: links } = await query.graph({
    entity: "order_payment_collection",
    fields: ["order_id"],
    filters: { payment_collection_id: session.payment_collection_id },
  })
  const orderId = (links?.[0] as any)?.order_id
  if (!orderId) return null

  const existing = await paymentModule.retrievePaymentSession(sessionId, {
    relations: ["payment"],
  })
  if (existing.payment?.captured_at) return { orderId, paymentId: existing.payment.id, already: true }

  const payment = existing.payment ?? (await paymentModule.authorizePaymentSession(sessionId, {}))
  // Records the Order transaction (paid total) and emits payment.captured,
  // which sends the "оплачен" e-mail and moves the loyalty tier.
  await capturePaymentWorkflow(container).run({ input: { payment_id: payment.id } })
  return { orderId, paymentId: payment.id, already: false }
}
