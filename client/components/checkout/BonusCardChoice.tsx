"use client";

import { useState } from "react";
import { useAuth } from "@/lib/auth/context";
import { useCart } from "@/lib/cart/context";
import { chooseCardBonus, type CardBonus, type CardCode } from "@/lib/checkout/bonus-card";
import { useI18n } from "@/lib/i18n/provider";

type Props = {
  card: CardCode;
  onDone: (message: string) => void;
  onCancel: () => void;
};

const OPTIONS: CardBonus[] = ["discount5", "privilege3", "free_delivery"];

/** The insert card opens one bonus of three; the buyer picks it here. */
export function BonusCardChoice({ card, onDone, onCancel }: Props) {
  const { t } = useI18n();
  const { cart, refreshCart } = useCart();
  const { customer } = useAuth();
  const [busy, setBusy] = useState<CardBonus | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (bonus: CardBonus) => {
    if (!cart) return;
    setBusy(bonus);
    setError(null);
    try {
      await chooseCardBonus(card.code, bonus, cart.id);
      await refreshCart();
      onDone(t(`checkout.card.done.${bonus}`));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("checkout.promoInvalid"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-3 rounded-[2px] border border-[color:var(--color-bone-3)] bg-[color:var(--color-ink-2)] p-4">
      <p className="font-[family-name:var(--font-body)] text-sm font-semibold text-[color:var(--color-bone)]">
        {t("checkout.card.title", { code: card.code })}
      </p>
      <p className="mt-1 font-[family-name:var(--font-body)] text-[13px] text-[color:var(--color-bone-2)]">
        {card.status === "chosen" ? t("checkout.card.switchHint") : t("checkout.card.hint")}
      </p>
      <div className="mt-3 grid gap-2">
        {OPTIONS.map((bonus) => {
          const needsSignIn = bonus === "privilege3" && !customer;
          const current = card.status === "chosen" && card.bonus === bonus;
          return (
            <button
              key={bonus}
              type="button"
              disabled={busy !== null || needsSignIn}
              onClick={() => void pick(bonus)}
              className={`rounded-[2px] border px-3 py-2.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                current
                  ? "border-[color:var(--color-bone)] bg-[color:var(--color-ink)]"
                  : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-bone-2)]"
              }`}
            >
              <span className="block font-[family-name:var(--font-body)] text-sm font-semibold text-[color:var(--color-bone)]">
                {busy === bonus ? "…" : t(`checkout.card.${bonus}`)}
              </span>
              <span className="mt-0.5 block font-[family-name:var(--font-body)] text-[12px] text-[color:var(--color-mute)]">
                {needsSignIn ? t("checkout.card.signIn") : t(`checkout.card.${bonus}Hint`)}
              </span>
            </button>
          );
        })}
      </div>
      {error ? (
        <p role="alert" className="mt-3 font-[family-name:var(--font-body)] text-sm text-red-500">
          {error}
        </p>
      ) : null}
      <button
        type="button"
        onClick={onCancel}
        className="mt-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)]"
      >
        {t("checkout.card.cancel")}
      </button>
    </div>
  );
}
