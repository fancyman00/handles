import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendEmail } from "../modules/customer-verification/lib"

/**
 * Turn the framework's `auth.password_reset` event into a reset link and mail
 * it out. Without SMTP configured the link is only logged (local/dev).
 */
export default async function passwordResetHandler({
  event,
  container,
}: SubscriberArgs<{ entity_id: string; actor_type: string; token: string }>) {
  if (event.data.actor_type !== "customer") return

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const base =
    process.env.STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3000"
  const link = `${base}/account/reset?token=${event.data.token}&email=${encodeURIComponent(
    event.data.entity_id
  )}`

  await sendEmail(container, {
    to: event.data.entity_id,
    template: "customer-password-reset",
    data: { link },
  })

  logger.info(`Password reset link for ${event.data.entity_id}: ${link}`)
}

export const config: SubscriberConfig = {
  event: "auth.password_reset",
}
