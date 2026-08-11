import { Modules, defineConfig } from "@medusajs/framework/utils"

const STORE_CORS = process.env.STORE_CORS || "http://localhost:3000"
const ADMIN_CORS = process.env.ADMIN_CORS || "http://localhost:7001,http://localhost:9000"
const AUTH_CORS =
  process.env.AUTH_CORS || "http://localhost:3000,http://localhost:7001,http://localhost:9000"
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const STOREFRONT_URL = process.env.STOREFRONT_URL || "http://localhost:3000"

/** Explicit true/false wins; otherwise enable when required credentials are present. */
function enabledOrAuto(flag: string | undefined, hasCredentials: boolean) {
  if (flag === "true") return true
  if (flag === "false") return false
  return hasCredentials
}

const yandexPayEnabled = enabledOrAuto(
  process.env.YANDEX_PAY_ENABLED,
  Boolean(process.env.YANDEX_PAY_API_KEY?.trim())
)
const yandexDeliveryEnabled = enabledOrAuto(
  process.env.YANDEX_DELIVERY_ENABLED,
  Boolean(process.env.YANDEX_DELIVERY_TOKEN?.trim())
)
const ozonDeliveryEnabled = enabledOrAuto(
  process.env.OZON_DELIVERY_ENABLED,
  Boolean(process.env.OZON_CLIENT_ID?.trim() && process.env.OZON_API_KEY?.trim())
)

const databaseUrl = process.env.DATABASE_URL ?? ""
const disableDbSsl =
  process.env.PGSSLMODE === "disable" ||
  /\bssl_?mode=disable\b/i.test(databaseUrl)

export default defineConfig({
  projectConfig: {
    databaseUrl: process.env.DATABASE_URL,
    redisUrl: process.env.REDIS_URL,
    ...(disableDbSsl
      ? {
          databaseDriverOptions: {
            ssl: false,
          },
        }
      : {}),
    http: {
      storeCors: STORE_CORS,
      adminCors: ADMIN_CORS,
      authCors: AUTH_CORS,
      jwtSecret: process.env.JWT_SECRET || "development-jwt-secret-change-me",
      cookieSecret: process.env.COOKIE_SECRET || "development-cookie-secret-change-me",
    },
  },
  admin: {
    disable: false,
    path: "/app",
    backendUrl: MEDUSA_BACKEND_URL,
    storefrontUrl: STOREFRONT_URL,
  },
  modules: [
    {
      resolve: "@medusajs/medusa/fulfillment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/fulfillment-manual",
            id: "manual",
          },
          ...(ozonDeliveryEnabled
            ? [
                {
                  resolve: "./src/modules/ozon-fulfillment",
                  id: "ozon",
                  options: {
                    apiUrl: process.env.OZON_DELIVERY_API_URL || "https://api-seller.ozon.ru",
                    clientId: process.env.OZON_CLIENT_ID,
                    apiKey: process.env.OZON_API_KEY,
                    timeoutMs: Number(process.env.OZON_DELIVERY_TIMEOUT_MS || 10000),
                  },
                },
              ]
            : []),
          ...(yandexDeliveryEnabled
            ? [
                {
                  resolve: "./src/modules/yandex-fulfillment",
                  id: "yandex",
                  options: {
                    apiUrl:
                      process.env.YANDEX_DELIVERY_API_URL ||
                      "https://b2b-authproxy.taxi.yandex.net",
                    token: process.env.YANDEX_DELIVERY_TOKEN,
                    stationId: process.env.YANDEX_DELIVERY_STATION_ID,
                    merchantId: process.env.YANDEX_DELIVERY_MERCHANT_ID,
                    timeoutMs: Number(process.env.YANDEX_DELIVERY_TIMEOUT_MS || 10000),
                    defaultWeightGrams: Number(process.env.DELIVERY_DEFAULT_WEIGHT_GRAMS || 1000),
                    defaultLengthCm: Number(process.env.DELIVERY_DEFAULT_LENGTH_CM || 30),
                    defaultWidthCm: Number(process.env.DELIVERY_DEFAULT_WIDTH_CM || 20),
                    defaultHeightCm: Number(process.env.DELIVERY_DEFAULT_HEIGHT_CM || 10),
                  },
                },
              ]
            : []),
        ],
      },
    },
    ...(yandexPayEnabled
      ? [
          {
            resolve: "@medusajs/medusa/payment",
            options: {
              providers: [
                {
                  resolve: "./src/modules/yandex-pay-payment",
                  id: "yandex-pay",
                  options: {
                    apiUrl:
                      process.env.YANDEX_PAY_API_URL ||
                      "https://sandbox.pay.yandex.ru",
                    apiKey: process.env.YANDEX_PAY_API_KEY,
                    storefrontUrl: STOREFRONT_URL,
                    availablePaymentMethods: (
                      process.env.YANDEX_PAY_METHODS || "CARD"
                    ).split(",").map((method) => method.trim()).filter(Boolean),
                    timeoutMs: Number(process.env.YANDEX_PAY_TIMEOUT_MS || 10000),
                    taxCode: process.env.YANDEX_PAY_TAX_CODE
                      ? Number(process.env.YANDEX_PAY_TAX_CODE)
                      : undefined,
                  },
                },
              ],
            },
          },
        ]
      : []),
    {
      resolve: "@medusajs/medusa/file",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/file-local",
            id: "local",
            options: {
              upload_dir: "static/uploads",
              backend_url: `${MEDUSA_BACKEND_URL}/static/uploads`,
            },
          },
        ],
      },
    },
  ],
})
