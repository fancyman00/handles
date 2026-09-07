import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { SAVED_PICKUP_POINT_MODULE } from "../../../../../../modules/saved-pickup-point"

/** Delete one of the signed-in Customer's SavedPickupPoints (owner-scoped). */
export async function DELETE(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }

  const service: any = req.scope.resolve(SAVED_PICKUP_POINT_MODULE)
  const [point] = await service.listSavedPickupPoints(
    { id: req.params.id, customer_id: customerId },
    { take: 1 }
  )
  if (!point) {
    return res.status(404).json({ message: "Not found" })
  }

  await service.deleteSavedPickupPoints(point.id)
  return res.json({ id: point.id, deleted: true })
}
