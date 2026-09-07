"use client";

import type { HttpTypes } from "@medusajs/types";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { commerceConfigured } from "@/lib/medusa/config";
import { createMedusaSdk } from "@/lib/sdk";

export const CUSTOMER_FIELDS =
  "id,email,first_name,last_name,phone,has_account,created_at,*metadata";

type Customer = HttpTypes.StoreCustomer;

type AuthResult = { ok: true } | { ok: false; message: string };

type AuthContextValue = {
  enabled: boolean;
  ready: boolean;
  loading: boolean;
  customer: Customer | null;
  /** A Customer session exists (may still need a Verified email to use the Cabinet). */
  signedIn: boolean;
  /** The Customer has proven an inbox — see ticket #4. */
  emailVerified: boolean;
  /** The Cabinet is usable: signed in and has an email (VK no-email gate, #7). */
  cabinetOpen: boolean;
  refresh: () => Promise<void>;
  register: (input: {
    email: string;
    password: string;
    first_name?: string;
    last_name?: string;
    phone?: string;
  }) => Promise<AuthResult>;
  login: (email: string, password: string) => Promise<AuthResult>;
  logout: () => Promise<void>;
  updateProfile: (
    body: HttpTypes.StoreUpdateCustomer
  ) => Promise<AuthResult>;
  /** Send (or resend) the email-confirmation letter; devLink present outside production. */
  sendVerification: () => Promise<{ ok: boolean; devLink?: string; message?: string }>;
  /** Confirm an email (or email change) from a letter token. */
  confirmEmail: (token: string) => Promise<AuthResult>;
  /** Request an email change; applies only once the new address is confirmed. */
  requestEmailChange: (
    email: string
  ) => Promise<{ ok: boolean; devLink?: string; message?: string }>;
  /** Set or change the password while signed in. */
  setPassword: (password: string) => Promise<AuthResult>;
  /** Ask for a password-reset letter (public). */
  requestPasswordReset: (email: string) => Promise<AuthResult>;
  /** Complete a password reset with a letter token (public). */
  resetPassword: (token: string, password: string) => Promise<AuthResult>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

function messageFrom(e: unknown, fallback: string): string {
  if (e && typeof e === "object" && "message" in e) {
    const m = (e as { message?: unknown }).message;
    if (typeof m === "string" && m) return m;
  }
  return fallback;
}

/** Verified email lives in Customer.metadata.email_verified (set by ticket #4). */
export function isEmailVerified(customer: Customer | null): boolean {
  return Boolean(customer?.metadata?.email_verified);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const enabled = commerceConfigured();
  const [ready, setReady] = useState(!enabled);
  const [loading, setLoading] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    const sdk = createMedusaSdk();
    try {
      const { customer: next } = await sdk.store.customer.retrieve({
        fields: CUSTOMER_FIELDS,
      });
      setCustomer(next);
    } catch {
      // No/expired session — treat as a Guest.
      setCustomer(null);
    }
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    (async () => {
      await refresh();
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [enabled, refresh]);

  const register = useCallback<AuthContextValue["register"]>(
    async ({ email, password, first_name, last_name, phone }) => {
      setLoading(true);
      try {
        const sdk = createMedusaSdk();
        await sdk.auth.register("customer", "emailpass", { email, password });
        await sdk.store.customer.create({
          email,
          first_name,
          last_name,
          phone,
        });
        // The registration token has no actor_id; re-authenticate so the
        // stored session belongs to the new Customer.
        await sdk.auth.login("customer", "emailpass", { email, password });
        await refresh();
        // Kick off the confirmation letter (best effort — resendable in the Cabinet).
        try {
          await sdk.client.fetch("/store/customers/me/verification/send", {
            method: "POST",
          });
        } catch {
          // ignore
        }
        return { ok: true as const };
      } catch (e) {
        return { ok: false as const, message: messageFrom(e, "Registration failed") };
      } finally {
        setLoading(false);
      }
    },
    [refresh]
  );

  const login = useCallback<AuthContextValue["login"]>(
    async (email, password) => {
      setLoading(true);
      try {
        const sdk = createMedusaSdk();
        const result = await sdk.auth.login("customer", "emailpass", {
          email,
          password,
        });
        if (typeof result !== "string" && "location" in result) {
          return { ok: false as const, message: "Unexpected redirect" };
        }
        await refresh();
        return { ok: true as const };
      } catch (e) {
        return { ok: false as const, message: messageFrom(e, "Sign-in failed") };
      } finally {
        setLoading(false);
      }
    },
    [refresh]
  );

  const logout = useCallback(async () => {
    const sdk = createMedusaSdk();
    try {
      await sdk.auth.logout();
    } catch {
      // Clearing local state is enough for the UI.
    }
    setCustomer(null);
  }, []);

  const updateProfile = useCallback<AuthContextValue["updateProfile"]>(
    async (body) => {
      setLoading(true);
      try {
        const sdk = createMedusaSdk();
        const { customer: next } = await sdk.store.customer.update(body, {
          fields: CUSTOMER_FIELDS,
        });
        setCustomer(next);
        return { ok: true as const };
      } catch (e) {
        return { ok: false as const, message: messageFrom(e, "Update failed") };
      } finally {
        setLoading(false);
      }
    },
    []
  );

  const sendVerification = useCallback<AuthContextValue["sendVerification"]>(async () => {
    try {
      const sdk = createMedusaSdk();
      const data = await sdk.client.fetch<{ sent: boolean; dev_link?: string }>(
        "/store/customers/me/verification/send",
        { method: "POST" }
      );
      return { ok: true, devLink: data.dev_link };
    } catch (e) {
      return { ok: false, message: messageFrom(e, "Could not send letter") };
    }
  }, []);

  const confirmEmail = useCallback<AuthContextValue["confirmEmail"]>(
    async (token) => {
      try {
        const sdk = createMedusaSdk();
        await sdk.client.fetch("/store/verify-email", {
          method: "POST",
          body: { token },
        });
        await refresh();
        return { ok: true as const };
      } catch (e) {
        return { ok: false as const, message: messageFrom(e, "Invalid or expired link") };
      }
    },
    [refresh]
  );

  const requestEmailChange = useCallback<AuthContextValue["requestEmailChange"]>(
    async (email) => {
      try {
        const sdk = createMedusaSdk();
        const data = await sdk.client.fetch<{ dev_link?: string }>(
          "/store/customers/me/email-change",
          { method: "POST", body: { email } }
        );
        return { ok: true, devLink: data.dev_link };
      } catch (e) {
        return { ok: false, message: messageFrom(e, "Could not request change") };
      }
    },
    []
  );

  const setPassword = useCallback<AuthContextValue["setPassword"]>(
    async (password) => {
      try {
        const sdk = createMedusaSdk();
        await sdk.client.fetch("/store/customers/me/set-password", {
          method: "POST",
          body: { password },
        });
        return { ok: true as const };
      } catch (e) {
        return { ok: false as const, message: messageFrom(e, "Could not set password") };
      }
    },
    []
  );

  const requestPasswordReset = useCallback<
    AuthContextValue["requestPasswordReset"]
  >(async (email) => {
    try {
      const sdk = createMedusaSdk();
      await sdk.auth.resetPassword("customer", "emailpass", {
        identifier: email,
      });
      return { ok: true as const };
    } catch (e) {
      // Do not leak whether the email exists.
      return { ok: true as const };
    }
  }, []);

  const resetPassword = useCallback<AuthContextValue["resetPassword"]>(
    async (token, password) => {
      try {
        const sdk = createMedusaSdk();
        await sdk.client.fetch("/auth/customer/emailpass/update", {
          method: "POST",
          headers: { authorization: `Bearer ${token}` },
          body: { password },
        });
        return { ok: true as const };
      } catch (e) {
        return { ok: false as const, message: messageFrom(e, "Reset failed") };
      }
    },
    []
  );

  const value = useMemo<AuthContextValue>(() => {
    const signedIn = Boolean(customer);
    const emailVerified = isEmailVerified(customer);
    const cabinetOpen = signedIn && Boolean(customer?.email);
    return {
      enabled,
      ready,
      loading,
      customer,
      signedIn,
      emailVerified,
      cabinetOpen,
      refresh,
      register,
      login,
      logout,
      updateProfile,
      sendVerification,
      confirmEmail,
      requestEmailChange,
      setPassword,
      requestPasswordReset,
      resetPassword,
    };
  }, [
    enabled,
    ready,
    loading,
    customer,
    refresh,
    register,
    login,
    logout,
    updateProfile,
    sendVerification,
    confirmEmail,
    requestEmailChange,
    setPassword,
    requestPasswordReset,
    resetPassword,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
