import { model } from "@medusajs/framework/utils"

/**
 * One printed insert card: a unique code that opens exactly one bonus, chosen
 * by its holder — 5% off one Order, a permanent 3% privilege, or delivery at
 * LONSO's expense. `chosen` holds the bonus on a cart until an Order is placed
 * with it (the holder may still switch); `used` is final.
 */
export const BonusCode = model
  .define("bonus_code", {
    id: model.id().primaryKey(),
    code: model.text().unique(),
    batch: model.text(),
    status: model.enum(["new", "chosen", "used"]).default("new"),
    bonus: model.enum(["discount5", "privilege3", "free_delivery"]).nullable(),
    /** One-order discount, %; null on codes made before it existed = 5. */
    percent: model.number().nullable(),
    cart_id: model.text().nullable(),
    customer_id: model.text().nullable(),
    order_id: model.text().nullable(),
    used_at: model.dateTime().nullable(),
  })
  .indexes([{ on: ["batch"] }, { on: ["cart_id"] }])
