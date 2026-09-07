import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { confirmVerificationToken } from "../../../modules/customer-verification/lib"

/**
 * Public confirmation endpoint the letter links to. Consumes the token, marks
 * the email Verified (or applies the change), and attaches matching Guest
 * Orders.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const token = (req.body as { token?: string })?.token
  if (!token) {
    return res.status(400).json({ message: "Missing token" })
  }

  const result = await confirmVerificationToken(req.scope, token)
  if (!result.ok) {
    return res.status(400).json({ message: result.reason })
  }

  return res.json({ verified: true, email: result.email })
}
