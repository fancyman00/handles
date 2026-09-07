"use client";

import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { AuthPanel } from "./AuthPanel";
import { Cabinet } from "./Cabinet";
import { NoEmailGate } from "./NoEmailGate";

/**
 * Cabinet when a Customer is signed in with an email; the no-email gate when a
 * provider (VK) gave no email (#7); the sign-in / register panel otherwise.
 * A Guest can always leave and check out without an account.
 */
export function AccountView() {
  const { t } = useI18n();
  const { enabled, ready, signedIn, cabinetOpen } = useAuth();

  if (!enabled) {
    return (
      <p className="pt-10 text-sm text-[color:var(--color-mute)]">
        {t("account.loading")}
      </p>
    );
  }

  if (!ready) {
    return (
      <p className="pt-10 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        {t("account.loading")}
      </p>
    );
  }

  if (signedIn && !cabinetOpen) {
    return <NoEmailGate />;
  }

  if (cabinetOpen) {
    return <Cabinet />;
  }

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div>
        <h1 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)] md:text-4xl">
          {t("account.guestTitle")}
        </h1>
        <p className="mt-2 text-sm text-[color:var(--color-mute)]">
          {t("account.guestIntro")}
        </p>
      </div>
      <AuthPanel />
    </div>
  );
}
