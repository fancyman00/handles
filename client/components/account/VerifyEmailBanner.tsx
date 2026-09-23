"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";

/**
 * Shown in the Cabinet until the Customer's email is a Verified email. Lets
 * them resend the confirmation letter. Outside production the dev link is
 * surfaced so the flow is testable without a mailbox.
 */
export function VerifyEmailBanner() {
  const { t } = useI18n();
  const { signedIn, emailVerified, customer, sendVerification } = useAuth();
  const [devLink, setDevLink] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!signedIn || emailVerified) return null;

  async function resend() {
    setBusy(true);
    const res = await sendVerification();
    setBusy(false);
    if (res.ok) {
      setSent(true);
      if (res.devLink) setDevLink(res.devLink);
    }
  }

  return (
    <div className="rounded-[2px] border border-[color:var(--color-brass)]/40 bg-[color:var(--color-brass)]/10 px-4 py-3">
      <p className="text-sm text-[color:var(--color-bone)]">
        {t("account.verifyBanner")}
      </p>
      {sent && (
        <p className="mt-1 text-[13px] text-[color:var(--color-bone-2)]">
          {customer?.email
            ? t("account.verifySent", { email: customer.email })
            : t("account.verifyResent")}
        </p>
      )}
      {devLink && (
        <p className="mt-1 break-all text-[13px] text-[color:var(--color-mute)]">
          {t("account.verifyDevLink")}{" "}
          <a href={devLink} className="text-[color:var(--color-brass)] underline">
            {devLink}
          </a>
        </p>
      )}
      <button
        type="button"
        onClick={resend}
        disabled={busy}
        className="mt-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] hover:opacity-80 disabled:opacity-60"
      >
        {t("account.verifyResend")}
      </button>
    </div>
  );
}
