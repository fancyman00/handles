import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  PromotionActions,
} from "@medusajs/framework/utils"
import {
  refreshCartItemsWorkflow,
  updateCartPromotionsWorkflow,
} from "@medusajs/medusa/core-flows"
import { LOYALTY_FLOOR_META, syncCustomerLoyalty } from "../loyalty/lib"
import { BONUS_CARD_MODULE } from "."
import type BonusCardService from "./service"
import {
  DISCOUNT_PERCENT,
  PRIVILEGE_PERCENT,
  lookupForms,
  newCode,
  type Bonus,
} from "./codes"

/** Cart (and so Order) metadata: the manager ships this Order at LONSO's expense. */
export const FREE_DELIVERY_META = "bonus_free_delivery_code"

export class BonusError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

export type BonusCodeRow = {
  id: string
  code: string
  batch: string
  status: "new" | "chosen" | "used"
  bonus: Bonus | null
  percent: number | null
  cart_id: string | null
  customer_id: string | null
  order_id: string | null
  used_at: Date | string | null
  created_at?: Date | string
}

function service(container: MedusaContainer) {
  return container.resolve<BonusCardService>(BONUS_CARD_MODULE)
}

/** The stored code the buyer meant, however they typed it. */
export async function findCode(container: MedusaContainer, typed: string) {
  const forms = lookupForms(typed)
  if (!forms.length) return null
  const rows = (await service(container).listBonusCodes(
    { code: forms },
    { take: null }
  )) as BonusCodeRow[]
  return forms.map((form) => rows.find((row) => row.code === form)).find(Boolean) ?? null
}

/**
 * New codes with the bonus the Seller picked: either `count` generated
 * `LN-XXXX-XXXX` codes for printing, or one code the Seller typed themselves
 * (for a particular client).
 */
export async function generateBatch(
  container: MedusaContainer,
  input: {
    count: number
    batch: string
    bonus: Bonus
    percent?: number | null
    customCode?: string | null
  }
): Promise<string[]> {
  const svc = service(container)
  const { batch, bonus } = input
  const percent = bonus === "discount5" ? (input.percent ?? DISCOUNT_PERCENT) : null

  if (input.customCode) {
    const code = input.customCode
    const [taken] = await svc.listBonusCodes({ code }, { take: 1 })
    const [promo] = await container
      .resolve(Modules.PROMOTION)
      .listPromotions({ code }, { take: 1 })
    if (taken || promo) throw new BonusError(409, `Код ${code} уже занят`)
    await svc.createBonusCodes([{ code, batch, bonus, percent }])
    return [code]
  }

  const codes = new Set<string>()
  while (codes.size < input.count) codes.add(newCode())
  // A collision with an older batch is ~count/10^12 — retry the few that hit.
  const taken = await svc.listBonusCodes({ code: [...codes] }, { take: null })
  for (const row of taken as BonusCodeRow[]) {
    codes.delete(row.code)
    let fresh = newCode()
    while (codes.has(fresh)) fresh = newCode()
    codes.add(fresh)
  }
  await svc.createBonusCodes([...codes].map((code) => ({ code, batch, bonus, percent })))
  return [...codes]
}

/**
 * The %-off promotion behind a code: created the first time a buyer enters it,
 * its own campaign capped at one use so a placed Order burns it.
 */
async function setDiscountPromotion(
  container: MedusaContainer,
  code: string,
  active: boolean,
  percent = DISCOUNT_PERCENT
) {
  const promotionModule = container.resolve(Modules.PROMOTION)
  const [existing] = await promotionModule.listPromotions({ code }, { take: 1 })
  if (existing) {
    const status = active ? "active" : "inactive"
    if (existing.status !== status) {
      await promotionModule.updatePromotions({ id: existing.id, status })
    }
    return
  }
  if (!active) return
  await promotionModule.createPromotions({
    code,
    type: "standard",
    is_automatic: false,
    status: "active",
    application_method: {
      type: "percentage",
      target_type: "order",
      allocation: "across",
      value: percent,
    },
    campaign: {
      name: `Вкладыш ${code}`,
      campaign_identifier: code,
      budget: { type: "usage", limit: 1 },
    },
  })
}

async function openCart(container: MedusaContainer, cartId: string | null) {
  if (!cartId) return null
  const cartModule = container.resolve(Modules.CART)
  const [cart] = await cartModule.listCarts({ id: cartId }, { take: 1 })
  return cart && !cart.completed_at ? cart : null
}

async function setFreeDeliveryMeta(
  container: MedusaContainer,
  cartId: string,
  code: string | null
) {
  const cart = await openCart(container, cartId)
  if (!cart) return
  // Medusa merges metadata on update; an empty string is how a key is deleted.
  const metadata = {
    ...((cart.metadata as Record<string, unknown> | null) ?? {}),
    [FREE_DELIVERY_META]: code ?? "",
  }
  await container.resolve(Modules.CART).updateCarts(cartId, { metadata })
}

/** Take a code off the cart that held it, so it can move to the buyer's new cart. */
async function release(container: MedusaContainer, row: BonusCodeRow) {
  if (row.status !== "chosen" || !(await openCart(container, row.cart_id))) return
  if (row.bonus === "discount5") {
    await updateCartPromotionsWorkflow(container).run({
      input: {
        cart_id: row.cart_id!,
        promo_codes: [row.code],
        action: PromotionActions.REMOVE,
      },
    })
  }
  if (row.bonus === "free_delivery") {
    await setFreeDeliveryMeta(container, row.cart_id!, null)
  }
}

/** Re-run the cart's promotions after the Customer's groups changed. */
async function refreshPromotions(container: MedusaContainer, cartId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "cart",
    fields: ["promotions.code", "promotions.is_automatic"],
    filters: { id: cartId },
  })
  const typed = ((data?.[0] as any)?.promotions ?? [])
    .filter((p: any) => p?.code && !p.is_automatic)
    .map((p: any) => p.code as string)
  await refreshCartItemsWorkflow(container).run({
    input: { cart_id: cartId, promo_codes: typed, force_refresh: true },
  })
}

/**
 * The buyer entered a code: apply the bonus the Seller gave it. 5% and free
 * delivery sit on the cart until an Order is placed with them; the 3%
 * privilege is bound to the signed-in Customer at once and is final.
 */
export async function applyCode(
  container: MedusaContainer,
  input: { code: string; cartId: string | null; customerId: string | null }
): Promise<BonusCodeRow> {
  const svc = service(container)
  const row = await findCode(container, input.code)
  if (!row || !row.bonus) throw new BonusError(404, "Такого кода нет.")
  if (row.status === "used") throw new BonusError(409, "Этот код уже использован.")

  if (row.bonus === "privilege3") {
    if (!input.customerId) {
      throw new BonusError(401, "Чтобы войти в систему привилегий, войдите в личный кабинет и введите код ещё раз.")
    }
    const customerModule = container.resolve(Modules.CUSTOMER)
    const customer = await customerModule.retrieveCustomer(input.customerId)
    const metadata = (customer.metadata as Record<string, unknown> | null) ?? {}
    const floor = Number(metadata[LOYALTY_FLOOR_META]) || 0
    await customerModule.updateCustomers(input.customerId, {
      metadata: { ...metadata, [LOYALTY_FLOOR_META]: Math.max(floor, PRIVILEGE_PERCENT) },
    })
    await syncCustomerLoyalty(container, input.customerId)
    if (await openCart(container, input.cartId)) {
      await refreshPromotions(container, input.cartId!)
    }
    const [updated] = await svc.updateBonusCodes([
      {
        id: row.id,
        status: "used",
        cart_id: input.cartId,
        customer_id: input.customerId,
        used_at: new Date(),
      },
    ])
    return updated as BonusCodeRow
  }

  const cart = await openCart(container, input.cartId)
  if (!cart) throw new BonusError(400, "Корзина не найдена — добавьте товар и попробуйте снова.")

  if (row.cart_id !== cart.id) await release(container, row)
  if (row.bonus === "discount5") {
    await setDiscountPromotion(container, row.code, true, row.percent ?? DISCOUNT_PERCENT)
    await updateCartPromotionsWorkflow(container).run({
      input: { cart_id: cart.id, promo_codes: [row.code], action: PromotionActions.ADD },
    })
  } else {
    await setFreeDeliveryMeta(container, cart.id, row.code)
  }
  const [updated] = await svc.updateBonusCodes([
    {
      id: row.id,
      status: "chosen",
      cart_id: cart.id,
      customer_id: input.customerId ?? row.customer_id,
    },
  ])
  return updated as BonusCodeRow
}

/**
 * Order placed: burn every card whose bonus actually reached it — the 5% code
 * among the Order's adjustments, the free-delivery code in its metadata.
 */
export async function burnCodesForOrder(container: MedusaContainer, orderId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "customer_id", "metadata", "items.adjustments.code"],
    filters: { id: orderId },
  })
  const order: any = data?.[0]
  if (!order) return []

  const codes = new Set<string>()
  const meta = order.metadata?.[FREE_DELIVERY_META]
  if (typeof meta === "string") codes.add(meta)
  for (const item of order.items ?? []) {
    for (const adj of item?.adjustments ?? []) {
      if (typeof adj?.code === "string") codes.add(adj.code)
    }
  }
  if (!codes.size) return []

  const svc = service(container)
  const rows = (await svc.listBonusCodes({ code: [...codes] }, { take: null })) as BonusCodeRow[]
  const burn = rows.filter((row) => row.status !== "used")
  if (burn.length) {
    await svc.updateBonusCodes(
      burn.map((row) => ({
        id: row.id,
        status: "used" as const,
        order_id: order.id,
        customer_id: order.customer_id ?? row.customer_id,
        used_at: new Date(),
      }))
    )
  }
  for (const row of burn) {
    if (row.bonus === "discount5") await setDiscountPromotion(container, row.code, false)
  }
  return burn.map((row) => row.code)
}
