import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  LOYALTY_TIERS,
  loyaltyCode,
  tierFor,
  type LoyaltyTier,
} from "./tiers"

/**
 * The discount itself is plain Medusa: one Customer group per tier and one
 * automatic promotion per group ("percent off the order, customer is in the
 * group"). Medusa applies it to the cart, shows it in the totals, spreads it
 * over the receipt lines and refunds it like any other promotion. This file
 * only keeps every Customer in the group their paid total earns.
 */

/** Customer metadata: lowest percent granted outside the ladder (insert card). */
export const LOYALTY_FLOOR_META = "loyalty_floor_percent"

/** Marks our groups so the Seller's own groups are never touched. */
const GROUP_META_KEY = "loyalty_percent"

export type LoyaltyStatus = {
  /** Paid for non-canceled Orders, net of refunds, ₽. */
  spent: number
  percent: number
  next: { threshold: number; percent: number; remaining: number } | null
  tiers: LoyaltyTier[]
}

type LoyaltyGroup = { id: string; percent: number }

function groupName(tier: LoyaltyTier) {
  return `Лояльность ${tier.percent}%`
}

async function loyaltyGroups(container: MedusaContainer): Promise<LoyaltyGroup[]> {
  const customerModule = container.resolve(Modules.CUSTOMER)
  const groups = await customerModule.listCustomerGroups({}, { take: null })
  return groups
    .map((group) => ({
      id: group.id,
      percent: Number((group.metadata as Record<string, unknown> | null)?.[GROUP_META_KEY]),
    }))
    .filter((group) => Number.isFinite(group.percent) && group.percent > 0)
}

/**
 * Idempotent: a group and an automatic promotion per tier, with the percent
 * from `LOYALTY_TIERS`. Runs on every boot, so editing the ladder is a deploy.
 */
export async function ensureLoyaltySetup(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const customerModule = container.resolve(Modules.CUSTOMER)
  const promotionModule = container.resolve(Modules.PROMOTION)

  const groups = await loyaltyGroups(container)

  for (const tier of LOYALTY_TIERS) {
    let groupId = groups.find((group) => group.percent === tier.percent)?.id
    if (!groupId) {
      const created = await customerModule.createCustomerGroups({
        name: groupName(tier),
        metadata: { [GROUP_META_KEY]: tier.percent },
      })
      groupId = created.id
      logger.info(`Loyalty: created customer group "${groupName(tier)}"`)
    }

    const code = loyaltyCode(tier)
    const [existing] = await promotionModule.listPromotions(
      { code },
      { relations: ["application_method", "rules", "rules.values"], take: 1 }
    )
    const rules = [
      { attribute: "customer.groups.id", operator: "in" as const, values: [groupId] },
    ]

    if (!existing) {
      await promotionModule.createPromotions({
        code,
        type: "standard",
        is_automatic: true,
        status: "active",
        application_method: {
          type: "percentage",
          target_type: "order",
          allocation: "across",
          value: tier.percent,
        },
        rules,
      })
      logger.info(`Loyalty: created automatic promotion ${code}`)
      continue
    }

    const ruleGroupIds = (existing.rules ?? []).flatMap((rule: any) =>
      rule.attribute === "customer.groups.id"
        ? (rule.values ?? []).map((value: any) => value.value)
        : []
    )
    const valueDrifted = Number(existing.application_method?.value) !== tier.percent
    const statusDrifted = existing.status !== "active" || !existing.is_automatic
    if (valueDrifted || statusDrifted) {
      await promotionModule.updatePromotions({
        id: existing.id,
        is_automatic: true,
        status: "active",
        application_method: { value: tier.percent },
      })
      logger.info(`Loyalty: re-synced promotion ${code} to ${tier.percent}%`)
    }
    if (ruleGroupIds.length !== 1 || ruleGroupIds[0] !== groupId) {
      if (existing.rules?.length) {
        await promotionModule.removePromotionRules(
          existing.id,
          existing.rules.map((rule: any) => rule.id)
        )
      }
      await promotionModule.addPromotionRules(existing.id, rules)
      logger.info(`Loyalty: re-pointed promotion ${code} to its customer group`)
    }
  }
}

/**
 * What the Customer has actually paid: captured minus refunded on every
 * Order that is not canceled. Unpaid Orders do not count until the manager
 * captures the payment.
 */
export async function paidTotalOf(container: MedusaContainer, customerId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  let spent = 0
  const pageSize = 100
  for (let skip = 0; ; skip += pageSize) {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: [
        "id",
        "status",
        "payment_collections.captured_amount",
        "payment_collections.refunded_amount",
      ],
      filters: { customer_id: customerId },
      pagination: { skip, take: pageSize, order: { id: "ASC" } },
    })
    for (const order of orders as any[]) {
      if (order.status === "canceled") continue
      for (const collection of order.payment_collections ?? []) {
        spent += Number(collection?.captured_amount ?? 0) - Number(collection?.refunded_amount ?? 0)
      }
    }
    if (orders.length < pageSize) break
  }
  return Math.max(0, Math.round(spent * 100) / 100)
}

/**
 * `floor` is a percent granted outside the ladder (an insert card's 3%
 * privilege): the Customer gets the larger of it and their tier, and "next"
 * is the first step that would actually raise the discount.
 */
export function describeLoyalty(spent: number, floor = 0): LoyaltyStatus {
  const percent = Math.max(tierFor(spent)?.percent ?? 0, floor)
  const next =
    LOYALTY_TIERS.find((tier) => spent < tier.threshold && tier.percent > percent) ?? null
  return {
    spent,
    percent,
    next: next
      ? {
          threshold: next.threshold,
          percent: next.percent,
          remaining: Math.max(0, Math.round((next.threshold - spent) * 100) / 100),
        }
      : null,
    tiers: LOYALTY_TIERS,
  }
}

/** Put the Customer into exactly the group their paid total earns. */
export async function syncCustomerLoyalty(
  container: MedusaContainer,
  customerId: string,
  groups?: LoyaltyGroup[]
): Promise<LoyaltyStatus> {
  const customerModule = container.resolve(Modules.CUSTOMER)
  const customer = await customerModule.retrieveCustomer(customerId)
  const floor =
    Number((customer.metadata as Record<string, unknown> | null)?.[LOYALTY_FLOOR_META]) || 0
  const status = describeLoyalty(await paidTotalOf(container, customerId), floor)
  const all = groups ?? (await loyaltyGroups(container))
  const target = all.find((group) => group.percent === status.percent)

  const memberships = await customerModule.listCustomerGroupCustomers(
    { customer_id: customerId, customer_group_id: all.map((group) => group.id) },
    { take: null }
  )
  const stale = memberships.filter((row) => row.customer_group_id !== target?.id)
  if (stale.length) {
    await customerModule.removeCustomerFromGroup(
      stale.map((row) => ({ customer_id: customerId, customer_group_id: row.customer_group_id }))
    )
  }
  if (target && !memberships.some((row) => row.customer_group_id === target.id)) {
    await customerModule.addCustomerToGroup({
      customer_id: customerId,
      customer_group_id: target.id,
    })
  }
  return status
}

/** Full pass over every Customer that has an Order — the safety net. */
export async function syncAllLoyalty(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const groups = await loyaltyGroups(container)
  if (!groups.length) return

  const customerIds = new Set<string>()
  const pageSize = 100
  for (let skip = 0; ; skip += pageSize) {
    const { data: orders } = await query.graph({
      entity: "order",
      fields: ["id", "customer_id"],
      filters: { customer_id: { $ne: null } } as any,
      pagination: { skip, take: pageSize, order: { id: "ASC" } },
    })
    for (const order of orders as any[]) {
      if (order.customer_id) customerIds.add(order.customer_id)
    }
    if (orders.length < pageSize) break
  }

  for (const customerId of customerIds) {
    try {
      await syncCustomerLoyalty(container, customerId, groups)
    } catch (error) {
      logger.warn(
        `Loyalty: sync for ${customerId} failed — ${
          error instanceof Error ? error.message : error
        }`
      )
    }
  }
  return customerIds.size
}
