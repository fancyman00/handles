import type { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  generateJwtToken,
} from "@medusajs/framework/utils"
import { CUSTOMER_OAUTH_MODULE } from "."
import {
  attachGuestOrders,
  markEmailVerified,
} from "../customer-verification/lib"

export type OAuthProvider = "yandex" | "vk"

export type ResolvedIdentity = {
  providerUserId: string
  email: string | null
}

function testModeEnabled(): boolean {
  return process.env.AUTH_TEST_PROVIDER_ENABLED === "true"
}

/**
 * Turn a provider `code` into a stable user id and (optional) email. In test
 * mode the code is a base64url JSON blob `{ sub, email }`, so CI can drive the
 * same callback the real providers use without an external service. Otherwise
 * we exchange the code with Yandex ID / VK ID.
 */
export async function resolveProviderIdentity(
  provider: OAuthProvider,
  code: string
): Promise<ResolvedIdentity> {
  if (testModeEnabled()) {
    const decoded = JSON.parse(
      Buffer.from(code, "base64url").toString("utf8")
    ) as { sub?: string; email?: string | null }
    if (!decoded.sub) {
      throw new Error("Test code missing sub")
    }
    return {
      providerUserId: `${provider}:${decoded.sub}`,
      email: decoded.email ? decoded.email.toLowerCase() : null,
    }
  }

  if (provider === "yandex") return resolveYandex(code)
  return resolveVk(code)
}

async function resolveYandex(code: string): Promise<ResolvedIdentity> {
  const clientId = process.env.YANDEX_OAUTH_CLIENT_ID
  const clientSecret = process.env.YANDEX_OAUTH_CLIENT_SECRET
  if (!clientId || !clientSecret) throw new Error("Yandex OAuth is not configured")

  const tokenRes = await fetch("https://oauth.yandex.ru/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: clientId,
      client_secret: clientSecret,
    }),
  }).then((r) => r.json() as any)

  const info = await fetch("https://login.yandex.ru/info?format=json", {
    headers: { Authorization: `OAuth ${tokenRes.access_token}` },
  }).then((r) => r.json() as any)

  return {
    providerUserId: `yandex:${info.id}`,
    email: (info.default_email as string | undefined)?.toLowerCase() ?? null,
  }
}

async function resolveVk(code: string): Promise<ResolvedIdentity> {
  const clientId = process.env.VK_OAUTH_CLIENT_ID
  const clientSecret = process.env.VK_OAUTH_CLIENT_SECRET
  const redirectUri = process.env.VK_OAUTH_REDIRECT_URI
  if (!clientId || !clientSecret) throw new Error("VK OAuth is not configured")

  const tokenRes = await fetch(
    `https://oauth.vk.com/access_token?client_id=${clientId}&client_secret=${clientSecret}&redirect_uri=${redirectUri}&code=${code}`
  ).then((r) => r.json() as any)

  return {
    providerUserId: `vk:${tokenRes.user_id}`,
    email: (tokenRes.email as string | undefined)?.toLowerCase() ?? null,
  }
}

/** Mint a Customer session token (self-contained JWT the auth middleware trusts). */
export function mintCustomerToken(
  container: MedusaContainer,
  customerId: string
): string {
  const config: any = container.resolve(
    ContainerRegistrationKeys.CONFIG_MODULE
  )
  const http = config.projectConfig.http
  return generateJwtToken(
    {
      actor_id: customerId,
      actor_type: "customer",
      auth_identity_id: "",
      app_metadata: { customer_id: customerId },
    },
    {
      secret: http.jwtSecret,
      expiresIn: http.jwtExpiresIn ?? "1d",
      jwtOptions: http.jwtOptions,
    }
  )
}

async function customerHasPassword(
  container: MedusaContainer,
  email: string | null | undefined
): Promise<boolean> {
  if (!email) return false
  const authModule: any = container.resolve(Modules.AUTH)
  const identities = await authModule.listAuthIdentities({
    provider_identities: { entity_id: email.toLowerCase(), provider: "emailpass" },
  })
  return identities.length > 0
}

async function burnPasswordIdentity(
  container: MedusaContainer,
  email: string
): Promise<void> {
  const authModule: any = container.resolve(Modules.AUTH)
  const identities = await authModule.listAuthIdentities({
    provider_identities: { entity_id: email.toLowerCase(), provider: "emailpass" },
  })
  if (identities.length) {
    await authModule.deleteAuthIdentities(identities.map((i: any) => i.id))
  }
}

/** The Cabinet is usable once the Customer has an email. */
export function cabinetOpen(customer: { email?: string | null }): boolean {
  return Boolean(customer.email)
}

/**
 * Sign in with a provider. Creates or finds the owning Customer, honours the
 * "verified provider beats unverified password registrant" rule, marks the
 * provider email Verified, and attaches matching Guest Orders. Returns a
 * Customer session token.
 */
export async function signInWithProvider(
  container: MedusaContainer,
  provider: OAuthProvider,
  code: string
): Promise<{ token: string; customerId: string; cabinetOpen: boolean }> {
  const identity = await resolveProviderIdentity(provider, code)
  const oauth: any = container.resolve(CUSTOMER_OAUTH_MODULE)
  const customerModule: any = container.resolve(Modules.CUSTOMER)

  // Returning provider user → their Customer.
  const [existingMethod] = await oauth.listSignInMethods(
    { provider, provider_user_id: identity.providerUserId },
    { take: 1 }
  )
  if (existingMethod) {
    const customer = await customerModule.retrieveCustomer(
      existingMethod.customer_id
    )
    if (identity.email) {
      await markEmailVerified(container, {
        customerId: customer.id,
        email: identity.email,
      })
      await attachGuestOrders(container, {
        customerId: customer.id,
        email: identity.email,
      })
    }
    return {
      token: mintCustomerToken(container, customer.id),
      customerId: customer.id,
      cabinetOpen: cabinetOpen(customer),
    }
  }

  // First time for this provider identity.
  let customerId: string
  let hasEmail = false

  if (identity.email) {
    hasEmail = true
    const [registered] = await customerModule.listCustomers(
      { email: identity.email, has_account: true },
      { take: 1 }
    )

    if (registered) {
      const isVerified = Boolean(registered.metadata?.email_verified)
      if (isVerified) {
        // Same verified owner — attach the provider to them.
        customerId = registered.id
      } else {
        // Unverified password registrant: burn it (release the address and the
        // password identity) and hand the address to a fresh verified Customer.
        await customerModule.updateCustomers(registered.id, {
          email: null,
          metadata: {
            ...(registered.metadata ?? {}),
            email_verified: false,
            burned_email: identity.email,
          },
        })
        await burnPasswordIdentity(container, identity.email)
        const created = await customerModule.createCustomers({
          email: identity.email,
          has_account: true,
        })
        customerId = created.id
      }
    } else {
      const created = await customerModule.createCustomers({
        email: identity.email,
        has_account: true,
      })
      customerId = created.id
    }

    await markEmailVerified(container, {
      customerId,
      email: identity.email,
    })
    await attachGuestOrders(container, {
      customerId,
      email: identity.email,
    })
  } else {
    // No email from the provider (VK). Cabinet stays closed until one is added.
    const created = await customerModule.createCustomers({ has_account: true })
    customerId = created.id
  }

  await oauth.createSignInMethods({
    customer_id: customerId,
    provider,
    provider_user_id: identity.providerUserId,
  })

  return {
    token: mintCustomerToken(container, customerId),
    customerId,
    cabinetOpen: hasEmail,
  }
}

/**
 * Bind a provider to the signed-in Customer. Fails if that provider identity is
 * already on another Customer (two Customers are never merged).
 */
export async function bindProvider(
  container: MedusaContainer,
  customerId: string,
  provider: OAuthProvider,
  code: string
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const identity = await resolveProviderIdentity(provider, code)
  const oauth: any = container.resolve(CUSTOMER_OAUTH_MODULE)

  const [existing] = await oauth.listSignInMethods(
    { provider, provider_user_id: identity.providerUserId },
    { take: 1 }
  )
  if (existing) {
    if (existing.customer_id === customerId) return { ok: true }
    return {
      ok: false,
      status: 409,
      message: "That provider account is already linked to another customer",
    }
  }

  await oauth.createSignInMethods({
    customer_id: customerId,
    provider,
    provider_user_id: identity.providerUserId,
  })
  return { ok: true }
}

export async function listMethods(
  container: MedusaContainer,
  customerId: string
): Promise<{ password: boolean; yandex: boolean; vk: boolean }> {
  const oauth: any = container.resolve(CUSTOMER_OAUTH_MODULE)
  const customerModule: any = container.resolve(Modules.CUSTOMER)
  const customer = await customerModule.retrieveCustomer(customerId)
  const rows = await oauth.listSignInMethods({ customer_id: customerId })
  return {
    password: await customerHasPassword(container, customer.email),
    yandex: rows.some((r: any) => r.provider === "yandex"),
    vk: rows.some((r: any) => r.provider === "vk"),
  }
}

/** Unbind a provider — refused when it is the Customer's only Sign-in method. */
export async function unbindProvider(
  container: MedusaContainer,
  customerId: string,
  provider: OAuthProvider
): Promise<{ ok: true } | { ok: false; status: number; message: string }> {
  const oauth: any = container.resolve(CUSTOMER_OAUTH_MODULE)
  const methods = await listMethods(container, customerId)
  const total =
    (methods.password ? 1 : 0) +
    (methods.yandex ? 1 : 0) +
    (methods.vk ? 1 : 0)
  if (total <= 1) {
    return {
      ok: false,
      status: 400,
      message: "At least one sign-in method must remain",
    }
  }

  const rows = await oauth.listSignInMethods({ customer_id: customerId, provider })
  if (!rows.length) {
    return { ok: false, status: 404, message: "Method not connected" }
  }
  await oauth.deleteSignInMethods(rows.map((r: any) => r.id))
  return { ok: true }
}
