import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { listMethods } from "../../../../../modules/customer-oauth/lib"

/** List the signed-in Customer's Sign-in methods (password / Yandex / VK). */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }
  const methods = await listMethods(req.scope, customerId)
  return res.json({ methods })
}
