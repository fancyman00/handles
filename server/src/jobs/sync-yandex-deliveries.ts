import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { listOpenYandexOrders, syncYandexState } from "../modules/delivery-status/actions"
import { yandexDeliveryEnabledFromEnv } from "../modules/yandex-fulfillment/client"

/**
 * Yandex Delivery is the one carrier that moves the parcel without telling us,
 * so its state is polled. Every other carrier is driven from the Admin panel by
 * the manager, and needs no job.
 */
export default async function syncYandexDeliveries(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (!yandexDeliveryEnabledFromEnv()) return

  const orders = await listOpenYandexOrders(container)
  if (!orders.length) return

  let changed = 0
  for (const order of orders) {
    try {
      const result = await syncYandexState(container, order.id)
      if (result.notified.sent) changed += 1
    } catch (error) {
      logger.warn(
        `Yandex sync: order ${order.id} — ${
          error instanceof Error ? error.message : error
        }`
      )
    }
  }
  logger.info(
    `Yandex sync: checked ${orders.length} order(s), notified ${changed} buyer(s).`
  )
}

export const config = {
  name: "sync-yandex-deliveries",
  schedule: process.env.YANDEX_DELIVERY_SYNC_CRON || "*/15 * * * *",
}
