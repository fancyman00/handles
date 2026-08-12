import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import scrypt from "scrypt-kdf"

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
  const password = args?.[1] == null ? "" : String(args[1])

  if (!email || !password) {
    throw new Error("Usage: medusa exec ./src/scripts/reset-admin-password.ts -- <email> <new-password>")
  }

  const identities = await auth.listProviderIdentities({
    entity_id: email,
    provider: "emailpass",
  })
  const identity = identities[0]
  if (!identity) {
    throw new Error(`Admin auth identity not found for ${email}.`)
  }

  const passwordHash = await scrypt.kdf(password, { logN: 15, r: 8, p: 1 })
  await auth.updateProviderIdentities({
    id: identity.id,
    provider_metadata: {
      ...(identity.provider_metadata ?? {}),
      password: passwordHash.toString("base64"),
    },
  })

  const verification = await auth.authenticate("emailpass", {
    body: { email, password },
  })
  if (!verification.success) {
    throw new Error(verification.error ?? "Password verification failed.")
  }

  logger.info(`Password updated for ${email}. Sign in at /app with the new password.`)
}
