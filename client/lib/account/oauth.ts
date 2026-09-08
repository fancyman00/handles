import { createMedusaSdk } from "@/lib/sdk";

export type OAuthProvider = "yandex" | "vk";

export type SignInMethods = {
  password: boolean;
  yandex: boolean;
  vk: boolean;
};

const JWT_STORAGE_KEY = "lonso.customer.jwt";

/** What the provider redirect handed back, plus our stored PKCE verifier. */
export type ProviderExchange = {
  code: string;
  deviceId?: string | null;
  state?: string | null;
};

function exchangeBody(provider: OAuthProvider, exchange: ProviderExchange) {
  if (provider !== "vk") return { code: exchange.code };
  return {
    code: exchange.code,
    device_id: exchange.deviceId ?? undefined,
    state: exchange.state ?? undefined,
    code_verifier: readPkceVerifier() ?? undefined,
  };
}

/** Client config for the provider authorize redirect (empty when unconfigured). */
export function providerClientId(provider: OAuthProvider): string {
  if (provider === "yandex") {
    return process.env.NEXT_PUBLIC_YANDEX_OAUTH_CLIENT_ID ?? "";
  }
  return process.env.NEXT_PUBLIC_VK_OAUTH_CLIENT_ID ?? "";
}

export function providerConfigured(provider: OAuthProvider): boolean {
  return Boolean(providerClientId(provider));
}

function redirectUri(provider: OAuthProvider): string {
  const origin =
    typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/account/oauth/${provider}`;
}

const PKCE_STORAGE_KEY = "lonso.oauth.pkce";

function randomString(bytes = 48): string {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return base64Url(buf);
}

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

async function codeChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier)
  );
  return base64Url(new Uint8Array(digest));
}

/** Keep the PKCE verifier for the provider round-trip (this tab only). */
function storePkce(verifier: string, mode: string) {
  try {
    window.sessionStorage.setItem(
      PKCE_STORAGE_KEY,
      JSON.stringify({ verifier, mode })
    );
  } catch {
    /* private mode — the exchange will fail loudly instead */
  }
}

export function readPkceVerifier(): string | null {
  try {
    const raw = window.sessionStorage.getItem(PKCE_STORAGE_KEY);
    if (!raw) return null;
    return (JSON.parse(raw) as { verifier?: string }).verifier ?? null;
  } catch {
    return null;
  }
}

export function clearPkceVerifier() {
  try {
    window.sessionStorage.removeItem(PKCE_STORAGE_KEY);
  } catch {
    /* nothing to clear */
  }
}

/** Start the provider redirect from a click handler. */
export async function startProviderAuth(
  provider: OAuthProvider,
  bind = false
): Promise<void> {
  window.location.assign(await authorizeUrl(provider, bind));
}

/**
 * Build the provider's authorize URL. VK ID speaks OAuth 2.1, so the redirect
 * carries a PKCE challenge and we keep the verifier for the callback.
 */
export async function authorizeUrl(
  provider: OAuthProvider,
  bind = false
): Promise<string> {
  const clientId = providerClientId(provider);
  const state = bind ? "bind" : "signin";
  if (provider === "yandex") {
    const u = new URL("https://oauth.yandex.ru/authorize");
    u.searchParams.set("response_type", "code");
    u.searchParams.set("client_id", clientId);
    u.searchParams.set("redirect_uri", redirectUri("yandex"));
    u.searchParams.set("state", state);
    return u.toString();
  }

  const verifier = randomString();
  storePkce(verifier, state);
  const u = new URL("https://id.vk.com/authorize");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri("vk"));
  u.searchParams.set("scope", "email");
  u.searchParams.set("state", state);
  u.searchParams.set("code_challenge", await codeChallenge(verifier));
  u.searchParams.set("code_challenge_method", "S256");
  return u.toString();
}

/** Complete a provider sign-in with the returned code; stores the session token. */
export async function completeProviderSignIn(
  provider: OAuthProvider,
  exchange: ProviderExchange
): Promise<{ cabinetOpen: boolean }> {
  const sdk = createMedusaSdk();
  const data = await sdk.client.fetch<{ token: string; cabinet_open: boolean }>(
    `/store/auth/${provider}/callback`,
    { method: "POST", body: exchangeBody(provider, exchange) }
  );
  if (typeof window !== "undefined") {
    window.localStorage.setItem(JWT_STORAGE_KEY, data.token);
  }
  return { cabinetOpen: data.cabinet_open };
}

export async function bindProvider(
  provider: OAuthProvider,
  exchange: ProviderExchange
): Promise<{ ok: boolean; message?: string }> {
  const sdk = createMedusaSdk();
  try {
    await sdk.client.fetch(`/store/customers/me/sign-in-methods/${provider}`, {
      method: "POST",
      body: exchangeBody(provider, exchange),
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Bind failed",
    };
  }
}

export async function unbindProvider(
  provider: OAuthProvider
): Promise<{ ok: boolean; message?: string }> {
  const sdk = createMedusaSdk();
  try {
    await sdk.client.fetch(`/store/customers/me/sign-in-methods/${provider}`, {
      method: "DELETE",
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Unbind failed",
    };
  }
}

export async function fetchSignInMethods(): Promise<SignInMethods> {
  const sdk = createMedusaSdk();
  const data = await sdk.client.fetch<{ methods: SignInMethods }>(
    "/store/customers/me/sign-in-methods"
  );
  return data.methods;
}
