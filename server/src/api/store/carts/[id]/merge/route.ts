import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Transfer this (guest) cart to the signed-in Customer and fold in any other
 * incomplete cart the Customer already owns, summing quantity for a shared
 * variant. Called by the storefront right after sign-in at checkout so the
 * cart is never lost. Guest checkout, which never calls this, is unaffected.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }

  const cartId = req.params.id
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const cartModule = req.scope.resolve(Modules.CART)
  const customerModule = req.scope.resolve(Modules.CUSTOMER)

  const [target] = await cartModule.listCarts(
    { id: cartId },
    { take: 1, relations: ["items"] }
  )
  if (!target) {
    return res.status(404).json({ message: "Cart not found" })
  }
  if (target.completed_at) {
    return res.status(400).json({ message: "Cart already completed" })
  }

  const customer = await customerModule.retrieveCustomer(customerId)

  // Claim the cart for the Customer.
  await cartModule.updateCarts(cartId, {
    customer_id: customerId,
    email: target.email ?? customer.email ?? undefined,
  })

  // Find the Customer's other incomplete carts and fold their lines in.
  const { data: otherCarts } = await query.graph({
    entity: "cart",
    fields: ["id", "completed_at", "items.variant_id", "items.quantity"],
    filters: { customer_id: customerId },
  })

  const sources = otherCarts.filter(
    (c: any) => c.id !== cartId && !c.completed_at
  )

  const itemsToAdd: { variant_id: string; quantity: number }[] = []
  for (const source of sources) {
    for (const line of source.items ?? []) {
      if (line?.variant_id && line.quantity) {
        itemsToAdd.push({
          variant_id: line.variant_id,
          quantity: line.quantity,
        })
      }
    }
  }

  if (itemsToAdd.length) {
    // addToCartWorkflow merges lines that share a variant, summing quantity.
    await addToCartWorkflow(req.scope).run({
      input: { cart_id: cartId, items: itemsToAdd },
    })
  }

  // Retire the drained carts so they can't resurface.
  const sourceIds = sources.map((c: any) => c.id)
  if (sourceIds.length) {
    await cartModule.deleteCarts(sourceIds)
  }

  const { data: merged } = await query.graph({
    entity: "cart",
    fields: [
      "id",
      "email",
      "customer_id",
      "currency_code",
      "items.id",
      "items.variant_id",
      "items.quantity",
      "items.title",
    ],
    filters: { id: cartId },
  })

  return res.json({ cart: merged[0] })
}
