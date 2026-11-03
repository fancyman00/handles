import { MedusaService } from "@medusajs/framework/utils"
import { BonusCode } from "./models/bonus-code"

class BonusCardService extends MedusaService({
  BonusCode,
}) {}

export default BonusCardService
