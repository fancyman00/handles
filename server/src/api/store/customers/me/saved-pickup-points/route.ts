import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { SAVED_PICKUP_POINT_MODULE } from "../../../../../modules/saved-pickup-point"
import {
  isPickupCarrier,
  upsertSavedPickupPoint,
} from "../../../../../modules/saved-pickup-point/lib"

/**
 * The Cabinet — and SavedPickupPoints with it — stays closed until the Customer
 * has an email (a VK sign-in that returned none must supply one first, #7).
 */
async function requireEmail(
  req: AuthenticatedMedusaRequest,
  customerId: string
): Promise<boolean> {
  const customerModule = req.scope.resolve(Modules.CUSTOMER)
  const customer = await customerModule.retrieveCustomer(customerId)
  return Boolean(customer.email)
}

/** List the signed-in Customer's SavedPickupPoints, newest-used first. */
export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }
  if (!(await requireEmail(req, customerId))) {
    return res.status(403).json({ message: "Add an email to use the Cabinet" })
  }

  const service: any = req.scope.resolve(SAVED_PICKUP_POINT_MODULE)
  const carrier = (req.query.carrier as string | undefined)?.toLowerCase()

  const filters: Record<string, unknown> = { customer_id: customerId }
  if (carrier && isPickupCarrier(carrier)) {
    filters.carrier = carrier
  }

  const points = await service.listSavedPickupPoints(filters, {
    order: { last_used_at: "DESC" },
  })

  return res.json({ saved_pickup_points: points })
}

/** Save (upsert) a pickup point for the signed-in Customer. */
export async function POST(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context?.actor_id
  if (!customerId) {
    return res.status(401).json({ message: "Not authenticated as a customer" })
  }
  if (!(await requireEmail(req, customerId))) {
    return res.status(403).json({ message: "Add an email to use the Cabinet" })
  }

  const body = (req.body ?? {}) as Record<string, unknown>
  if (!isPickupCarrier(body.carrier)) {
    // Warehouse pickup and courier Address are never saved.
    return res
      .status(400)
      .json({ message: "Unsupported carrier for a saved pickup point" })
  }
  if (!body.name || !body.address || !body.city) {
    return res.status(400).json({ message: "Missing pickup point fields" })
  }

  const point = await upsertSavedPickupPoint(req.scope, customerId, {
    carrier: body.carrier,
    external_id: (body.external_id as string | null) ?? null,
    name: String(body.name),
    address: String(body.address),
    city: String(body.city),
    postal_code: (body.postal_code as string | null) ?? null,
    latitude: body.latitude == null ? null : Number(body.latitude),
    longitude: body.longitude == null ? null : Number(body.longitude),
  })

  return res.json({ saved_pickup_point: point })
}
