import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { customerFacingDelivery } from "../../../../../../modules/delivery-status/lib"

const ORDER_DETAIL_FIELDS = [
  "id",
  "display_id",
  "status",
  "email",
  "currency_code",
  "total",
  "subtotal",
  "tax_total",
  "shipping_total",
  "discount_total",
  "created_at",
  "customer_id",
  "items.id",
  "items.title",
  "items.subtitle",
  "items.quantity",
  "items.unit_price",
  "items.total",
  "items.thumbnail",
  "items.product_title",
  "items.variant_title",
  "shipping_address.*",
  "shipping_methods.id",
  "shipping_methods.name",
  "shipping_methods.amount",
  "shipping_methods.data",
  "payment_collections.*",
  "fulfillment_status",
  "fulfillments.id",
  "fulfillments.data",
  "fulfillments.provider_id",
  "fulfillments.shipped_at",
  "fulfillments.delivered_at",
  "fulfillments.canceled_at",
]

/**
 * Cabinet order detail — scoped to the signed-in Customer. Unlike the public
 * `/store/orders/:id` (which a Guest confirmation page relies on), this refuses
 * to return an Order that belongs to someone else.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ORDER_DETAIL_FIELDS,
    filters: { id: req.params.id },
  })

  const order = data[0]
  if (!order || order.customer_id !== customerId) {
    return res.status(404).json({ message: "Order not found" })
  }

  return res.json({
    order: { ...order, delivery: customerFacingDelivery(order as any) },
  })
}
