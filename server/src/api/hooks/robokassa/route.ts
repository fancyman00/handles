import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  BigNumber,
  ContainerRegistrationKeys,
  Modules,
  PaymentWebhookEvents,
} from "@medusajs/framework/utils"
import {
  ROBOKASSA_PROVIDER_ID,
  robokassaOptionsFromEnv,
} from "../../../modules/robokassa-payment/config"
import { settleOrderSession } from "../../../modules/robokassa-payment/order-payment"
import { isGenuineCallback } from "../../../modules/robokassa-payment/service"
import { stringRecord, stringValue, valueOf } from "../../../modules/robokassa-payment/signature"

async function handle(req: MedusaRequest, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const values = stringRecord(req.method === "GET" ? req.query : req.body)
  const invId = stringValue(valueOf(values, "InvId"))
  const sessionId = stringValue(valueOf(values, "Shp_session"))

  if (!isGenuineCallback(robokassaOptionsFromEnv(), values)) {
    logger.warn(`Robokassa callback rejected: bad signature (InvId=${invId || "-"})`)
    return res.status(400).type("text/plain").send("ERROR: signature")
  }

  const paymentModule = req.scope.resolve(Modules.PAYMENT)
  const session = await paymentModule
    .retrievePaymentSession(sessionId, {
      select: ["id", "provider_id", "amount", "currency_code", "data", "status"],
    })
    .catch(() => null)
  if (!session || session.provider_id !== ROBOKASSA_PROVIDER_ID) {
    logger.warn(`Robokassa callback for unknown session ${sessionId || "-"}`)
    return res.status(404).type("text/plain").send("ERROR: unknown invoice")
  }

  const expected = new BigNumber(session.amount).numeric.toFixed(2)
  const received = Number(valueOf(values, "OutSum")).toFixed(2)
  const storedInvId = stringValue((session.data as Record<string, unknown> | undefined)?.robokassa_invoice_id)
  if (received !== expected || invId !== storedInvId || session.currency_code.toUpperCase() !== "RUB") {
    logger.error(
      `Robokassa callback mismatch for ${sessionId}: got ${received}/${invId}, expected ${expected}/${storedInvId}`
    )
    return res.status(400).type("text/plain").send("ERROR: invoice")
  }

  const callback = Object.fromEntries(
    Object.entries(values).filter(([key]) => key.toLowerCase() !== "signaturevalue")
  )
  await paymentModule.updatePaymentSession({
    id: session.id,
    amount: session.amount,
    currency_code: session.currency_code,
    data: {
      ...(session.data ?? {}),
      robokassa_state: "COMPLETE",
      robokassa_callback: callback,
    },
  })
  logger.info(`Robokassa callback: session ${sessionId} paid`)

  // An Order paid after placing has no cart to complete: settle it now.
  const settled = await settleOrderSession(req.scope, session.id)
  if (settled) {
    logger.info(
      `Robokassa callback: order ${settled.orderId} paid (payment ${settled.paymentId}${
        settled.already ? ", already captured" : ""
      })`
    )
    return res.type("text/plain").send(`OK${invId}`)
  }

  const eventBus = req.scope.resolve(Modules.EVENT_BUS)
  const paymentOptions = (paymentModule as { options?: Record<string, number> }).options ?? {}
  await eventBus.emit(
    {
      name: PaymentWebhookEvents.WebhookReceived,
      data: {
        provider: ROBOKASSA_PROVIDER_ID.replace(/^pp_/, ""),
        payload: { data: values, rawData: req.rawBody, headers: req.headers },
      },
    },
    {
      delay: paymentOptions.webhook_delay ?? 2000,
      attempts: paymentOptions.webhook_retries ?? 3,
    }
  )

  return res.type("text/plain").send(`OK${invId}`)
}

export const GET = handle
export const POST = handle
