import { Modules, defineConfig } from "@medusajs/framework/utils"
import {
  modulbankConfigured,
  modulbankOptionsFromEnv,
} from "./src/modules/modulbank-payment/config"

const STORE_CORS = process.env.STORE_CORS || "http://localhost:3000"
const ADMIN_CORS = process.env.ADMIN_CORS || "http://localhost:7001,http://localhost:9000"
const AUTH_CORS =
  process.env.AUTH_CORS || "http://localhost:3000,http://localhost:7001,http://localhost:9000"
const MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const STOREFRONT_URL = process.env.STOREFRONT_URL || "http://localhost:3000"

const DRAFT_ORDER_RU: Record<string, string> = {
  Drafts: "Черновики",
  "Draft Orders": "Черновики заказов",
  "Are you sure?": "Вы уверены?",
  "You are about to convert this draft order to an order. This action cannot be undone.":
    "Черновик будет преобразован в заказ. Это действие нельзя отменить.",
  Created: "Создан",
  Customer: "Клиент",
  Date: "Дата",
  "Display ID": "Номер",
  Product: "Товар",
  Region: "Регион",
  "Sales Channel": "Канал продаж",
  Updated: "Обновлён",
  Variant: "Вариант",
  "Billing address updated": "Платёжный адрес обновлён",
  "Created at": "Создан",
  "Customer updated": "Клиент обновлён",
  "Delete draft order": "Удалить черновик заказа",
  "Edit billing address": "Изменить платёжный адрес",
  "Edit email": "Изменить email",
  "Edit items": "Изменить товары",
  "Edit promotions": "Изменить скидки",
  "Edit sales channel": "Изменить канал продаж",
  "Edit shipping address": "Изменить адрес доставки",
  "Edit shipping option": "Изменить способ доставки",
  "Email updated": "Email обновлён",
  "Last 12 months": "Последние 12 месяцев",
  "Last 30 days": "Последние 30 дней",
  "Last 7 days": "Последние 7 дней",
  "Last 90 days": "Последние 90 дней",
  "Remove shipping option": "Удалить способ доставки",
  "Sales channel updated": "Канал продаж обновлён",
  "Shipping address updated": "Адрес доставки обновлён",
  "Some rows are disabled": "Некоторые строки недоступны",
  Today: "Сегодня",
  "Transfer ownership": "Передать владельца",
  Transferred: "Передан",
  "Updated at": "Обновлён",
  "Search items": "Поиск товаров",
  Search: "Поиск",
  "Select customer": "Выберите клиента",
  "Select location": "Выберите склад",
  "Select region": "Выберите регион",
  "Select sales channel": "Выберите канал продаж",
  "Select shipping option": "Выберите способ доставки",
  "Show password": "Показать пароль",
  "Hide password": "Скрыть пароль",
}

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
const modulbankEnabled = enabledOrAuto(process.env.MODULBANK_ENABLED, modulbankConfigured())
const yandexDeliveryEnabled = enabledOrAuto(
  process.env.YANDEX_DELIVERY_ENABLED,
  Boolean(process.env.YANDEX_DELIVERY_TOKEN?.trim())
)
const manualCarrierEnabled = enabledOrAuto(
  process.env.MANUAL_CARRIER_DELIVERY_ENABLED,
  Boolean(process.env.YANDEX_DELIVERY_TOKEN?.trim())
)
const ozonDeliveryEnabled = enabledOrAuto(
  process.env.OZON_DELIVERY_ENABLED,
  Boolean(process.env.OZON_CLIENT_ID?.trim() && process.env.OZON_API_KEY?.trim())
)

const smtpHost = process.env.SMTP_HOST?.trim()
const smtpFrom = process.env.SMTP_FROM?.trim()
/** E-mail goes out only with a configured mailbox; otherwise links are logged. */
const smtpEnabled = Boolean(smtpHost && smtpFrom)

/** Redis is optional in dev; without it Medusa falls back to its in-memory bus. */
const redisUrl = process.env.REDIS_URL?.trim()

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
    vite: () => ({
      plugins: [
        {
          name: "handles-russian-admin",
          transformIndexHtml(html: string) {
            const translations = JSON.stringify(DRAFT_ORDER_RU).replaceAll("<", "\\u003c")
            const localeScript = `<script>(()=>{try{localStorage.setItem("lng","ru");document.cookie="lng=ru; Path=/; Max-Age=31536000; SameSite=Lax"}catch(e){}const dictionary=${translations};const translate=(root)=>{if(root.nodeType===Node.TEXT_NODE){const value=root.nodeValue||"";const trimmed=value.trim();if(dictionary[trimmed])root.nodeValue=value.replace(trimmed,dictionary[trimmed]);return}if(root.nodeType!==Node.ELEMENT_NODE&&root.nodeType!==Node.DOCUMENT_NODE)return;if(root.nodeType===Node.ELEMENT_NODE){for(const attribute of ["aria-label","title","placeholder"]){const value=root.getAttribute(attribute);if(value&&dictionary[value])root.setAttribute(attribute,dictionary[value])}}const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){const value=node.nodeValue||"";const trimmed=value.trim();if(dictionary[trimmed])node.nodeValue=value.replace(trimmed,dictionary[trimmed])}};const start=()=>{translate(document.body);new MutationObserver(records=>{for(const record of records){if(record.type==="attributes")translate(record.target);for(const node of record.addedNodes)translate(node)}}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["aria-label","title","placeholder"]})};document.readyState==="loading"?document.addEventListener("DOMContentLoaded",start,{once:true}):start()})()</script>`
            return html.replace("<head>", `<head>${localeScript}`)
          },
        },
      ],
    }),
  },
  modules: [
    // The in-memory bus hands an event to its subscribers inside the request
    // process and forgets it: a restart between `order.placed` and the
    // confirmation e-mail loses the letter with no retry. Redis keeps the job.
    ...(redisUrl
      ? [
          {
            resolve: "@medusajs/medusa/event-bus-redis",
            options: { redisUrl },
          },
        ]
      : []),
    {
      resolve: "./src/modules/customer-verification",
    },
    {
      resolve: "./src/modules/saved-pickup-point",
    },
    {
      resolve: "./src/modules/customer-oauth",
    },
    {
      resolve: "./src/modules/support-chat",
    },
    {
      resolve: "@medusajs/medusa/fulfillment",
      options: {
        providers: [
          {
            resolve: "@medusajs/medusa/fulfillment-manual",
            id: "manual",
          },
          ...(manualCarrierEnabled
            ? [
                {
                  resolve: "./src/modules/manual-carrier-fulfillment",
                  id: "manual-carrier",
                  options: {},
                },
              ]
            : []),
          ...(ozonDeliveryEnabled
            ? [
                {
                  resolve: "./src/modules/ozon-fulfillment",
                  id: "ozon",
                  options: {
                    apiUrl: process.env.OZON_DELIVERY_API_URL || "https://api-seller.ozon.ru",
                    clientId: process.env.OZON_CLIENT_ID,
                    apiKey: process.env.OZON_API_KEY,
                    warehouseId: process.env.OZON_WAREHOUSE_ID
                      ? Number(process.env.OZON_WAREHOUSE_ID)
                      : undefined,
                    firstMile:
                      process.env.OZON_FIRST_MILE?.trim().toLowerCase() === "pickup"
                        ? "pickup"
                        : "drop_off",
                    timeoutMs: Number(process.env.OZON_DELIVERY_TIMEOUT_MS || 10000),
                    defaultWeightGrams: Number(process.env.DELIVERY_DEFAULT_WEIGHT_GRAMS || 1000),
                    defaultLengthCm: Number(process.env.DELIVERY_DEFAULT_LENGTH_CM || 30),
                    defaultWidthCm: Number(process.env.DELIVERY_DEFAULT_WIDTH_CM || 20),
                    defaultHeightCm: Number(process.env.DELIVERY_DEFAULT_HEIGHT_CM || 10),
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
                    dropOffStationId: process.env.YANDEX_DELIVERY_DROP_OFF_STATION_ID,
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
    {
      resolve: "@medusajs/medusa/payment",
      options: {
        providers: [
          {
            resolve: "./src/modules/manual-payment",
            id: "manual",
          },
          // Card payments on the bank's hosted page; receipts go to OFD.ru
          // through the cash register attached in the Modulbank cabinet.
          ...(modulbankEnabled
            ? [
                {
                  resolve: "./src/modules/modulbank-payment",
                  id: "modulbank",
                  options: modulbankOptionsFromEnv(),
                },
              ]
            : []),
          ...(yandexPayEnabled
            ? [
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
                      process.env.YANDEX_PAY_METHODS || "SPLIT,CARD"
                    )
                      .split(",")
                      .map((method) => method.trim())
                      .filter(Boolean),
                    timeoutMs: Number(process.env.YANDEX_PAY_TIMEOUT_MS || 10000),
                    taxCode: process.env.YANDEX_PAY_TAX_CODE
                      ? Number(process.env.YANDEX_PAY_TAX_CODE)
                      : undefined,
                  },
                },
              ]
            : []),
        ],
      },
    },
    ...(smtpEnabled
      ? [
          {
            resolve: "@medusajs/medusa/notification",
            options: {
              providers: [
                {
                  resolve: "./src/modules/smtp-notification",
                  id: "smtp",
                  options: {
                    channels: ["email"],
                    host: smtpHost,
                    port: Number(process.env.SMTP_PORT || 465),
                    secure: process.env.SMTP_SECURE
                      ? process.env.SMTP_SECURE === "true"
                      : undefined,
                    user: process.env.SMTP_USER,
                    pass: process.env.SMTP_PASSWORD,
                    from: smtpFrom,
                    timeoutMs: Number(process.env.SMTP_TIMEOUT_MS || 15000),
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
