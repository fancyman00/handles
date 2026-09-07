import { model } from "@medusajs/framework/utils"

/**
 * A provider Sign-in method (Yandex or VK) attached to one Customer. Password
 * is tracked separately (via the emailpass auth identity), so this table holds
 * only the OAuth providers. `provider_user_id` is the stable id the provider
 * returns; it is unique per provider so one provider account can belong to only
 * one Customer.
 */
export const SignInMethod = model
  .define("customer_sign_in_method", {
    id: model.id().primaryKey(),
    customer_id: model.text().index(),
    provider: model.enum(["yandex", "vk"]),
    provider_user_id: model.text(),
  })
  .indexes([
    { on: ["provider", "provider_user_id"], unique: true },
  ])
