import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import {
  createVerificationToken,
  sendVerificationLink,
} from "../../../../../../modules/customer-verification/lib"

/** Send (or resend) the confirmation letter for the signed-in Customer's email. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }

  const customerModule = req.scope.resolve(Modules.CUSTOMER)
  const customer = await customerModule.retrieveCustomer(customerId)
  if (!customer.email) {
    return res.status(400).json({ message: "Customer has no email" })
  }

  if (customer.metadata?.email_verified) {
    return res.json({ sent: false, verified: true })
  }

  const token = await createVerificationToken(req.scope, {
    customerId,
    email: customer.email,
    kind: "verify",
  })
  const { devLink } = await sendVerificationLink(req.scope, {
    email: customer.email,
    token,
    kind: "verify",
  })

  return res.json({ sent: true, dev_link: devLink })
}
