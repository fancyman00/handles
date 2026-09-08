import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { sendEmail } from "../customer-verification/lib"
import {
  describeDelivery,
  NOTIFIED_STAGES,
  STAGE_CUSTOMER_TEXT,
  STAGE_LABELS,
  type DeliverySummary,
} from "./lib"

export const ORDER_DELIVERY_FIELDS = [
  "id",
  "display_id",
  "email",
  "status",
  "payment_status",
  "fulfillment_status",
  "currency_code",
  "total",
  "metadata",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.city",
  "shipping_address.address_1",
  "shipping_address.postal_code",
  "shipping_methods.name",
  "shipping_methods.data",
  "fulfillments.id",
  "fulfillments.data",
  "fulfillments.provider_id",
  "fulfillments.packed_at",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
  "fulfillments.items.line_item_id",
  "fulfillments.items.quantity",
]

/** Metadata key that remembers what the buyer was last told. */
const NOTIFIED_KEY = "delivery_stage_notified"

export async function loadOrderForDelivery(
  container: MedusaContainer,
  orderId: string
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_DELIVERY_FIELDS,
    filters: { id: orderId },
  })
  return data?.[0] as any
}

/** Resolve the order behind a fulfillment — shipment/delivery events only carry the fulfillment id. */
export async function orderIdOfFulfillment(
  container: MedusaContainer,
  fulfillmentId: string
): Promise<string | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "fulfillment",
    fields: ["id", "order.id"],
    filters: { id: fulfillmentId },
  })
  return (data?.[0] as any)?.order?.id
}

/**
 * Tell the buyer where their order is, once per stage. Every status change in
 * the Admin ends here, so a manager never has to write the e-mail by hand.
 */
export async function notifyDeliveryStage(
  container: MedusaContainer,
  orderId: string,
  options: { force?: boolean } = {}
): Promise<{ sent: boolean; stage: string; reason?: string }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const order = await loadOrderForDelivery(container, orderId)
  if (!order) return { sent: false, stage: "", reason: "order not found" }

  const summary = describeDelivery(order)
  if (!NOTIFIED_STAGES.includes(summary.stage)) {
    return { sent: false, stage: summary.stage, reason: "stage is not announced" }
  }
  if (!options.force && order.metadata?.[NOTIFIED_KEY] === summary.stage) {
    return { sent: false, stage: summary.stage, reason: "already sent" }
  }
  if (!order.email) {
    logger.warn(`delivery status: order ${order.id} has no e-mail`)
    return { sent: false, stage: summary.stage, reason: "order has no e-mail" }
  }

  const sent = await sendEmail(container, {
    to: order.email,
    template: "order-status",
    data: statusEmailData(order, summary),
  })

  await rememberStage(container, order, summary.stage)
  if (!sent) {
    logger.warn(`delivery status: ${summary.stage} for ${order.id} was not sent`)
  }
  return { sent, stage: summary.stage }
}

export function statusEmailData(order: any, summary: DeliverySummary) {
  const base =
    process.env.STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3000"
  return {
    displayId: String(order.display_id ?? order.id.slice(-8)),
    stage: summary.stage,
    stageLabel: STAGE_LABELS[summary.stage],
    intro: STAGE_CUSTOMER_TEXT[summary.stage],
    carrier: summary.carrierLabel,
    pickupPoint: summary.pickupPoint
      ? [summary.pickupPoint.name, summary.pickupPoint.address]
          .filter((part, index, all) => part && all.indexOf(part) === index)
          .join(", ")
      : "",
    trackingNumber: summary.trackingNumber,
    trackingUrl: summary.trackingUrl,
    link: `${base}/order/${order.id}`,
  }
}

async function rememberStage(
  container: MedusaContainer,
  order: any,
  stage: string
) {
  const orderModule = container.resolve(Modules.ORDER)
  try {
    await orderModule.updateOrders([
      {
        id: order.id,
        metadata: { ...(order.metadata ?? {}), [NOTIFIED_KEY]: stage },
      },
    ])
  } catch (error) {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    logger.warn(
      `delivery status: could not stamp ${stage} on ${order.id}: ${
        error instanceof Error ? error.message : error
      }`
    )
  }
}
