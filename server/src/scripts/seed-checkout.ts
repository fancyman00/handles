import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensureCheckoutSetup } from "../modules/checkout-setup/ensure-checkout-setup"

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
  logger.info("Checkout seed finished.")
}
