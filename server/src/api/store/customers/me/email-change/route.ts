import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import {
  createVerificationToken,
  sendVerificationLink,
} from "../../../../../modules/customer-verification/lib"

/**
 * Request an email change. The address stays pending — the change only applies
 * when the new inbox is confirmed (see /store/verify-email). Refused if the new
 * address already belongs to another registered Customer.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }

  const email = (req.body as { email?: string })?.email?.trim().toLowerCase()
  if (!email || !email.includes("@")) {
    return res.status(400).json({ message: "Invalid email" })
  }

  const customerModule = req.scope.resolve(Modules.CUSTOMER)

  const clash = await customerModule.listCustomers(
    { email, has_account: true },
    { take: 1 }
  )
  if (clash.length && clash[0].id !== customerId) {
    return res
      .status(409)
      .json({ message: "That email already belongs to an account" })
  }

  const token = await createVerificationToken(req.scope, {
    customerId,
    email,
    kind: "change",
  })
  const { devLink } = await sendVerificationLink(req.scope, {
    email,
    token,
    kind: "change",
  })

  return res.json({ pending: true, email, dev_link: devLink })
}
