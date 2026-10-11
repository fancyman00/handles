import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
} from "@medusajs/framework/utils"
import crypto from "crypto"
import { CUSTOMER_VERIFICATION_MODULE } from "."
import { syncCustomerLoyalty } from "../loyalty/lib"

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
 * Deliver the confirmation link over the Notification module (SMTP). Without a
 * mailbox configured the module is absent, so we fall back to logging the link
 * — which keeps local runs and the integration tests working.
 */
export async function sendVerificationLink(
  container: MedusaContainer,
  input: { email: string; token: string; kind: VerificationKind }
): Promise<{ devLink?: string }> {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const link = verificationLink(input.token)

  // Fire-and-forget: a slow or unreachable SMTP host must never hold up the
  // registration request. Failures are logged inside sendEmail.
  void sendEmail(container, {
    to: input.email,
    template:
      input.kind === "change"
        ? "customer-email-change"
        : "customer-email-verify",
    data: { link },
  })

  logger.info(`Email ${input.kind} link for ${input.email}: ${link}`)
  const exposeLink = process.env.NODE_ENV !== "production"
  return exposeLink ? { devLink: link } : {}
}

/**
 * Hand one letter to the Notification module. A missing module (no SMTP
 * configured) or a transport error never fails the caller's request — the
 * customer keeps their token and can ask for a resend.
 */
export async function sendEmail(
  container: MedusaContainer,
  input: { to: string; template: string; data: Record<string, unknown> }
): Promise<boolean> {
  // No mailbox configured → the Notification module has no email provider, so
  // skip the (guaranteed-failing) send and leave the link in the log.
  if (!process.env.SMTP_HOST?.trim() || !process.env.SMTP_FROM?.trim()) {
    return false
  }

  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  let notification: any
  try {
    notification = container.resolve(Modules.NOTIFICATION)
  } catch {
    return false
  }
  if (!notification) return false

  try {
    await notification.createNotifications({
      to: input.to,
      channel: "email",
      template: input.template,
      data: input.data,
    })
    return true
  } catch (e) {
    logger.error(
      `Failed to send "${input.template}" to ${input.to}: ${
        e instanceof Error ? e.message : e
      }`
    )
    return false
  }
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
  // Paid Guest Orders count toward the loyalty ladder from now on.
  if (attached) await syncCustomerLoyalty(container, input.customerId)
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
