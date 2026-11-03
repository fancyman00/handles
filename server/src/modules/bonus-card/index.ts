import { Module } from "@medusajs/framework/utils"
import BonusCardService from "./service"

export const BONUS_CARD_MODULE = "bonus_card"

export default Module(BONUS_CARD_MODULE, {
  service: BonusCardService,
})
