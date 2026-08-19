import Medusa from "@medusajs/js-sdk";
import { getMedusaPublishableKey } from "@/lib/medusa/config";

export function createMedusaSdk() {
  const baseUrl =
    process.env.MEDUSA_STORE_API_URL ??
    process.env.MEDUSA_BACKEND_URL ??
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ??
    "http://localhost:9000";

  return new Medusa({
    baseUrl,
    publishableKey: getMedusaPublishableKey(),
    debug: process.env.NODE_ENV === "development",
  });
}
