import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import crypto from "crypto"
import { CUSTOMER_VERIFICATION_MODULE } from "."

const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 // 24h

export type VerificationKind = "verify" | "change"

function storefrontUrl(): string {
  return (
    process.env.STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3000"
  )
}

export function verificationLink(token: string): string {
  return `${storefrontUrl()}/account/verify?token=${token}`
}

/** Create (or refresh) a pending token for a Customer's inbox proof. */
export async function createVerificationToken(
  container: MedusaContainer,
  input: { customerId: string; email: string; kind: VerificationKind }
): Promise<string> {
  const service: any = container.resolve(CUSTOMER_VERIFICATION_MODULE)
  const token = crypto.randomBytes(24).toString("hex")
  await service.createEmailVerifications({
    customer_id: input.customerId,
    email: input.email.toLowerCase(),
    kind: input.kind,
    token,
    expires_at: new Date(Date.now() + TOKEN_TTL_MS),
  })
  return token
}

/**
 * Deliver the confirmation link. A production notification provider slots in
 * here; with none configured we log the link (local/dev) and hand it back so
 * the storefront and tests can proceed.
 */
export async function sendVerificationLink(
  container: MedusaContainer,
  input: { email: string; token: string; kind: VerificationKind }
): Promise<{ devLink?: string }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = verificationLink(input.token)
  logger.info(
    `Email ${input.kind} link for ${input.email}: ${link}`
  )
  const exposeLink = process.env.NODE_ENV !== "production"
  return exposeLink ? { devLink: link } : {}
}

/**
 * Move Guest Orders for `email` onto `customerId`. Orders already owned by a
 * *registered* Customer (has_account) are left alone, so an unverified
 * registrant's own signed-in Orders never migrate to the verified owner.
 */
export async function attachGuestOrders(
  container: MedusaContainer,
  input: { customerId: string; email: string }
): Promise<number> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const orderModule = container.resolve(Modules.ORDER)
  const email = input.email.toLowerCase()

  const { data: orders } = await query.graph({
    entity: "order",
    fields: ["id", "email", "customer_id", "metadata"],
    filters: { email },
  })

  let attached = 0
  for (const order of orders) {
    if (order.customer_id === input.customerId) continue
    // Orders placed while signed in belong to that session's Customer and never
    // migrate; only Guest Orders (not marked) follow the Verified email.
    if (order.metadata?.placed_signed_in) continue
    await orderModule.updateOrders(order.id, {
      customer_id: input.customerId,
    })
    attached += 1
  }
  return attached
}

/** Mark the Customer's current email as a Verified email. */
export async function markEmailVerified(
  container: MedusaContainer,
  input: { customerId: string; email: string }
): Promise<void> {
  const customerModule = container.resolve(Modules.CUSTOMER)
  const customer = await customerModule.retrieveCustomer(input.customerId)
  await customerModule.updateCustomers(input.customerId, {
    metadata: {
      ...(customer.metadata ?? {}),
      email_verified: true,
      verified_email: input.email.toLowerCase(),
    },
  })
}

/**
 * Confirm a token: prove the inbox (or apply an email change), attach matching
 * Guest Orders, and consume the token. Idempotent-ish: a consumed or expired
 * token is rejected.
 */
export async function confirmVerificationToken(
  container: MedusaContainer,
  token: string
): Promise<{ ok: true; email: string } | { ok: false; reason: string }> {
  const service: any = container.resolve(CUSTOMER_VERIFICATION_MODULE)
  const customerModule = container.resolve(Modules.CUSTOMER)

  const [record] = await service.listEmailVerifications({ token }, { take: 1 })
  if (!record) return { ok: false, reason: "invalid" }
  if (record.consumed_at) return { ok: false, reason: "used" }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return { ok: false, reason: "expired" }
  }

  const email = record.email.toLowerCase()

  if (record.kind === "change") {
    // Apply the new address, then it becomes the Verified email.
    await customerModule.updateCustomers(record.customer_id, { email })
  }

  await markEmailVerified(container, {
    customerId: record.customer_id,
    email,
  })
  await attachGuestOrders(container, {
    customerId: record.customer_id,
    email,
  })

  await service.updateEmailVerifications({
    id: record.id,
    consumed_at: new Date(),
  })

  return { ok: true, email }
}
