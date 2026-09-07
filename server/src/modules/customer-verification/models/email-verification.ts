import { model } from "@medusajs/framework/utils"

/**
 * A pending proof-of-inbox for a Customer: either confirming their current
 * email ("verify") or a requested new address ("change"). Consumed once used.
 */
export const EmailVerification = model.define("email_verification", {
  id: model.id().primaryKey(),
  customer_id: model.text().index(),
  email: model.text(),
  kind: model.enum(["verify", "change"]).default("verify"),
  token: model.text().unique(),
  expires_at: model.dateTime(),
  consumed_at: model.dateTime().nullable(),
})
