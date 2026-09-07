import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/**
 * Change (or, for a provider-only Customer, add) the password for the signed-in
 * Customer. Uses the current session rather than a reset-scoped token, so a
 * Customer already in their Cabinet can rotate their password directly.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }

  const password = (req.body as { password?: string })?.password
  if (!password || password.length < 8) {
    return res.status(400).json({ message: "Password too short" })
  }

  const customerModule = req.scope.resolve(Modules.CUSTOMER)
  const authModule: any = req.scope.resolve(Modules.AUTH)
  const customer = await customerModule.retrieveCustomer(customerId)
  if (!customer.email) {
    return res.status(400).json({ message: "Customer has no email" })
  }
  const entityId = customer.email.toLowerCase()

  // Update an existing emailpass identity; if there is none (provider-only
  // Customer), register one and attach it to the Customer's auth identity.
  const updated = await authModule.updateProvider("emailpass", {
    entity_id: entityId,
    password,
  })

  if (!updated?.success) {
    const authIdentityId = req.auth_context?.auth_identity_id
    const registered = await authModule.register("emailpass", {
      body: { email: entityId, password },
      authIdentity: authIdentityId ? { id: authIdentityId } : undefined,
    })
    if (!registered?.success) {
      return res
        .status(400)
        .json({ message: registered?.error || "Could not set password" })
    }
    if (authIdentityId) {
      await authModule.updateAuthIdentities({
        id: authIdentityId,
        app_metadata: {
          ...(customer.metadata ?? {}),
          customer_id: customerId,
        },
      })
    }
  }

  return res.json({ ok: true })
}
