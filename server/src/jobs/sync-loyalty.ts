import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { syncAllLoyalty } from "../modules/loyalty/lib"

/** Safety net behind the loyalty subscriber: re-place every Customer hourly. */
export default async function syncLoyaltyJob(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const count = await syncAllLoyalty(container)
  logger.info(`Loyalty sync: checked ${count ?? 0} customer(s).`)
}

export const config = {
  name: "sync-loyalty",
  schedule: process.env.LOYALTY_SYNC_CRON || "17 * * * *",
}
