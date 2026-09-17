import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  BigNumber,
  ContainerRegistrationKeys,
  Modules,
  PaymentWebhookEvents,
} from "@medusajs/framework/utils"
import {
  MODULBANK_PROVIDER_ID,
  modulbankOptionsFromEnv,
} from "../../../modules/modulbank-payment/config"
import { isGenuineCallback } from "../../../modules/modulbank-payment/service"
import { stringRecord } from "../../../modules/modulbank-payment/signature"

/**
 * Modulbank posts the payment result here (form-encoded). Medusa's generic
 * `/hooks/payment/:provider` cannot keep the bank's transaction id, which the
 * refund API needs, so this route first writes the verdict into the payment
 * session and only then hands the event to Medusa's usual webhook pipeline,
 * which authorizes the session and turns the cart into an Order — even if the
 * buyer never came back from the bank page.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const logger = req.scope.resolve(ContainerRegistrationKeys.LOGGER)
  const options = modulbankOptionsFromEnv()
  const values = stringRecord(req.body)

  if (!isGenuineCallback(options, values)) {
    logger.warn(`Modulbank callback rejected: bad signature or merchant (order_id=${values.order_id ?? "-"})`)
    return res.status(400).type("text/plain").send("ERROR: signature")
  }

  const sessionId = values.order_id
  const paymentModule = req.scope.resolve(Modules.PAYMENT)
  const session = await paymentModule
    .retrievePaymentSession(sessionId, {
      select: ["id", "provider_id", "amount", "currency_code", "data", "status"],
    })
    .catch(() => null)
  if (!session || session.provider_id !== MODULBANK_PROVIDER_ID) {
    logger.warn(`Modulbank callback for unknown session ${sessionId}`)
    // 200: the bank must not keep retrying something we can never match.
    return res.type("text/plain").send("ERROR: unknown order")
  }

  const expected = new BigNumber(session.amount).numeric.toFixed(2)
  const received = Number(values.amount).toFixed(2)
  if (values.state === "COMPLETE" && (received !== expected || values.currency !== "RUB")) {
    logger.error(
      `Modulbank callback amount mismatch for ${sessionId}: got ${received} ${values.currency}, expected ${expected} RUB`
    )
    return res.type("text/plain").send("ERROR: amount")
  }

  const { signature: _signature, ...callback } = values
  await paymentModule.updatePaymentSession({
    id: session.id,
    amount: session.amount,
    currency_code: session.currency_code,
    data: {
      ...(session.data ?? {}),
      modulbank_state: values.state,
      modulbank_transaction_id: values.transaction_id || values.id || "",
      modulbank_callback: callback,
    },
  })
  logger.info(`Modulbank callback: session ${sessionId} → ${values.state}`)

  const eventBus = req.scope.resolve(Modules.EVENT_BUS)
  const paymentOptions = (paymentModule as { options?: Record<string, number> }).options ?? {}
  await eventBus.emit(
    {
      name: PaymentWebhookEvents.WebhookReceived,
      data: {
        // The payment module prepends `pp_` itself.
        provider: MODULBANK_PROVIDER_ID.replace(/^pp_/, ""),
        payload: { data: values, rawData: req.rawBody, headers: req.headers },
      },
    },
    {
      delay: paymentOptions.webhook_delay ?? 2000,
      attempts: paymentOptions.webhook_retries ?? 3,
    }
  )

  res.type("text/plain").send(`OK${sessionId}`)
}
