import { Module } from "@medusajs/framework/utils"
import SavedPickupPointService from "./service"

export const SAVED_PICKUP_POINT_MODULE = "saved_pickup_point"

export default Module(SAVED_PICKUP_POINT_MODULE, {
  service: SavedPickupPointService,
})
