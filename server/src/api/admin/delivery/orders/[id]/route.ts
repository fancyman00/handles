import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  markDelivered,
  markShipped,
  saveTracking,
  syncYandexState,
} from "../../../../../modules/delivery-status/actions"
import {
  describeDelivery,
  paymentStatusOf,
  STAGE_FLOW,
  STAGE_LABELS,
} from "../../../../../modules/delivery-status/lib"
import {
  loadOrderForDelivery,
  notifyDeliveryStage,
} from "../../../../../modules/delivery-status/notify"

type Body = {
  action?: "sync" | "tracking" | "ship" | "deliver" | "notify"
  tracking_number?: string
  tracking_url?: string
  notify?: boolean
}

/** What the Admin delivery panel renders: the stage, the carrier facts, the next step. */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const order = await loadOrderForDelivery(req.scope, req.params.id)
  if (!order) return res.status(404).json({ message: "Заказ не найден." })
  return res.json(panel(order))
}

export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id
  const body = (req.body ?? {}) as Body

  try {
    switch (body.action) {
      case "sync":
        await syncYandexState(req.scope, orderId)
        break
      case "tracking":
        await saveTracking(req.scope, orderId, {
          tracking_number: body.tracking_number,
          tracking_url: body.tracking_url,
          notify: body.notify,
        })
        break
      case "ship":
        await markShipped(req.scope, orderId, req.auth_context?.actor_id)
        break
      case "deliver":
        await markDelivered(req.scope, orderId)
        break
      case "notify":
        await notifyDeliveryStage(req.scope, orderId, { force: true })
        break
      default:
        return res.status(400).json({ message: `Неизвестное действие: ${body.action}` })
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Действие не выполнено."
    return res.status(400).json({ message })
  }

  const order = await loadOrderForDelivery(req.scope, orderId)
  return res.json(panel(order))
}

function panel(order: any) {
  const summary = describeDelivery(order)
  const reached = STAGE_FLOW.indexOf(summary.stage)

  return {
    order_id: order.id,
    display_id: order.display_id,
    email: order.email,
    payment_status: paymentStatusOf(order),
    fulfillment_status: order.fulfillment_status,
    summary,
    timeline: STAGE_FLOW.map((stage, index) => ({
      stage,
      label: STAGE_LABELS[stage],
      done: summary.stage === "canceled" ? false : index <= reached && reached >= 0,
      current: stage === summary.stage,
    })),
    next_step: nextStep(summary),
    // The order page lets the buyer pay a manager-payment Order by card or QR.
    pay_url: `${(process.env.STOREFRONT_URL || "http://localhost:3000").replace(/\/$/, "")}/order/${order.id}`,
    can: {
      sync: summary.carrier === "yandex" && Boolean(summary.requestId),
      tracking: Boolean(summary.fulfillmentId) && summary.carrier !== "yandex",
      ship: Boolean(summary.fulfillmentId) && !summary.shipped && !summary.canceled,
      deliver: Boolean(summary.fulfillmentId) && !summary.delivered && !summary.canceled,
      notify: true,
    },
  }
}

/** The one sentence a manager needs: what to do with this order right now. */
function nextStep(summary: ReturnType<typeof describeDelivery>): string {
  if (summary.canceled) return "Заказ отменён — действий не требуется."
  if (summary.delivered) return "Заказ доставлен — действий не требуется."
  if (!summary.paid) {
    return "Оплата не подтверждена. Получите оплату и отметьте платёж захваченным — покупателю уйдёт письмо «Собирается»."
  }
  if (!summary.fulfillmentId) {
    return summary.carrier === "yandex"
      ? "Соберите заказ и нажмите «Создать fulfillment» ниже — заявка в Яндекс Доставку уйдёт по API автоматически."
      : `Соберите заказ, оформите отправление в ЛК ${summary.carrierLabel} вручную и нажмите «Создать fulfillment» ниже.`
  }
  if (summary.carrier === "yandex") {
    return summary.stage === "ready_for_pickup"
      ? "Посылка в пункте выдачи. Статус обновляется автоматически — покупатель уже уведомлён."
      : "Заявка в Яндексе создана. Статус подтягивается по API, обновить вручную — кнопка «Обновить статус»."
  }
  if (!summary.trackingNumber) {
    return `Добавьте трек-номер ${summary.carrierLabel} — покупатель получит его письмом.`
  }
  if (!summary.shipped) return "Отметьте отправление — покупателю уйдёт письмо «В пути»."
  return "Отметьте доставку, когда заказ получен — покупателю уйдёт финальное письмо."
}
