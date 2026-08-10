import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { seedHandlesCatalog } from "../modules/handles-catalog/sync-product-variants"

/**
 * Seed two handle products (Meridian 01, Crescent Lune) with 3 colors × 10 sizes = 30 variants each.
 *
 *   cd server && npm run seed:handles
 */
export default async function seedHandlesCatalogScript({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  logger.info("Seeding handles catalog (2 products, 30 variants each)...")
  await seedHandlesCatalog(container)
  logger.info("Handles catalog seed finished.")
}
