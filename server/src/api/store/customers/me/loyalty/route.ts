import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { syncCustomerLoyalty } from "../../../../../modules/loyalty/lib"

/**
 * Cabinet loyalty card: paid total, current discount and the next step.
 * Syncing here too means the Cabinet never shows a tier the cart disagrees with.
 */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }
  const loyalty = await syncCustomerLoyalty(req.scope, customerId)
  return res.json({ loyalty })
}
