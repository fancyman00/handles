import {
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/core-flows"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import {
  YandexDeliveryClient,
  yandexDeliveryEnabledFromEnv,
  yandexOptionsFromEnv,
} from "../yandex-fulfillment/client"
import { activeFulfillment, describeDelivery } from "./lib"
import { loadOrderForDelivery, notifyDeliveryStage } from "./notify"

/**
 * The operations behind the Admin delivery panel. Medusa's own workflows still
 * own the order's status — these only add the carrier round-trip (Yandex) and
 * the bookkeeping (tracking number) the manager would otherwise keep in a note.
 */

export async function syncYandexState(
  container: MedusaContainer,
  orderId: string
) {
  const order = await loadOrderForDelivery(container, orderId)
  if (!order) throw new Error("Заказ не найден.")
  const summary = describeDelivery(order)
  if (summary.carrier !== "yandex") {
    throw new Error("Статус по API есть только у Яндекс Доставки.")
  }
  if (!summary.requestId) {
    throw new Error(
      "Заявка в Яндекс Доставку ещё не создана — создайте fulfillment по заказу."
    )
  }
  if (!yandexDeliveryEnabledFromEnv()) {
    throw new Error("Яндекс Доставка выключена: не задан YANDEX_DELIVERY_TOKEN.")
  }

  const client = new YandexDeliveryClient(yandexOptionsFromEnv())
  const info = (await client.requestInfo(summary.requestId)) as Record<string, unknown>
  const state = text(info.state) || text(info.status)
  const sharingUrl = text(info.sharing_url)

  await patchFulfillmentData(container, summary.fulfillmentId, {
    yandex_state: state,
    yandex_state_at: new Date().toISOString(),
    ...(sharingUrl ? { tracking_url: sharingUrl } : {}),
  })

  const notified = await notifyDeliveryStage(container, orderId)
  return { state, sharingUrl, notified }
}

export async function saveTracking(
  container: MedusaContainer,
  orderId: string,
  input: { tracking_number?: string; tracking_url?: string; notify?: boolean }
) {
  const order = await loadOrderForDelivery(container, orderId)
  if (!order) throw new Error("Заказ не найден.")
  const summary = describeDelivery(order)
  if (!summary.fulfillmentId) {
    throw new Error("Сначала создайте fulfillment по заказу.")
  }

  await patchFulfillmentData(container, summary.fulfillmentId, {
    tracking_number: (input.tracking_number ?? "").trim(),
    tracking_url: (input.tracking_url ?? "").trim(),
  })

  if (input.notify) {
    await notifyDeliveryStage(container, orderId, { force: true })
  }
  return { ok: true }
}

export async function markShipped(
  container: MedusaContainer,
  orderId: string,
  createdBy?: string
) {
  const order = await loadOrderForDelivery(container, orderId)
  if (!order) throw new Error("Заказ не найден.")
  const fulfillment = activeFulfillment(order) as any
  if (!fulfillment?.id) throw new Error("Сначала создайте fulfillment по заказу.")
  if (fulfillment.shipped_at) throw new Error("Заказ уже отмечен отправленным.")

  await createOrderShipmentWorkflow(container).run({
    input: {
      order_id: orderId,
      fulfillment_id: fulfillment.id,
      created_by: createdBy,
      items: (fulfillment.items ?? []).map((item: any) => ({
        id: item.line_item_id,
        quantity: item.quantity,
      })),
    },
  })
  return { ok: true }
}

export async function markDelivered(container: MedusaContainer, orderId: string) {
  const order = await loadOrderForDelivery(container, orderId)
  if (!order) throw new Error("Заказ не найден.")
  const fulfillment = activeFulfillment(order) as any
  if (!fulfillment?.id) throw new Error("Сначала создайте fulfillment по заказу.")
  if (fulfillment.delivered_at) throw new Error("Заказ уже отмечен доставленным.")

  await markOrderFulfillmentAsDeliveredWorkflow(container).run({
    input: { orderId, fulfillmentId: fulfillment.id },
  })
  return { ok: true }
}

/** Merge into `fulfillment.data` — the carrier fields live there, not in metadata. */
async function patchFulfillmentData(
  container: MedusaContainer,
  fulfillmentId: string,
  patch: Record<string, unknown>
) {
  if (!fulfillmentId) return
  const fulfillmentModule = container.resolve(Modules.FULFILLMENT)
  const current = await fulfillmentModule.retrieveFulfillment(fulfillmentId)
  const data = { ...((current.data as Record<string, unknown>) ?? {}) }
  for (const [key, value] of Object.entries(patch)) {
    if (value === "" || value == null) delete data[key]
    else data[key] = value
  }
  await fulfillmentModule.updateFulfillment(fulfillmentId, { data })
}

/** Every order whose Yandex request is still moving — the polling job's input. */
export async function listOpenYandexOrders(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "status",
      "payment_status",
      "fulfillment_status",
      "shipping_methods.data",
      "fulfillments.id",
      "fulfillments.data",
      "fulfillments.provider_id",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
    ],
    filters: { status: "pending" },
  })

  return (data ?? []).filter((order: any) => {
    const summary = describeDelivery(order)
    return (
      summary.carrier === "yandex" &&
      Boolean(summary.requestId) &&
      !summary.delivered &&
      !summary.canceled
    )
  })
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}
