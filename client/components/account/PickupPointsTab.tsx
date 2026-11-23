"use client";

import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useI18n } from "@/lib/i18n/provider";
import {
  deleteSavedPickupPoint,
  listSavedPickupPoints,
  savePickupPoint,
  type CarrierPickup,
  type SavedPickupPoint,
} from "@/lib/account/pickup";
import {
  Field,
  Notice,
  ghostButtonClass,
  inputClass,
  primaryButtonClass,
} from "./ui";

const CARRIERS: CarrierPickup[] = ["ozon", "yandex", "wb"];

export function PickupPointsTab() {
  const { t } = useI18n();
  const [points, setPoints] = useState<SavedPickupPoint[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({
    carrier: "ozon" as CarrierPickup,
    external_id: "",
    name: "",
    address: "",
    city: "",
    postal_code: "",
  });

  async function reload() {
    try {
      setPoints(await listSavedPickupPoints());
    } catch {
      setError(t("account.genericError"));
    }
  }

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function remove(id: string) {
    await deleteSavedPickupPoint(id);
    await reload();
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const saved = await savePickupPoint({
      carrier: form.carrier,
      external_id: form.external_id.trim() || null,
      name: form.name.trim(),
      address: form.address.trim(),
      city: form.city.trim(),
      postal_code: form.postal_code.trim() || null,
    });
    if (!saved) {
      setError(t("account.genericError"));
      return;
    }
    setForm({
      carrier: form.carrier,
      external_id: "",
      name: "",
      address: "",
      city: "",
      postal_code: "",
    });
    setAdding(false);
    await reload();
  }

  if (error) return <Notice tone="error">{error}</Notice>;
  if (!points) {
    return (
      <p className="font-[family-name:var(--font-mono)] text-[15px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        {t("account.loading")}
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-[color:var(--color-mute)]">
        {t("account.pickupIntro")}
      </p>

      {points.length === 0 ? (
        <Notice tone="info">{t("account.pickupEmpty")}</Notice>
      ) : (
        <ul className="divide-y divide-[color:var(--color-ink-3)] border border-[color:var(--color-ink-3)]">
          {points.map((p) => (
            <li
              key={p.id}
              className="flex items-start justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-sm text-[color:var(--color-bone)]">
                  <span className="font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.18em] text-[color:var(--color-brass)]">
                    {p.carrier}
                  </span>{" "}
                  {p.name}
                </p>
                <p className="truncate text-[15px] text-[color:var(--color-mute)]">
                  {[p.city, p.address].filter(Boolean).join(", ")}
                </p>
              </div>
              <button
                type="button"
                onClick={() => remove(p.id)}
                aria-label={t("account.pickupDelete")}
                className="shrink-0 text-[color:var(--color-mute)] transition hover:text-red-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {adding ? (
        <form
          onSubmit={add}
          className="space-y-4 border border-[color:var(--color-ink-3)] p-4"
        >
          <Field label={t("account.pickupCarrier")}>
            <select
              value={form.carrier}
              onChange={(e) =>
                setForm((f) => ({ ...f, carrier: e.target.value as CarrierPickup }))
              }
              className={inputClass}
            >
              {CARRIERS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("account.pickupName")}>
            <input
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label={t("account.pickupCity")}>
            <input
              required
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <Field label={t("account.pickupAddress")}>
            <input
              required
              value={form.address}
              onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              className={inputClass}
            />
          </Field>
          <div className="flex gap-2">
            <button type="submit" className={primaryButtonClass}>
              {t("account.save")}
            </button>
            <button
              type="button"
              onClick={() => setAdding(false)}
              className={ghostButtonClass}
            >
              ×
            </button>
          </div>
        </form>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className={ghostButtonClass}
        >
          {t("account.pickupAdd")}
        </button>
      )}
    </div>
  );
}
