import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import {
  notifyDeliveryStage,
  orderIdOfFulfillment,
} from "../modules/delivery-status/notify"

type Payload = {
  /** order.canceled / payment.captured carry the entity id … */
  id?: string
  /** … order.fulfillment_created names both sides. */
  order_id?: string
  fulfillment_id?: string
  no_notification?: boolean
}

/**
 * Every status change the manager makes in Admin — fulfillment created (which
 * is what sends the order to Yandex Delivery over the API), shipment, delivery,
 * cancellation, payment capture — ends in one letter to the buyer. Without this
 * the order went quiet after the receipt and the manager had to write by hand.
 */
export default async function deliveryStatusHandler({
  event,
  container,
}: SubscriberArgs<Payload>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const data = event.data ?? {}
  if (data.no_notification) return

  const orderId = await resolveOrderId(container, event.name, data)
  if (!orderId) {
    logger.warn(`${event.name}: could not resolve the order, nothing sent`)
    return
  }

  const result = await notifyDeliveryStage(container, orderId)
  if (!result.sent && result.reason && result.reason !== "already sent") {
    logger.info(`${event.name}: ${orderId} — ${result.reason}`)
  }
}

async function resolveOrderId(
  container: SubscriberArgs<Payload>["container"],
  eventName: string,
  data: Payload
): Promise<string | undefined> {
  if (data.order_id) return data.order_id
  if (eventName === "order.canceled") return data.id
  if (eventName === "payment.captured") return orderIdOfPayment(container, data.id)
  const fulfillmentId = data.fulfillment_id ?? data.id
  return fulfillmentId ? orderIdOfFulfillment(container, fulfillmentId) : undefined
}

async function orderIdOfPayment(
  container: SubscriberArgs<Payload>["container"],
  paymentId?: string
) {
  if (!paymentId) return undefined
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "payment",
    fields: ["id", "payment_collection.order.id"],
    filters: { id: paymentId },
  })
  return (data?.[0] as any)?.payment_collection?.order?.id
}

export const config: SubscriberConfig = {
  event: [
    "payment.captured",
    "order.fulfillment_created",
    "order.fulfillment_canceled",
    "shipment.created",
    "delivery.created",
    "order.canceled",
  ],
}
