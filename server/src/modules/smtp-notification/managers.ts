import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import type { MedusaContainer } from "@medusajs/framework/types"
import { sendEmail } from "../customer-verification/lib"

/**
 * Two lists, set in Admin → Settings: `orders` hears about every new order and
 * status change, `support` about every new chat question. Each is kept under
 * its own Store metadata key.
 */
export type ManagerList = "orders" | "support"

export const MANAGER_LISTS: ManagerList[] = ["orders", "support"]

const METADATA_KEY: Record<ManagerList, string> = {
  orders: "order_manager_emails",
  support: "support_manager_emails",
}

/** Comma/semicolon/newline separated text → clean, deduped addresses. */
export function parseEmailList(raw: unknown): string[] {
  const text = Array.isArray(raw) ? raw.join(",") : String(raw ?? "")
  const seen = new Set<string>()
  return text
    .split(/[,;\s]+/)
    .map((address) => address.trim())
    .filter((address) => {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return false
      const key = address.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
}

async function loadStore(container: MedusaContainer) {
  const storeModule = container.resolve(Modules.STORE)
  const [store] = await storeModule.listStores({}, { take: 1 })
  return store
}

/** What Admin has saved, without any fallback — for the settings screen. */
export async function readManagerEmails(
  container: MedusaContainer
): Promise<Record<ManagerList, string[]>> {
  const store = await loadStore(container)
  const metadata = store?.metadata ?? {}
  return {
    orders: parseEmailList(metadata[METADATA_KEY.orders]),
    support: parseEmailList(metadata[METADATA_KEY.support]),
  }
}

export async function saveManagerEmails(
  container: MedusaContainer,
  lists: Partial<Record<ManagerList, string[]>>
): Promise<Record<ManagerList, string[]>> {
  const storeModule = container.resolve(Modules.STORE)
  const store = await loadStore(container)
  if (!store) throw new Error("No store to keep the manager lists on")
  const metadata = { ...(store.metadata ?? {}) }
  for (const list of MANAGER_LISTS) {
    if (lists[list]) metadata[METADATA_KEY[list]] = parseEmailList(lists[list])
  }
  await storeModule.updateStores(store.id, { metadata })
  return readManagerEmails(container)
}

/**
 * Who gets the shop's copy of an event. An empty list falls back to the SMTP
 * login so a fresh install still lands its letters somewhere.
 */
export async function managerRecipients(
  container: MedusaContainer,
  list: ManagerList
): Promise<string[]> {
  const saved = (await readManagerEmails(container))[list]
  if (saved.length) return saved
  return parseEmailList(process.env.SMTP_USER)
}

/** Where a manager letter links to — the order page in Admin. */
export function adminOrderLink(orderId: string): string {
  const base =
    process.env.MEDUSA_BACKEND_URL?.replace(/\/$/, "") || "http://localhost:9000"
  return `${base}/app/orders/${orderId}`
}

/**
 * One letter per manager. A failed address is logged and skipped, so one dead
 * mailbox never costs the rest of the team the notification.
 */
export async function notifyManagers(
  container: MedusaContainer,
  list: ManagerList,
  input: { template: string; data: Record<string, unknown> }
): Promise<number> {
  const recipients = await managerRecipients(container, list)
  if (!recipients.length) {
    const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
    logger.info(`${input.template}: no ${list} manager mailbox configured, nothing sent`)
    return 0
  }
  let sent = 0
  for (const to of recipients) {
    if (await sendEmail(container, { to, ...input })) sent += 1
  }
  return sent
}
