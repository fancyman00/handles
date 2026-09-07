import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  bindProvider,
  unbindProvider,
  type OAuthProvider,
} from "../../../../../../modules/customer-oauth/lib"

const PROVIDERS = new Set(["yandex", "vk"])

/** Bind a provider to the signed-in Customer (POST) with a fresh provider code. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }
  const provider = req.params.provider as OAuthProvider
  if (!PROVIDERS.has(provider)) {
    return res.status(404).json({ message: "Unknown provider" })
  }
  const code = (req.body as { code?: string })?.code
  if (!code) {
    return res.status(400).json({ message: "Missing code" })
  }

  const result = await bindProvider(req.scope, customerId, provider, code)
  if (!result.ok) {
    return res.status(result.status).json({ message: result.message })
  }
  return res.json({ ok: true })
}

/** Unbind a provider — refused when it is the only remaining Sign-in method. */
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }
  const provider = req.params.provider as OAuthProvider
  if (!PROVIDERS.has(provider)) {
    return res.status(404).json({ message: "Unknown provider" })
  }

  const result = await unbindProvider(req.scope, customerId, provider)
  if (!result.ok) {
    return res.status(result.status).json({ message: result.message })
  }
  return res.json({ ok: true })
}
