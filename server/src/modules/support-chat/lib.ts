import type { MedusaContainer } from "@medusajs/framework/types"
import crypto from "crypto"
import { SUPPORT_CHAT_MODULE } from "."
import { verifyCaptcha } from "./captcha"
import { sendEmail } from "../customer-verification/lib"
import { notifyManagers } from "../smtp-notification/managers"

/** A question longer than this is a document, not a chat message. */
export const BODY_MAX = 4000
/** Per thread, counting visitor lines only — a runaway widget cannot flood. */
export const VISITOR_MESSAGES_MAX = 100
/** New threads one address may open per hour. */
export const THREADS_PER_IP_PER_HOUR = 5

export type ThreadStatus = "open" | "answered" | "closed"

function storefrontUrl(): string {
  return (
    process.env.STOREFRONT_URL?.replace(/\/$/, "") || "http://localhost:3000"
  )
}

function adminUrl(): string {
  return (
    process.env.MEDUSA_BACKEND_URL?.replace(/\/$/, "") || "http://localhost:9000"
  )
}

/** Where the shop's copy of a question links to. */
export function adminThreadLink(threadId: string): string {
  return `${adminUrl()}/app/support?thread=${threadId}`
}

/**
 * Where a mailed answer links to. The widget lives on every page, so the link
 * is the storefront root carrying the thread and its key; the widget picks
 * them up and opens on that conversation.
 */
export function visitorThreadLink(threadId: string, key: string): string {
  return `${storefrontUrl()}/?chat=${threadId}&key=${key}`
}

/** Opaque per-thread secret. It is the only thing standing in for a sign-in. */
function newVisitorKey(): string {
  return crypto.randomBytes(24).toString("hex")
}

/**
 * Salted digest of the caller's address. The salt is the app's cookie secret,
 * so the digest cannot be reversed with a rainbow table of the IPv4 space, and
 * a plain address is never stored.
 */
export function hashIp(ip: string | undefined): string | null {
  if (!ip) return null
  const salt = process.env.COOKIE_SECRET || process.env.JWT_SECRET || "handles"
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex")
}

/** Trim, collapse the runaway newlines a paste brings, and cap the length. */
export function normalizeBody(value: unknown): string {
  if (typeof value !== "string") return ""
  return value.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, BODY_MAX)
}

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null
  const email = value.trim().toLowerCase()
  return /^[^@\s]+@[^@\s.]+\.[^@\s]+$/.test(email) ? email : null
}

/** "Здравствуйте, подойдёт ли ручка…" → the inbox line for the thread. */
function subjectFrom(body: string): string {
  const line = body.split("\n").find((l) => l.trim().length) ?? body
  return line.trim().slice(0, 120) || "Вопрос"
}

export type OpenThreadInput = {
  body: string
  email?: string | null
  name?: string | null
  customerId?: string | null
  pageUrl?: string | null
  locale?: string | null
  ip?: string | undefined
  captchaToken?: string | null
}

export type ThreadWithMessages = {
  thread: any
  messages: any[]
}

/**
 * Open a thread on the visitor's first question. Returns the thread with its
 * `visitor_key` — the only time the key is handed out, so the caller must pass
 * it back to the browser.
 */
export async function openThread(
  container: MedusaContainer,
  input: OpenThreadInput
): Promise<
  | { ok: true; thread: any; message: any }
  | { ok: false; reason: string; status: number }
> {
  const body = normalizeBody(input.body)
  if (!body) {
    return { ok: false, reason: "Empty message", status: 400 }
  }

  // Before anything is written: the captcha is the only thing between a bot
  // and a table of questions, and it is checked on the one unauthenticated
  // door — opening a thread.
  const captcha = await verifyCaptcha(container, {
    token: input.captchaToken,
    ip: input.ip,
  })
  if (!captcha.ok) {
    return {
      ok: false,
      reason:
        captcha.reason === "missing"
          ? "Captcha is required"
          : "Captcha check failed",
      status: 400,
    }
  }

  const service: any = container.resolve(SUPPORT_CHAT_MODULE)
  const ipHash = hashIp(input.ip)

  if (ipHash) {
    const since = new Date(Date.now() - 60 * 60 * 1000)
    const recent = await service.listSupportThreads({
      ip_hash: ipHash,
      created_at: { $gt: since },
    })
    if (recent.length >= THREADS_PER_IP_PER_HOUR) {
      return { ok: false, reason: "Too many chats opened, try later", status: 429 }
    }
  }

  const now = new Date()
  const thread = await service.createSupportThreads({
    visitor_key: newVisitorKey(),
    customer_id: input.customerId ?? null,
    email: normalizeEmail(input.email),
    name: typeof input.name === "string" ? input.name.trim().slice(0, 120) || null : null,
    subject: subjectFrom(body),
    status: "open",
    seller_unread: true,
    visitor_unread: false,
    last_message_at: now,
    page_url: typeof input.pageUrl === "string" ? input.pageUrl.slice(0, 500) : null,
    locale: typeof input.locale === "string" ? input.locale.slice(0, 8) : null,
    ip_hash: ipHash,
  })

  const message = await service.createSupportMessages({
    thread_id: thread.id,
    author: "visitor",
    body,
  })

  void notifySeller(container, thread, body)

  return { ok: true, thread, message }
}

/** Append a visitor line to a thread they proved they own with the key. */
export async function appendVisitorMessage(
  container: MedusaContainer,
  input: { threadId: string; key: string; body: string }
): Promise<
  | { ok: true; thread: any; message: any }
  | { ok: false; reason: string; status: number }
> {
  const service: any = container.resolve(SUPPORT_CHAT_MODULE)
  const thread = await authorizeThread(container, input.threadId, input.key)
  if (!thread) {
    return { ok: false, reason: "Chat not found", status: 404 }
  }
  if (thread.status === "closed") {
    return { ok: false, reason: "Chat is closed", status: 409 }
  }

  const body = normalizeBody(input.body)
  if (!body) {
    return { ok: false, reason: "Empty message", status: 400 }
  }

  const written = await service.listSupportMessages({
    thread_id: thread.id,
    author: "visitor",
  })
  if (written.length >= VISITOR_MESSAGES_MAX) {
    return { ok: false, reason: "Too many messages in this chat", status: 429 }
  }

  const message = await service.createSupportMessages({
    thread_id: thread.id,
    author: "visitor",
    body,
  })
  const [updated] = await service.updateSupportThreads([
    {
      id: thread.id,
      status: "open",
      seller_unread: true,
      last_message_at: new Date(),
    },
  ])

  void notifySeller(container, updated ?? thread, body)

  return { ok: true, thread: updated ?? thread, message }
}

/** Append the Seller's answer and mail it if the visitor left an address. */
export async function appendSellerMessage(
  container: MedusaContainer,
  input: { threadId: string; body: string }
): Promise<
  | { ok: true; thread: any; message: any }
  | { ok: false; reason: string; status: number }
> {
  const service: any = container.resolve(SUPPORT_CHAT_MODULE)
  const body = normalizeBody(input.body)
  if (!body) {
    return { ok: false, reason: "Empty message", status: 400 }
  }

  let thread: any
  try {
    thread = await service.retrieveSupportThread(input.threadId)
  } catch {
    return { ok: false, reason: "Chat not found", status: 404 }
  }

  const message = await service.createSupportMessages({
    thread_id: thread.id,
    author: "seller",
    body,
  })
  const [updated] = await service.updateSupportThreads([
    {
      id: thread.id,
      status: "answered",
      seller_unread: false,
      visitor_unread: true,
      last_message_at: new Date(),
    },
  ])

  if (thread.email) {
    void sendEmail(container, {
      to: thread.email,
      template: "support-reply",
      data: {
        link: visitorThreadLink(thread.id, thread.visitor_key),
        answer: body,
      },
    })
  }

  return { ok: true, thread: updated ?? thread, message }
}

/** Copy the shop in, so a question does not wait for someone to open the dashboard. */
async function notifySeller(
  container: MedusaContainer,
  thread: any,
  body: string
): Promise<void> {
  const data = {
    link: adminThreadLink(thread.id),
    question: body,
    from: thread.email || thread.name || "Гость",
    page: thread.page_url || "",
  }
  await notifyManagers(container, "support", {
    template: "support-question",
    data,
  })
}

/** The thread behind an (id, key) pair — or null, with no hint which half was wrong. */
export async function authorizeThread(
  container: MedusaContainer,
  threadId: string,
  key: string | undefined
): Promise<any | null> {
  if (!threadId || !key) return null
  const service: any = container.resolve(SUPPORT_CHAT_MODULE)
  let thread: any
  try {
    thread = await service.retrieveSupportThread(threadId)
  } catch {
    return null
  }
  const expected = Buffer.from(String(thread.visitor_key))
  const given = Buffer.from(String(key))
  if (expected.length !== given.length) return null
  return crypto.timingSafeEqual(expected, given) ? thread : null
}

/** Thread plus its messages, oldest first. */
export async function listMessages(
  container: MedusaContainer,
  threadId: string
): Promise<any[]> {
  const service: any = container.resolve(SUPPORT_CHAT_MODULE)
  return service.listSupportMessages(
    { thread_id: threadId },
    { order: { created_at: "ASC" } }
  )
}

/** What the widget and the dashboard both render. Never leaks `visitor_key`. */
export function publicThread(thread: any) {
  return {
    id: thread.id,
    status: thread.status as ThreadStatus,
    email: thread.email,
    name: thread.name,
    subject: thread.subject,
    last_message_at: thread.last_message_at,
  }
}

export function publicMessage(message: any) {
  return {
    id: message.id,
    author: message.author as "visitor" | "seller",
    body: message.body,
    created_at: message.created_at,
  }
}

/** Mark the Seller's answers as seen once the widget has shown them. */
export async function markVisitorRead(
  container: MedusaContainer,
  threadId: string
): Promise<void> {
  const service: any = container.resolve(SUPPORT_CHAT_MODULE)
  await service.updateSupportThreads([{ id: threadId, visitor_unread: false }])
}

/**
 * The visitor question a Seller answer replies to: the last visitor line
 * before it. That pair is what the knowledge base is built from, so the
 * dashboard can offer "file this" without the Seller retyping the question.
 */
export async function questionBefore(
  container: MedusaContainer,
  message: any
): Promise<string> {
  const messages = await listMessages(container, message.thread_id)
  const index = messages.findIndex((m: any) => m.id === message.id)
  const earlier = index === -1 ? messages : messages.slice(0, index)
  const question = [...earlier].reverse().find((m: any) => m.author === "visitor")
  return question?.body ?? ""
}

