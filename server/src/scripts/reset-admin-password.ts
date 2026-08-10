import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/**
 * Reset Medusa Admin password (emailpass provider).
 *
 *   cd server
 *   medusa exec ./src/scripts/reset-admin-password.ts admin@example.com newpassword
 *
 * Docker (rebuild image first, or docker cp the script into the container):
 *   docker exec handles_medusa_backend npx medusa exec ./src/scripts/reset-admin-password.ts admin@example.com newpassword
 */
export default async function resetAdminPassword({ container, args }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const auth = container.resolve(Modules.AUTH)

  const email = args?.[0]?.trim()
  const password = args?.[1]

  if (!email || !password) {
    throw new Error("Usage: medusa exec ./src/scripts/reset-admin-password.ts -- <email> <new-password>")
  }

  const result = await auth.updateProvider("emailpass", {
    entity_id: email,
    password,
  })

  if (!result.success) {
    throw new Error(result.error ?? "Password update failed.")
  }

  logger.info(`Password updated for ${email}. Sign in at /app with the new password.`)
}
