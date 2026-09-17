import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { MODULBANK_PROVIDER_ID } from "../../../../../modules/modulbank-payment/config"
import type { SaleLine } from "../../../../../modules/modulbank-payment/receipt"
import type { ModulbankSessionData } from "../../../../../modules/modulbank-payment/service"

const CART_FIELDS = [
  "id",
  "email",
  "completed_at",
  "total",
  "currency_code",
  "payment_collection.id",
  "items.id",
  "items.title",
  "items.product_title",
  "items.variant_title",
  "items.quantity",
  "items.total",
  // Totals are computed, not stored: the query only decorates them when the
  // underlying price, adjustment and tax fields are part of the selection.
  "items.unit_price",
  "items.is_tax_inclusive",
  "items.adjustments.*",
  "items.tax_lines.*",
  "shipping_methods.name",
  "shipping_methods.total",
  "shipping_methods.amount",
  "shipping_methods.is_tax_inclusive",
  "shipping_methods.adjustments.*",
  "shipping_methods.tax_lines.*",
  "shipping_address.phone",
  "billing_address.phone",
]

/**
 * Start a Modulbank payment for this cart. The generic payment-session route
 * would let the browser dictate the receipt lines; here they are read from the
 * cart itself, so the fiscal receipt the bank sends to OFD.ru always matches
 * what is actually sold. Returns the signed form the storefront posts to the
 * bank's payment page.
 */
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const cartId = req.params.id
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const loadCart = async () => {
    const { data } = await query.graph({
      entity: "cart",
      fields: CART_FIELDS,
      filters: { id: cartId },
    })
    return data[0] as CartRow | undefined
  }

  let cart = await loadCart()
  if (!cart) return res.status(404).json({ message: "Cart not found" })
  if (cart.completed_at) return res.status(400).json({ message: "Cart already completed" })
  const email = cart.email?.trim()
  if (!email) {
    return res.status(400).json({ message: "Укажите e-mail: на него придёт чек." })
  }

  if (!cart.payment_collection?.id) {
    await createPaymentCollectionForCartWorkflow(req.scope).run({ input: { cart_id: cartId } })
    cart = (await loadCart())!
  }
  const collectionId = cart.payment_collection?.id
  if (!collectionId) return res.status(500).json({ message: "Payment collection was not created" })

  const items: SaleLine[] = (cart.items ?? []).map((item) => ({
    title: [item.product_title ?? item.title, item.variant_title]
      .filter((part) => part && part.trim() && part !== "Default")
      .join(", "),
    quantity: Number(item.quantity),
    total: Number(item.total),
  }))
  for (const method of cart.shipping_methods ?? []) {
    if (Number(method.total) > 0) {
      items.push({
        title: method.name || "Доставка",
        quantity: 1,
        total: Number(method.total),
        paymentObject: "service",
      })
    }
  }

  const data: ModulbankSessionData = {
    cart_id: cart.id,
    email,
    phone: cart.shipping_address?.phone?.trim() || cart.billing_address?.phone?.trim() || "",
    items,
  }
  await createPaymentSessionsWorkflow(req.scope).run({
    input: {
      payment_collection_id: collectionId,
      provider_id: MODULBANK_PROVIDER_ID,
      customer_id: req.auth_context?.actor_id,
      data,
    },
  })

  const paymentModule = req.scope.resolve(Modules.PAYMENT)
  const [session] = await paymentModule.listPaymentSessions(
    { payment_collection_id: collectionId, provider_id: MODULBANK_PROVIDER_ID },
    { take: 1, order: { created_at: "DESC" } }
  )
  const sessionData = (session?.data ?? {}) as ModulbankSessionData
  if (!sessionData.modulbank_payment_url || !sessionData.modulbank_form_fields) {
    return res.status(502).json({ message: "Модульбанк не вернул платёжную форму." })
  }

  res.json({
    payment_session_id: session.id,
    payment_url: sessionData.modulbank_payment_url,
    form_fields: sessionData.modulbank_form_fields,
  })
}

type CartRow = {
  id: string
  email: string | null
  completed_at: string | null
  total: number
  currency_code: string
  payment_collection?: { id: string } | null
  items?: {
    id: string
    title: string
    product_title?: string | null
    variant_title?: string | null
    quantity: number
    total: number
  }[]
  shipping_methods?: { name: string; total: number }[]
  shipping_address?: { phone?: string | null } | null
  billing_address?: { phone?: string | null } | null
}
