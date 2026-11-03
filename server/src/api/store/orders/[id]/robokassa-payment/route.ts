import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import {
  orderPaymentState,
  startOrderPayment,
} from "../../../../../modules/robokassa-payment/order-payment"

/**
 * The Order id in the link is the access token, as for the order page:
 * anyone holding it can see whether the Order is paid and pay it — nothing else.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const state = await orderPaymentState(req.scope, req.params.id)
  if (!state) return res.status(404).json({ message: "Заказ не найден." })
  return res.json({ order: state })
}

/** Start paying the Order on Robokassa (card or SBP QR); returns the signed form. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    return res.json(await startOrderPayment(req.scope, req.params.id))
  } catch (error) {
    if (MedusaError.isMedusaError(error)) {
      const status = (error as MedusaError).type === MedusaError.Types.NOT_FOUND ? 404 : 400
      return res.status(status).json({ message: (error as Error).message })
    }
    throw error
  }
}
