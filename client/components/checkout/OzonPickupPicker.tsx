"use client";

import { useCallback, useEffect, useState } from "react";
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

function mapsUrl(point: OzonPickupPoint) {
  if (point.latitude == null || point.longitude == null) return null;
  const label = encodeURIComponent(point.address || point.name);
  return `https://yandex.ru/maps/?pt=${point.longitude},${point.latitude}&z=16&text=${label}`;
}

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
    addressFilter?: string;
    listHint?: string;
    openOnMap?: string;
  };
}) {
  const [points, setPoints] = useState<OzonPickupPoint[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queryCity, setQueryCity] = useState(city || "Москва");
  const [addressQuery, setAddressQuery] = useState("");

  useEffect(() => {
    setQueryCity(city || "Москва");
  }, [city]);

  const loadPoints = useCallback(
    async (input: { city: string; query?: string }) => {
      const trimmed = input.city.trim();
      if (!trimmed) return;
      setLoading(true);
      setError(null);
      try {
        const response = await createMedusaSdk().client.fetch<{
          pickup_points?: OzonPickupPoint[];
          message?: string;
        }>("/store/delivery/ozon/pickup-points", {
          method: "POST",
          body: {
            city: trimmed,
            query: input.query?.trim() || undefined,
            limit: 80,
          },
        });
        const next = Array.isArray(response.pickup_points)
          ? response.pickup_points
          : [];
        setPoints(next);
        if (!next.length) {
          setError(labels.empty);
        } else {
          setError(null);
        }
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
    },
    [labels.empty, labels.error]
  );

  useEffect(() => {
    void loadPoints({ city: queryCity });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="space-y-3">
      <p className="text-sm text-[color:var(--color-mute)]">{labels.hint}</p>
      {labels.listHint ? (
        <p className="text-xs text-[color:var(--color-mute)]">{labels.listHint}</p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <input
          value={queryCity}
          onChange={(event) => {
            setQueryCity(event.target.value);
            onCityChange(event.target.value);
          }}
          placeholder={labels.city}
          className="min-w-[140px] flex-1 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)] px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
        />
        <input
          value={addressQuery}
          onChange={(event) => setAddressQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              void loadPoints({ city: queryCity, query: addressQuery });
            }
          }}
          placeholder={labels.addressFilter ?? "Улица или район"}
          className="min-w-[160px] flex-1 rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)] px-3 py-2 font-[family-name:var(--font-body)] text-sm text-[color:var(--color-bone)] focus:border-[color:var(--color-brass)] focus:outline-none"
        />
        <button
          type="button"
          disabled={loading || !queryCity.trim()}
          onClick={() => void loadPoints({ city: queryCity, query: addressQuery })}
          className="rounded-[2px] border border-[color:var(--color-brass)] px-4 py-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-brass)] disabled:opacity-50"
        >
          {loading ? "…" : labels.search}
        </button>
      </div>

      <div className="rounded-[2px] border border-[color:var(--color-ink-3)] bg-[color:var(--color-ink)]">
        <div className="border-b border-[color:var(--color-ink-3)] px-3 py-2 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
          {loading ? labels.loading : `${points.length} ПВЗ`}
        </div>
        <ul className="max-h-[420px] space-y-2 overflow-y-auto p-2">
          {points.map((point) => {
            const active = selectedPoint?.id === point.id;
            const externalMap = mapsUrl(point);
            return (
              <li key={point.id}>
                {/* The map link is a sibling of the select button, not a child:
                    an <a> inside a <button> is invalid, and on touch the tap
                    landed on whichever the browser felt like. */}
                <div
                  className={cn(
                    "rounded-[2px] border transition",
                    active
                      ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/10"
                      : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/50"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelect(point)}
                    aria-pressed={active}
                    className="w-full px-3 pb-2 pt-3 text-left"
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
                  {externalMap ? (
                    <a
                      href={externalMap}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] items-center px-3 pb-1 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.16em] text-[color:var(--color-brass)] underline-offset-2 hover:underline"
                    >
                      {labels.openOnMap ?? "Открыть на карте"}
                    </a>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      </div>

      {error && !loading ? (
        <p className="text-sm text-red-300">{error}</p>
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

export { OzonPickupPicker as OzonPickupWidget };
