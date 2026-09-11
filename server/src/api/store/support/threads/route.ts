import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  openThread,
  publicMessage,
  publicThread,
} from "../../../../modules/support-chat/lib"

/**
 * Open a question thread. Deliberately unauthenticated — the widget sits on
 * every page and a visitor asks before they ever sign in. The response carries
 * `visitor_key` once; the browser keeps it and every later call presents it.
 */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const body = (req.body ?? {}) as Record<string, unknown>

  const result = await openThread(req.scope, {
    body: String(body.message ?? ""),
    email: body.email as string | null,
    name: body.name as string | null,
    // A signed-in Customer is stamped on the thread, so the Seller sees the
    // question next to that Customer's Orders instead of an anonymous visitor.
    customerId: req.auth_context?.actor_id ?? null,
    pageUrl: body.page_url as string | null,
    locale: body.locale as string | null,
    ip: req.ip,
    captchaToken: body.captcha_token as string | null,
  })

  if (!result.ok) {
    return res.status(result.status).json({ message: result.reason })
  }

  return res.json({
    thread: publicThread(result.thread),
    visitor_key: result.thread.visitor_key,
    messages: [publicMessage(result.message)],
  })
}
