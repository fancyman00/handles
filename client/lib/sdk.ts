import Medusa from "@medusajs/js-sdk";

export function createMedusaSdk() {
  const baseUrl =
    process.env.MEDUSA_STORE_API_URL ??
    process.env.MEDUSA_BACKEND_URL ??
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ??
    "http://localhost:9000";

  const publishableKey = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY;

  return new Medusa({
    baseUrl,
    publishableKey,
    debug: process.env.NODE_ENV === "development",
  });
}
