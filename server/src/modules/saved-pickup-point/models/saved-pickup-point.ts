import { model } from "@medusajs/framework/utils"

/**
 * A Carrier pickup location a Customer chose to reuse. Belongs to one Customer
 * and one Carrier (Ozon, Yandex, Wildberries — never warehouse pickup or a
 * courier Address). Dedup is by carrier + external_id, or carrier + city +
 * address for Wildberries (which has no id). `last_used_at` drives the
 * next-checkout default for that Carrier.
 */
export const SavedPickupPoint = model
  .define("saved_pickup_point", {
    id: model.id().primaryKey(),
    customer_id: model.text(),
    carrier: model.enum(["ozon", "yandex", "wb"]),
    external_id: model.text().nullable(),
    name: model.text(),
    address: model.text(),
    city: model.text(),
    postal_code: model.text().nullable(),
    latitude: model.float().nullable(),
    longitude: model.float().nullable(),
    last_used_at: model.dateTime(),
  })
  .indexes([
    { on: ["customer_id", "carrier"] },
  ])
