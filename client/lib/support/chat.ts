import { createMedusaSdk } from "@/lib/sdk";

export type SupportAuthor = "visitor" | "seller";
export type SupportStatus = "open" | "answered" | "closed";

export type SupportMessage = {
  id: string;
  author: SupportAuthor;
  body: string;
  created_at: string;
};

export type SupportThread = {
  id: string;
  status: SupportStatus;
  email: string | null;
  name: string | null;
  subject: string;
  last_message_at: string;
};

/**
 * The thread the browser owns. There is no sign-in behind the widget, so the
 * key is the only proof of ownership — it lives here and nowhere else.
 */
export type StoredThread = { id: string; key: string };

const STORAGE_KEY = "lonso.support.thread";

export function loadStoredThread(): StoredThread | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredThread;
    return parsed?.id && parsed?.key ? parsed : null;
  } catch {
    return null;
  }
}

export function storeThread(thread: StoredThread | null) {
  if (typeof window === "undefined") return;
  try {
    if (thread) localStorage.setItem(STORAGE_KEY, JSON.stringify(thread));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // A browser with storage blocked still gets a working chat for this page.
  }
}

export class SupportRateLimited extends Error {}
export class SupportCaptchaRejected extends Error {}

export type SupportConfig = {
  captcha: { enabled: boolean; provider?: string; site_key?: string };
};

/**
 * Whether this shop asks for a captcha, and under which site key. Read from
 * the server so switching it on needs no storefront rebuild.
 */
export async function fetchSupportConfig(): Promise<SupportConfig> {
  const sdk = createMedusaSdk();
  try {
    return await sdk.client.fetch<SupportConfig>("/store/support/config");
  } catch {
    // Unreachable config must not hide the chat: ask without a captcha and let
    // the server refuse if it needs one.
    return { captcha: { enabled: false } };
  }
}

function isStatus(error: unknown, status: number): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { status?: number }).status === status
  );
}

export async function openThread(input: {
  message: string;
  email?: string;
  name?: string;
  locale?: string;
  captchaToken?: string | null;
}): Promise<{ thread: SupportThread; key: string; messages: SupportMessage[] }> {
  const sdk = createMedusaSdk();
  try {
    const data = await sdk.client.fetch<{
      thread: SupportThread;
      visitor_key: string;
      messages: SupportMessage[];
    }>("/store/support/threads", {
      method: "POST",
      body: {
        message: input.message,
        email: input.email || null,
        name: input.name || null,
        locale: input.locale ?? null,
        captcha_token: input.captchaToken ?? null,
        page_url:
          typeof window === "undefined" ? null : window.location.pathname,
      },
    });
    return { thread: data.thread, key: data.visitor_key, messages: data.messages };
  } catch (error) {
    if (isStatus(error, 429)) throw new SupportRateLimited();
    if (isStatus(error, 400)) throw new SupportCaptchaRejected();
    throw error;
  }
}

export async function fetchThread(
  stored: StoredThread
): Promise<{ thread: SupportThread; messages: SupportMessage[] } | null> {
  const sdk = createMedusaSdk();
  try {
    return await sdk.client.fetch<{
      thread: SupportThread;
      messages: SupportMessage[];
    }>(`/store/support/threads/${stored.id}?key=${encodeURIComponent(stored.key)}`);
  } catch (error) {
    // A thread that no longer answers to this key is gone for this browser;
    // the widget starts a fresh one rather than showing a dead conversation.
    if (isStatus(error, 404)) return null;
    throw error;
  }
}

export async function sendMessage(
  stored: StoredThread,
  message: string
): Promise<SupportMessage> {
  const sdk = createMedusaSdk();
  try {
    const data = await sdk.client.fetch<{ message: SupportMessage }>(
      `/store/support/threads/${stored.id}/messages`,
      { method: "POST", body: { key: stored.key, message } }
    );
    return data.message;
  } catch (error) {
    if (isStatus(error, 429)) throw new SupportRateLimited();
    throw error;
  }
}

/** `?chat=…&key=…` from an answer letter — the link opens that conversation. */
export function threadFromUrl(): StoredThread | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  const id = params.get("chat");
  const key = params.get("key");
  return id && key ? { id, key } : null;
}
