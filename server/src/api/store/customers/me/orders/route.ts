import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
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
  "items.id",
  "items.title",
  "items.quantity",
  "shipping_address.city",
  "shipping_address.address_1",
  "shipping_methods.name",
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
 * Cabinet order list. Always scoped to the signed-in Customer. Until the email
 * is a Verified email, only Orders placed while signed in are shown — Guest
 * Orders that merely share the address stay hidden until verification attaches
 * them (#4).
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
  const customerModule = req.scope.resolve(Modules.CUSTOMER)

  const customer = await customerModule.retrieveCustomer(customerId)
  const verified = Boolean(customer.metadata?.email_verified)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ORDER_LIST_FIELDS,
    filters: { customer_id: customerId },
    pagination: { order: { created_at: "DESC" } },
  })

  const visible = verified
    ? orders
    : orders.filter((o: any) => o.metadata?.placed_signed_in)

  return res.json({
    orders: visible.map((order: any) => ({
      ...order,
      delivery: customerFacingDelivery(order),
    })),
  })
}
