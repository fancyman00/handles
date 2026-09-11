import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SUPPORT_CHAT_MODULE } from "../../../../modules/support-chat"
import { publicThread } from "../../../../modules/support-chat/lib"

/**
 * The Seller's inbox: threads newest-first, optionally narrowed to a status.
 * Unanswered ones carry `seller_unread`, which is what the badge counts.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service: any = req.scope.resolve(SUPPORT_CHAT_MODULE)

  const status = req.query.status as string | undefined
  const limit = Math.min(Number(req.query.limit ?? 50) || 50, 200)
  const offset = Number(req.query.offset ?? 0) || 0

  const filters: Record<string, unknown> = {}
  if (status && ["open", "answered", "closed"].includes(status)) {
    filters.status = status
  }

  const [threads, count] = await service.listAndCountSupportThreads(filters, {
    order: { last_message_at: "DESC" },
    take: limit,
    skip: offset,
  })

  const unread = await service.listSupportThreads({ seller_unread: true })

  return res.json({
    threads: threads.map((thread: any) => ({
      ...publicThread(thread),
      customer_id: thread.customer_id,
      seller_unread: thread.seller_unread,
      page_url: thread.page_url,
      created_at: thread.created_at,
    })),
    count,
    unread_count: unread.length,
  })
}
