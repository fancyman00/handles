import { MedusaService } from "@medusajs/framework/utils"
import { SavedPickupPoint } from "./models/saved-pickup-point"

class SavedPickupPointService extends MedusaService({
  SavedPickupPoint,
}) {}

export default SavedPickupPointService
