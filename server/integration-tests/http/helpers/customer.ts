import { StoreContext, authHeaders } from "./bootstrap"

let counter = 0
export function uniqueEmail(prefix = "cust"): string {
  counter += 1
  return `${prefix}-${Date.now()}-${counter}-${Math.random()
    .toString(36)
    .slice(2, 8)}@example.com`
}

export type RegisteredCustomer = {
  email: string
  password: string
  customerId: string
  /** A fresh token that carries actor_id — use this for /store/customers/me. */
  token: string
}

/**
 * The full password onboarding a storefront performs: register an auth
 * identity, create the Customer, then re-authenticate so the returned token
 * carries the customer actor_id (the registration token does not).
 */
export async function registerCustomer(
  api: any,
  ctx: StoreContext,
  overrides: { email?: string; password?: string; first_name?: string; last_name?: string } = {}
): Promise<RegisteredCustomer> {
  const email = overrides.email ?? uniqueEmail()
  const password = overrides.password ?? "supersecret"

  const registrationToken = (
    await api.post("/auth/customer/emailpass/register", { email, password })
  ).data.token

  const created = await api.post(
    "/store/customers",
    {
      email,
      first_name: overrides.first_name ?? "Test",
      last_name: overrides.last_name ?? "Customer",
    },
    { headers: authHeaders(ctx, registrationToken) }
  )

  const token = await loginCustomer(api, email, password)

  return { email, password, customerId: created.data.customer.id, token }
}

export async function loginCustomer(
  api: any,
  email: string,
  password: string
): Promise<string> {
  const res = await api.post("/auth/customer/emailpass", { email, password })
  return res.data.token
}
