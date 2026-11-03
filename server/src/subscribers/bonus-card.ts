import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { burnCodesForOrder } from "../modules/bonus-card/lib"

/** An Order placed with an insert-card bonus spends that card. */
export default async function bonusCardHandler({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const burnt = await burnCodesForOrder(container, event.data.id)
    if (burnt.length) logger.info(`Bonus card: ${burnt.join(", ")} used by order ${event.data.id}`)
  } catch (error) {
    logger.warn(
      `Bonus card: burning codes for ${event.data.id} failed — ${
        error instanceof Error ? error.message : error
      }`
    )
  }
}

export const config: SubscriberConfig = {
  event: "order.placed",
}
