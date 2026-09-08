import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../modules/customer-verification/lib"

type OrderLine = {
  title: string
  subtitle?: string
  quantity: number
  total: number
}

/** "ул. Ленина 1, Волгоград, 400001" — blank parts dropped. */
function formatAddress(address: any): string {
  if (!address) return ""
  return [address.address_1, address.city, address.postal_code]
    .map((part: unknown) => (typeof part === "string" ? part.trim() : ""))
    .filter(Boolean)
    .join(", ")
}

/**
 * Mail the buyer their receipt once the cart is completed, and copy the shop.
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
    fields: [
      "id",
      "display_id",
      "email",
      "currency_code",
      "total",
      "items.title",
      "items.subtitle",
      "items.variant_title",
      "items.quantity",
      "items.total",
      "shipping_methods.name",
      "shipping_methods.amount",
      "shipping_address.first_name",
      "shipping_address.last_name",
      "shipping_address.phone",
      "shipping_address.address_1",
      "shipping_address.city",
      "shipping_address.postal_code",
    ],
    filters: { id: event.data.id },
  })

  const order: any = data?.[0]
  if (!order) {
    logger.error(`order.placed: order ${event.data.id} not found`)
    return
  }
  if (!order.email) {
    logger.warn(`order.placed: order ${order.id} has no e-mail, nothing sent`)
    return
  }

  const base =
    process.env.STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3000"
  const shippingMethod = order.shipping_methods?.[0]
  const address = formatAddress(order.shipping_address)

  const payload = {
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
    link: `${base}/order/${order.id}`,
  }

  const sent = await sendEmail(container, {
    to: order.email,
    template: "order-confirmation",
    data: payload,
  })
  if (!sent) {
    logger.warn(`order.placed: confirmation for ${order.id} was not sent`)
  }

  // The shop's own copy — without it a new order is only visible in Admin.
  const shopInbox =
    process.env.ORDER_NOTIFICATION_EMAIL?.trim() || process.env.SMTP_USER?.trim()
  if (shopInbox) {
    const name = [
      order.shipping_address?.first_name,
      order.shipping_address?.last_name,
    ]
      .filter(Boolean)
      .join(" ")
    await sendEmail(container, {
      to: shopInbox,
      template: "order-placed-internal",
      data: {
        ...payload,
        customer: name,
        contact: [order.email, order.shipping_address?.phone]
          .filter(Boolean)
          .join(" · "),
      },
    })
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
