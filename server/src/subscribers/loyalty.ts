import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { syncCustomerLoyalty } from "../modules/loyalty/lib"

/**
 * Money in, money back, order canceled — each one moves the Customer's paid
 * total, so their loyalty tier is recomputed right away. The hourly job
 * catches anything that slips past (a lost event, a manual DB fix).
 */
export default async function loyaltyHandler({
  event,
  container,
}: SubscriberArgs<{ id?: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const id = event.data?.id
  if (!id) return

  let customerId: string | undefined
  if (event.name === "order.canceled") {
    const { data } = await query.graph({
      entity: "order",
      fields: ["customer_id"],
      filters: { id },
    })
    customerId = (data?.[0] as any)?.customer_id
  } else {
    const { data } = await query.graph({
      entity: "payment",
      fields: ["payment_collection.order.customer_id"],
      filters: { id },
    })
    customerId = (data?.[0] as any)?.payment_collection?.order?.customer_id
  }
  if (!customerId) return

  try {
    const status = await syncCustomerLoyalty(container, customerId)
    logger.info(
      `Loyalty: ${customerId} paid ${status.spent} ₽ → ${status.percent}% (${event.name})`
    )
  } catch (error) {
    logger.warn(
      `Loyalty: sync for ${customerId} failed — ${
        error instanceof Error ? error.message : error
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: ["payment.captured", "payment.refunded", "order.canceled"],
}
