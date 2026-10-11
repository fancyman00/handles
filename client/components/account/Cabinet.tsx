"use client";

import { useState, type ReactNode } from "react";
import { useAuth } from "@/lib/auth/context";
import { useI18n } from "@/lib/i18n/provider";
import { ProfileTab } from "./ProfileTab";
import { OrdersTab } from "./OrdersTab";
import { PickupPointsTab } from "./PickupPointsTab";
import { SecurityTab } from "./SecurityTab";
import { VerifyEmailBanner } from "./VerifyEmailBanner";
import { LoyaltyCard } from "./LoyaltyCard";
import { ghostButtonClass } from "./ui";

type TabId = "profile" | "orders" | "pickup" | "security";

export function Cabinet() {
  const { t } = useI18n();
  const { customer, logout } = useAuth();
  const [tab, setTab] = useState<TabId>("orders");

  const tabs: { id: TabId; label: string; node: ReactNode }[] = [
    { id: "orders", label: t("account.tabOrders"), node: <OrdersTab /> },
    { id: "pickup", label: t("account.tabPickup"), node: <PickupPointsTab /> },
    { id: "profile", label: t("account.tabProfile"), node: <ProfileTab /> },
    { id: "security", label: t("account.tabSecurity"), node: <SecurityTab /> },
  ];

  const displayName =
    [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") ||
    customer?.email;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-editorial)] text-3xl italic text-[color:var(--color-bone)] md:text-4xl">
            {t("account.title")}
          </h1>
          <p className="mt-1 font-[family-name:var(--font-mono)] text-[13px] tracking-[0.08em] text-[color:var(--color-mute)]">
            {displayName}
          </p>
        </div>
        <button type="button" onClick={logout} className={ghostButtonClass}>
          {t("account.signOut")}
        </button>
      </div>

      <VerifyEmailBanner />

      <LoyaltyCard />

      <div className="flex flex-wrap gap-2 border-b border-[color:var(--color-ink-3)] pb-3">
        {tabs.map((it) => (
          <button
            key={it.id}
            type="button"
            onClick={() => setTab(it.id)}
            className={
              "rounded-[2px] px-4 py-2 font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.2em] transition " +
              (tab === it.id
                ? "bg-[color:var(--color-brass)]/15 text-[color:var(--color-brass)]"
                : "text-[color:var(--color-mute)] hover:text-[color:var(--color-bone-2)]")
            }
          >
            {it.label}
          </button>
        ))}
      </div>

      <div>{tabs.find((it) => it.id === tab)?.node}</div>
    </div>
  );
}
