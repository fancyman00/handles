import { getLastPaymentStatus } from "@medusajs/core-flows"
/**
 * One vocabulary for "where is this order now", shared by the Admin widget, the
 * customer e-mails and the Cabinet.
 *
 * Yandex Delivery is the only carrier that reports back over the API — its
 * request is created the moment the manager creates the fulfillment, and its
 * state is polled from `request/info`. Ozon, Wildberries and the negotiated
 * option are moved by the manager by hand, so their stage is derived from
 * Medusa's own fulfillment timestamps.
 */

export type DeliveryStage =
  | "awaiting_payment"
  | "packing"
  | "handed_to_carrier"
  | "in_transit"
  | "ready_for_pickup"
  | "delivered"
  | "canceled"

/** The happy path, in order. `canceled` is off to the side. */
export const STAGE_FLOW: DeliveryStage[] = [
  "awaiting_payment",
  "packing",
  "handed_to_carrier",
  "in_transit",
  "ready_for_pickup",
  "delivered",
]

export const STAGE_LABELS: Record<DeliveryStage, string> = {
  awaiting_payment: "Ожидает оплаты",
  packing: "Собирается",
  handed_to_carrier: "Передан в доставку",
  in_transit: "В пути",
  ready_for_pickup: "Готов к выдаче",
  delivered: "Доставлен",
  canceled: "Отменён",
}

/** What the buyer is told when the order reaches the stage. */
export const STAGE_CUSTOMER_TEXT: Record<DeliveryStage, string> = {
  awaiting_payment:
    "Заказ принят. Менеджер свяжется с вами, чтобы подтвердить доставку и прислать реквизиты для оплаты.",
  packing: "Оплата получена, собираем заказ.",
  handed_to_carrier:
    "Заказ передан в службу доставки — мы сообщим, когда он отправится.",
  in_transit: "Заказ едет к вам.",
  ready_for_pickup: "Заказ прибыл в пункт выдачи и ждёт вас.",
  delivered: "Заказ доставлен. Спасибо за покупку!",
  canceled: "Заказ отменён. Если это ошибка — ответьте на это письмо.",
}

/** Stages worth an e-mail. `awaiting_payment` is covered by the receipt. */
export const NOTIFIED_STAGES: DeliveryStage[] = [
  "packing",
  "handed_to_carrier",
  "in_transit",
  "ready_for_pickup",
  "delivered",
  "canceled",
]

export type Carrier = "yandex" | "ozon" | "wb" | "manual"

export const CARRIER_LABELS: Record<Carrier, string> = {
  yandex: "Яндекс Доставка",
  ozon: "Ozon",
  wb: "Wildberries",
  manual: "Самовывоз / по договорённости",
}

/** Only Yandex creates the carrier order over the API. */
export const API_CARRIERS: Carrier[] = ["yandex"]

/**
 * Yandex `request/info` states → our stage. Matched by prefix so the states
 * Yandex adds later still land somewhere sensible instead of nowhere.
 */
const YANDEX_STATE_STAGES: [string, DeliveryStage][] = [
  ["DRAFT", "handed_to_carrier"],
  ["VALIDATING", "handed_to_carrier"],
  ["VALIDATION_ERROR", "handed_to_carrier"],
  ["READY_FOR_APPROVAL", "handed_to_carrier"],
  ["CREATED", "handed_to_carrier"],
  ["PROCESSING", "in_transit"],
  ["DELIVERY_ARRIVED", "ready_for_pickup"],
  ["ARRIVED_TO_PICKUP", "ready_for_pickup"],
  ["READY_FOR_PICKUP", "ready_for_pickup"],
  ["DELIVERED_FINISH", "delivered"],
  ["DELIVERED", "delivered"],
  ["RETURNING", "canceled"],
  ["RETURNED", "canceled"],
  ["CANCELLED", "canceled"],
  ["CANCELED", "canceled"],
]

/** Russian gloss for the raw Yandex state, for the manager's eyes only. */
export const YANDEX_STATE_LABELS: Record<string, string> = {
  DRAFT: "Черновик заявки",
  VALIDATING: "Проверяется Яндексом",
  VALIDATION_ERROR: "Ошибка проверки заявки",
  READY_FOR_APPROVAL: "Ждёт подтверждения",
  CREATED: "Заявка создана",
  PROCESSING: "В работе у Яндекса",
  DELIVERY_ARRIVED: "Прибыл в пункт выдачи",
  READY_FOR_PICKUP: "Готов к выдаче",
  DELIVERED: "Доставлен",
  DELIVERED_FINISH: "Доставлен и закрыт",
  RETURNING: "Возвращается",
  RETURNED: "Возвращён",
  CANCELLED: "Отменён",
  CANCELLED_BY_TAXI: "Отменён Яндексом",
}

export function yandexStageFromState(state: string): DeliveryStage | undefined {
  const upper = state.trim().toUpperCase()
  if (!upper) return undefined
  const hit = YANDEX_STATE_STAGES.find(([prefix]) => upper.startsWith(prefix))
  return hit?.[1]
}

export function isStageAfter(next: DeliveryStage, current: DeliveryStage) {
  if (next === current) return false
  if (next === "canceled") return current !== "canceled"
  if (current === "canceled") return false
  return STAGE_FLOW.indexOf(next) > STAGE_FLOW.indexOf(current)
}

type FulfillmentRow = {
  id?: string
  data?: Record<string, unknown> | null
  provider_id?: string | null
  shipped_at?: string | Date | null
  delivered_at?: string | Date | null
  canceled_at?: string | Date | null
  packed_at?: string | Date | null
}

type OrderRow = {
  id?: string
  status?: string | null
  currency_code?: string | null
  payment_status?: string | null
  payment_collections?: Record<string, unknown>[] | null
  fulfillment_status?: string | null
  shipping_methods?: { name?: string; data?: Record<string, unknown> | null }[] | null
  fulfillments?: FulfillmentRow[] | null
}

export type DeliverySummary = {
  stage: DeliveryStage
  stageLabel: string
  carrier: Carrier
  carrierLabel: string
  /** Yandex creates the order over the API; the rest the manager drives. */
  apiCarrier: boolean
  deliveryType: "pickup" | "courier" | null
  pickupPoint: { name: string; address: string } | null
  requestId: string
  yandexState: string
  yandexStateLabel: string
  trackingNumber: string
  trackingUrl: string
  fulfillmentId: string
  shipped: boolean
  delivered: boolean
  canceled: boolean
  paid: boolean
}

export function carrierOf(order: OrderRow): Carrier {
  const fulfillment = activeFulfillment(order)
  const fromFulfillment = text(record(fulfillment?.data)?.carrier)
  const method = order.shipping_methods?.[0]
  const fromMethod = text(record(method?.data)?.carrier)
  const provider = text(fulfillment?.provider_id)
  const service = text(record(method?.data)?.service) || text(record(method?.data)?.id)
  const haystack = `${fromFulfillment} ${fromMethod} ${provider} ${service}`.toLowerCase()

  if (haystack.includes("yandex")) return "yandex"
  if (haystack.includes("ozon")) return "ozon"
  if (haystack.includes("wb") || haystack.includes("wildberries")) return "wb"
  return "manual"
}

/** The fulfillment the order currently hangs on — the last one not canceled. */
export function activeFulfillment(order: OrderRow): FulfillmentRow | undefined {
  const rows = order.fulfillments ?? []
  return [...rows].reverse().find((row) => !row.canceled_at) ?? rows[rows.length - 1]
}

/**
 * `payment_status` is not a column — Medusa's own order routes derive it from
 * `payment_collections.*`, and `query.graph` silently leaves it undefined. So
 * every caller loads the collections and the status is computed here; without
 * this an order never reached `packing`.
 */
export function paymentStatusOf(order: OrderRow): string | undefined {
  if (order.payment_status) return order.payment_status
  if (!order.payment_collections?.length) return undefined
  return getLastPaymentStatus(order as any)
}

export function describeDelivery(order: OrderRow): DeliverySummary {
  const fulfillment = activeFulfillment(order)
  const data = record(fulfillment?.data) ?? {}
  const methodData = record(order.shipping_methods?.[0]?.data) ?? {}
  const carrier = carrierOf(order)

  const paid = paymentStatusOf(order) === "captured"
  const canceled =
    order.status === "canceled" ||
    (Boolean(fulfillment?.canceled_at) && (order.fulfillments ?? []).every((row) => row.canceled_at))
  const delivered = Boolean(fulfillment?.delivered_at)
  const shipped = Boolean(fulfillment?.shipped_at)

  const yandexState = text(data.yandex_state)
  let stage: DeliveryStage = paid ? "packing" : "awaiting_payment"
  if (fulfillment && !fulfillment.canceled_at) stage = "handed_to_carrier"
  if (carrier === "yandex" && yandexState) {
    stage = yandexStageFromState(yandexState) ?? stage
  }
  if (shipped && isStageAfter("in_transit", stage)) stage = "in_transit"
  if (delivered) stage = "delivered"
  if (canceled) stage = "canceled"

  const pickupName = text(data.pickup_point_name) || text(methodData.pickup_point_name)
  const pickupAddress = text(data.pickup_point_address) || text(methodData.pickup_point_address)

  return {
    stage,
    stageLabel: STAGE_LABELS[stage],
    carrier,
    carrierLabel: CARRIER_LABELS[carrier],
    apiCarrier: API_CARRIERS.includes(carrier),
    deliveryType:
      (text(data.delivery_type) || text(methodData.delivery_type)) === "pickup"
        ? "pickup"
        : (text(data.delivery_type) || text(methodData.delivery_type)) === "courier"
          ? "courier"
          : null,
    pickupPoint:
      pickupName || pickupAddress
        ? { name: pickupName || pickupAddress, address: pickupAddress }
        : null,
    requestId: text(data.request_id),
    yandexState,
    yandexStateLabel: yandexState
      ? YANDEX_STATE_LABELS[yandexState.toUpperCase()] ?? yandexState
      : "",
    trackingNumber: text(data.tracking_number),
    trackingUrl: text(data.tracking_url) || text(data.sharing_url),
    fulfillmentId: text(fulfillment?.id),
    shipped,
    delivered,
    canceled,
    paid,
  }
}

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value)
}

/** The slice of the delivery the buyer may see — no provider ids, no raw states. */
export function customerFacingDelivery(order: OrderRow) {
  const summary = describeDelivery(order)
  return {
    stage: summary.stage,
    stage_label: summary.stageLabel,
    note: STAGE_CUSTOMER_TEXT[summary.stage],
    carrier: summary.carrierLabel,
    delivery_type: summary.deliveryType,
    pickup_point: summary.pickupPoint,
    tracking_number: summary.trackingNumber,
    tracking_url: summary.trackingUrl,
    steps: STAGE_FLOW.map((stage) => ({
      stage,
      label: STAGE_LABELS[stage],
      done:
        summary.stage !== "canceled" &&
        STAGE_FLOW.indexOf(stage) <= STAGE_FLOW.indexOf(summary.stage),
      current: stage === summary.stage,
    })),
  }
}

export type CustomerDelivery = ReturnType<typeof customerFacingDelivery>
