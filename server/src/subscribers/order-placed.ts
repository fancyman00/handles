import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { FREE_DELIVERY_META } from "../modules/bonus-card/lib"
import { sendEmail } from "../modules/customer-verification/lib"
import {
  adminOrderLink,
  notifyManagers,
} from "../modules/smtp-notification/managers"

type OrderLine = {
  title: string
  subtitle?: string
  quantity: number
  total: number
}

export const ORDER_EMAIL_FIELDS = [
  "id",
  "display_id",
  "email",
  "currency_code",
  "total",
  // Medusa derives line and order totals from the full item/method projection.
  // Selecting only `items.total` makes the computed values silently resolve to 0.
  "items.*",
  "shipping_methods.*",
  "shipping_address.first_name",
  "shipping_address.last_name",
  "shipping_address.phone",
  "shipping_address.address_1",
  "shipping_address.city",
  "shipping_address.postal_code",
  "payment_collections.status",
  "metadata",
]

/** "ул. Ленина 1, Волгоград, 400001" — blank parts dropped. */
function formatAddress(address: any): string {
  if (!address) return ""
  return [address.address_1, address.city, address.postal_code]
    .map((part: unknown) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(", ")
}

/**
 * Mail the buyer their receipt once the cart is completed, and copy the managers.
 * Medusa ships no order e-mail of its own, so without this an order left the
 * checkout silently.
 */
export default async function orderPlacedHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_EMAIL_FIELDS,
    filters: { id: event.data.id },
  })

  const order: any = data?.[0]
  if (!order) {
    logger.error(`order.placed: order ${event.data.id} not found`)
    return
  }
  const base =
    process.env.STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3000"
  const payload = buildOrderEmailPayload(order, base)

  if (!order.email) {
    logger.warn(`order.placed: order ${order.id} has no e-mail, no receipt sent`)
  } else {
    const sent = await sendEmail(container, {
      to: order.email,
      template: "order-confirmation",
      data: payload,
    })
    if (!sent) {
      logger.warn(`order.placed: confirmation for ${order.id} was not sent`)
    }
  }

  // The managers' copy — without it a new order is only visible in Admin.
  const name = [
    order.shipping_address?.first_name,
    order.shipping_address?.last_name,
  ]
    .filter(Boolean)
    .join(" ")
  await notifyManagers(container, "orders", {
    template: "order-placed-internal",
    data: {
      ...payload,
      link: adminOrderLink(order.id),
      freeDeliveryCode: order.metadata?.[FREE_DELIVERY_META] ?? null,
      customer: name,
      contact: [order.email, order.shipping_address?.phone]
        .filter(Boolean)
        .join(" · "),
    },
  })
}

export function buildOrderEmailPayload(order: any, storefrontUrl: string) {
  const shippingMethod = order.shipping_methods?.[0]
  const address = formatAddress(order.shipping_address)
  // A card payment is captured before the cart completes, so at this point a
  // "completed" collection means the money is already in.
  const paid = (order.payment_collections ?? []).some(
    (collection: any) => collection?.status === "completed"
  )

  return {
    displayId: String(order.display_id ?? order.id.slice(-8)),
    currency: order.currency_code ?? "RUB",
    total: Number(order.total ?? 0),
    lines: (order.items ?? []).map(
      (item: any): OrderLine => ({
        title: item.title,
        subtitle: item.variant_title ?? item.subtitle ?? undefined,
        quantity: Number(item.quantity ?? 1),
        total: Number(item.total ?? 0),
      })
    ),
    shipping: shippingMethod
      ? {
          label: shippingMethod.name,
          amount:
            shippingMethod.amount == null ? null : Number(shippingMethod.amount),
        }
      : null,
    address: address ? `Доставка: ${address}` : "",
    link: `${storefrontUrl}/order/${order.id}`,
    paid,
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
