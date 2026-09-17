export type ModulbankPaymentOptions = {
  /** Hosted payment page the browser posts the signed form to. */
  paymentUrl: string
  /** REST base for refunds and status checks. */
  apiUrl: string
  merchant: string
  secretKey: string
  /** Test transactions carry `testing=1`; a real callback for a test shop is rejected and vice versa. */
  testMode: boolean
  storefrontUrl: string
  backendUrl: string
  timeoutMs: number
  receipt: {
    sno: string
    vat: string
    paymentObject: string
    paymentMethod: string
  }
}

/** Identifier of the provider inside the payment module → `pp_modulbank_modulbank`. */
export const MODULBANK_PROVIDER_ID = "pp_modulbank_modulbank"

/** Path (on the backend) the bank posts the payment result to. */
export const MODULBANK_CALLBACK_PATH = "/hooks/modulbank"

/**
 * Both medusa-config (provider registration) and the callback route read the
 * same env, so the two never disagree on merchant or secret.
 */
export function modulbankOptionsFromEnv(env: NodeJS.ProcessEnv = process.env): ModulbankPaymentOptions {
  return {
    paymentUrl: env.MODULBANK_PAYMENT_URL?.trim() || "https://pay.modulbank.ru/pay",
    apiUrl: env.MODULBANK_API_URL?.trim() || "https://pay.modulbank.ru/api/v1",
    merchant: env.MODULBANK_MERCHANT?.trim() ?? "",
    secretKey: env.MODULBANK_SECRET_KEY?.trim() ?? "",
    testMode: env.MODULBANK_TEST_MODE?.trim().toLowerCase() === "true",
    storefrontUrl: env.STOREFRONT_URL?.trim() || "http://localhost:3000",
    backendUrl: env.MEDUSA_BACKEND_URL?.trim() || "http://localhost:9000",
    timeoutMs: Number(env.MODULBANK_TIMEOUT_MS || 10000),
    receipt: {
      sno: env.MODULBANK_SNO?.trim() || "usn_income",
      vat: env.MODULBANK_VAT?.trim() || "none",
      paymentObject: env.MODULBANK_PAYMENT_OBJECT?.trim() || "commodity",
      paymentMethod: env.MODULBANK_PAYMENT_METHOD?.trim() || "full_prepayment",
    },
  }
}

export function modulbankConfigured(env: NodeJS.ProcessEnv = process.env) {
  return Boolean(env.MODULBANK_MERCHANT?.trim() && env.MODULBANK_SECRET_KEY?.trim())
}
