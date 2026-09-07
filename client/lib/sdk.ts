import Medusa from "@medusajs/js-sdk";
import { getMedusaPublishableKey } from "@/lib/medusa/config";

function isLocalHostname(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "::1";
}

/**
 * Browser on production must hit same-origin `/api` (nginx → Medusa).
 * Medusa JS SDK does `new URL(baseUrl)`, so the value must be absolute —
 * a relative `/api` throws and the cart never fires.
 * SSR inside Docker uses `MEDUSA_STORE_API_URL=http://medusa:9000`.
 */
function getMedusaBaseUrl() {
  if (typeof window !== "undefined" && !isLocalHostname(window.location.hostname)) {
    return `${window.location.origin}/api`;
  }

  return (
    process.env.MEDUSA_STORE_API_URL ??
    process.env.MEDUSA_BACKEND_URL ??
    process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL ??
    "http://localhost:9000"
  );
}

export function createMedusaSdk() {
  const isBrowser = typeof window !== "undefined";
  return new Medusa({
    baseUrl: getMedusaBaseUrl(),
    publishableKey: getMedusaPublishableKey(),
    debug: process.env.NODE_ENV === "development",
    // Keep the Customer session in localStorage so it survives a browser
    // restart (the session ends only on explicit sign-out). On the server
    // there is no localStorage, so fall back to a no-op store — SSR only makes
    // public catalog calls, never authenticated ones.
    auth: {
      type: "jwt",
      jwtTokenStorageMethod: isBrowser ? "local" : "nostore",
      jwtTokenStorageKey: "lonso.customer.jwt",
    },
  });
}
