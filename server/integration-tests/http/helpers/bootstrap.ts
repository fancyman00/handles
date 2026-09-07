import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

export type StoreContext = {
  publishableKey: string
  salesChannelId: string
  regionId: string
  headers: Record<string, string>
  adminHeaders: Record<string, string>
}

/**
 * Register the bootstrap admin User and return an admin token.
 *
 * The first admin cannot be created purely over HTTP (POST /admin/users needs
 * an existing admin actor), so we register the auth identity over HTTP, create
 * the User record via the module service, then stamp the identity's
 * app_metadata so a subsequent login mints a token that carries the actor.
 */
export async function createAdminToken(
  api: any,
  container: MedusaContainer
): Promise<string> {
  const email = `admin-${Date.now()}-${Math.random()
    .toString(36)
    .slice(2)}@medusa.local`
  const password = "supersecret"

  await api.post("/auth/user/emailpass/register", { email, password })

  const userModule: any = container.resolve(Modules.USER)
  const authModule: any = container.resolve(Modules.AUTH)

  const user = await userModule.createUsers({
    email,
    first_name: "Test",
    last_name: "Admin",
  })

  const [identity] = await authModule.listAuthIdentities({
    provider_identities: { entity_id: email },
  })
  await authModule.updateAuthIdentities({
    id: identity.id,
    app_metadata: { user_id: user.id },
  })

  const login = await api.post("/auth/user/emailpass", { email, password })
  return login.data.token
}

/**
 * Seed the minimum a /store request needs — a sales channel, a publishable key
 * bound to it, and a RUB region — over the admin HTTP API (whose workflows run
 * server-side and behave correctly). Returns the publishable-key headers every
 * store call must carry, plus admin headers for further seeding.
 */
export async function seedStoreContext(
  api: any,
  container: MedusaContainer
): Promise<StoreContext> {
  const adminToken = await createAdminToken(api, container)
  const adminHeaders = { authorization: `Bearer ${adminToken}` }

  // The store must list RUB as its default currency.
  const storeModule: any = container.resolve(Modules.STORE)
  const [store] = await storeModule.listStores({}, { take: 1 })
  if (store) {
    await storeModule.updateStores(store.id, {
      supported_currencies: [
        { currency_code: "rub", is_default: true },
        { currency_code: "usd" },
      ],
    })
  }

  const salesChannelId = (
    await api.post(
      "/admin/sales-channels",
      { name: `Handles Test ${Date.now()}` },
      { headers: adminHeaders }
    )
  ).data.sales_channel.id

  const apiKey = (
    await api.post(
      "/admin/api-keys",
      { title: `Test PK ${Date.now()}`, type: "publishable" },
      { headers: adminHeaders }
    )
  ).data.api_key
  const publishableKey = apiKey.token

  await api.post(
    `/admin/api-keys/${apiKey.id}/sales-channels`,
    { add: [salesChannelId] },
    { headers: adminHeaders }
  )

  const regionId = (
    await api.post(
      "/admin/regions",
      {
        name: `Russia ${Date.now()}`,
        currency_code: "rub",
        countries: ["ru"],
        payment_providers: ["pp_system_default"],
      },
      { headers: adminHeaders }
    )
  ).data.region.id

  return {
    publishableKey,
    salesChannelId,
    regionId,
    headers: { "x-publishable-api-key": publishableKey },
    adminHeaders,
  }
}

export function authHeaders(
  ctx: StoreContext,
  token: string
): Record<string, string> {
  return { ...ctx.headers, authorization: `Bearer ${token}` }
}
