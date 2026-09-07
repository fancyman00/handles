import type {
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  signInWithProvider,
  type OAuthProvider,
} from "../../../../../modules/customer-oauth/lib"

const PROVIDERS = new Set(["yandex", "vk"])

/**
 * Provider sign-in callback (public). Exchanges the provider `code` for a
 * Customer session token, creating/attaching the Customer and marking a
 * returned email as Verified. Mirrors the Yandex ID / VK ID callback shape; in
 * CI a test provider drives the same endpoint.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const provider = req.params.provider as OAuthProvider
  if (!PROVIDERS.has(provider)) {
    return res.status(404).json({ message: "Unknown provider" })
  }

  const code =
    (req.body as { code?: string })?.code ??
    (req.query.code as string | undefined)
  if (!code) {
    return res.status(400).json({ message: "Missing code" })
  }

  try {
    const result = await signInWithProvider(req.scope, provider, code)
    return res.json({
      token: result.token,
      customer_id: result.customerId,
      cabinet_open: result.cabinetOpen,
    })
  } catch (e) {
    return res
      .status(401)
      .json({ message: e instanceof Error ? e.message : "Sign-in failed" })
  }
}
