import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensureCheckoutSetup } from "../modules/checkout-setup/ensure-checkout-setup"
import { ensureLoyaltySetup, syncAllLoyalty } from "../modules/loyalty/lib"

/**
 * Wire stock location, Russia shipping options, and region payment providers
 * so the storefront can complete cart → delivery → payment → order.
 *
 *   cd server && npm run seed:checkout
 */
export default async function seedCheckoutScript({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  logger.info("Seeding checkout infrastructure…")
  await ensureCheckoutSetup(container)
  await ensureLoyaltySetup(container)
  const placed = await syncAllLoyalty(container)
  logger.info(`Loyalty: placed ${placed ?? 0} customer(s) on the ladder.`)
  logger.info("Checkout seed finished.")
}
