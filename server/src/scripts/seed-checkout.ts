import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { ensureCheckoutSetup } from "../modules/checkout-setup/ensure-checkout-setup"
import { ensureLoyaltySetup, syncAllLoyalty } from "../modules/loyalty/lib"
import { syncVariantThumbnails } from "../modules/handles-catalog/variant-thumbnails"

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
  // Cosmetic: a failure here must never keep the server from starting.
  try {
    const thumbs = await syncVariantThumbnails(container)
    logger.info(
      `Variant photos: ${thumbs.variants} variant(s), ${thumbs.orderLines} open order line(s) re-pointed.`
    )
  } catch (error) {
    logger.warn(`Variant photos: sync failed — ${error instanceof Error ? error.message : error}`)
  }
  logger.info("Checkout seed finished.")
}
