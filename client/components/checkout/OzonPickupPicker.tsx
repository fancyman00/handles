"use client";

import { useEffect, useState } from "react";
import { createMedusaSdk } from "@/lib/sdk";
import { cn } from "@/lib/utils";

export type OzonPickupPoint = {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
};

export function OzonPickupPicker({
  city,
  selectedPoint,
  onSelect,
  onCityChange,
  labels,
}: {
  city: string;
  selectedPoint: OzonPickupPoint | null;
  onSelect: (point: OzonPickupPoint) => void;
  onCityChange: (city: string) => void;
  labels: {
    city: string;
    hint: string;
    loading: string;
    empty: string;
    error: string;
    search: string;
  };
}) {
  const [points, setPoints] = useState<OzonPickupPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryCity, setQueryCity] = useState(city || "Москва");

  useEffect(() => {
    setQueryCity(city || "Москва");
  }, [city]);

  const loadPoints = async (nextCity: string) => {
    const trimmed = nextCity.trim();
    if (!trimmed) return;
    setLoading(true);
    setError(null);
    try {
      const response = await createMedusaSdk().client.fetch<{
        pickup_points?: OzonPickupPoint[];
        message?: string;
      }>("/store/delivery/ozon/pickup-points", {
        method: "POST",
        body: { city: trimmed },
      });
      const next = Array.isArray(response.pickup_points)
        ? response.pickup_points
        : [];
      setPoints(next);
      if (!next.length) setError(labels.empty);
    } catch (reason) {
      setPoints([]);
      setError(
        reason instanceof Error && reason.message
          ? reason.message
          : labels.error
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPoints(queryCity);
    // Initial load for the current city only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <p className="text-sm text-[color:var(--color-mute)]">{labels.hint}</p>
      <div className="flex gap-2">
        <input
          value={queryCity}
          onChange={(event) => {
            setQueryCity(event.target.value);
            onCityChange(event.target.value);
          }}
          placeholder={labels.city}
          className="min-w-0 flex-1 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)] px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
        />
        <button
          type="button"
          disabled={loading || !queryCity.trim()}
          onClick={() => void loadPoints(queryCity)}
          className="rounded-[2px] border border-[color:var(--color-brass)] px-4 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] disabled:opacity-50"
        >
          {loading ? "…" : labels.search}
        </button>
      </div>

      {loading ? (
        <p className="text-sm text-[color:var(--color-mute)]">{labels.loading}</p>
      ) : null}

      {error && !loading ? (
        <p className="text-sm text-red-300">{error}</p>
      ) : null}

      {points.length > 0 ? (
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {points.map((point) => {
            const active = selectedPoint?.id === point.id;
            return (
              <li key={point.id}>
                <button
                  type="button"
                  onClick={() => onSelect(point)}
                  className={cn(
                    "w-full rounded-[2px] border px-3 py-3 text-left transition",
                    active
                      ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10"
                      : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  <span className="block font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)]">
                    {point.name}
                  </span>
                  {point.address ? (
                    <span className="mt-1 block text-xs text-[color:var(--color-mute)]">
                      {point.address}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {selectedPoint ? (
        <p className="rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/5 px-4 py-3 text-sm text-[color:var(--color-bone)]">
          Выбрано: {selectedPoint.name}
          {selectedPoint.address ? ` — ${selectedPoint.address}` : ""}
        </p>
      ) : null}
    </div>
  );
}
