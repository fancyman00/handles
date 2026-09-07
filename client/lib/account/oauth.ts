import { createMedusaSdk } from "@/lib/sdk";

export type OAuthProvider = "yandex" | "vk";

export type SignInMethods = {
  password: boolean;
  yandex: boolean;
  vk: boolean;
};

const JWT_STORAGE_KEY = "lonso.customer.jwt";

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

/** Build the provider's authorize URL to start the sign-in redirect. */
export function authorizeUrl(provider: OAuthProvider, bind = false): string {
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
  const u = new URL("https://oauth.vk.com/authorize");
  u.searchParams.set("response_type", "code");
  u.searchParams.set("client_id", clientId);
  u.searchParams.set("redirect_uri", redirectUri("vk"));
  u.searchParams.set("scope", "email");
  u.searchParams.set("state", state);
  return u.toString();
}

/** Complete a provider sign-in with the returned code; stores the session token. */
export async function completeProviderSignIn(
  provider: OAuthProvider,
  code: string
): Promise<{ cabinetOpen: boolean }> {
  const sdk = createMedusaSdk();
  const data = await sdk.client.fetch<{ token: string; cabinet_open: boolean }>(
    `/store/auth/${provider}/callback`,
    { method: "POST", body: { code } }
  );
  if (typeof window !== "undefined") {
    window.localStorage.setItem(JWT_STORAGE_KEY, data.token);
  }
  return { cabinetOpen: data.cabinet_open };
}

export async function bindProvider(
  provider: OAuthProvider,
  code: string
): Promise<{ ok: boolean; message?: string }> {
  const sdk = createMedusaSdk();
  try {
    await sdk.client.fetch(`/store/customers/me/sign-in-methods/${provider}`, {
      method: "POST",
      body: { code },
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
