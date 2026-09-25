import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { customerFacingDelivery } from "../../../../../modules/delivery-status/lib"

const ORDER_LIST_FIELDS = [
  "id",
  "display_id",
  "status",
  "email",
  "currency_code",
  "total",
  "created_at",
  "customer_id",
  "metadata",
  "items.*",
  "shipping_address.city",
  "shipping_address.address_1",
  "shipping_methods.*",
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
 * Cabinet order list. Always scoped to the signed-in Customer. Guest Orders
 * that merely share the email stay hidden because they have no customer_id
 * until email verification explicitly attaches them.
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

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ORDER_LIST_FIELDS,
    filters: { customer_id: customerId },
    pagination: { order: { created_at: "DESC" } },
  })

  return res.json({
    orders: orders.map((order: any) => ({
      ...order,
      delivery: customerFacingDelivery(order),
    })),
  })
}
