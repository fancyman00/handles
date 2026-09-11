import { model } from "@medusajs/framework/utils"

/**
 * One question thread between a visitor and the Seller. Any visitor may open
 * one — there is no sign-in behind it — so the thread is addressed by its id
 * plus `visitor_key`, a secret the widget keeps in the browser. A signed-in
 * Customer additionally stamps `customer_id`, which is what later lets the
 * Seller read the thread next to that Customer's Orders.
 *
 * `email` is optional: without it the answer only reaches the visitor while the
 * widget is open (it polls); with it the reply is also mailed.
 */
export const SupportThread = model
  .define("support_thread", {
    id: model.id().primaryKey(),
    visitor_key: model.text(),
    customer_id: model.text().nullable(),
    email: model.text().nullable(),
    name: model.text().nullable(),
    subject: model.text(),
    status: model.enum(["open", "answered", "closed"]).default("open"),
    // Inbox badges. Kept as flags rather than counted per read: the inbox lists
    // hundreds of threads and must not fan out into per-thread message counts.
    seller_unread: model.boolean().default(true),
    visitor_unread: model.boolean().default(false),
    last_message_at: model.dateTime(),
    page_url: model.text().nullable(),
    locale: model.text().nullable(),
    // Salted hash, never the address itself: it exists only to cap how many
    // threads one visitor can open per hour.
    ip_hash: model.text().nullable(),
  })
  .indexes([
    { on: ["visitor_key"], unique: true },
    { on: ["status", "last_message_at"] },
    { on: ["customer_id"] },
  ])
