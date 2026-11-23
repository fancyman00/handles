"use client";

import { cn } from "@/lib/utils";

/**
 * City + address typed by hand, for the carriers we ship to manually.
 *
 * Neither Wildberries nor Ozon gives us a usable point list at checkout: WB has
 * no public API at all, and the Ozon list needs a live Seller API key. The
 * buyer copies the address out of the carrier's own app instead, and the
 * manager ships against that string.
 */
function pickupMapsUrl(city: string, address: string, carrierLabel: string) {
  const query = [city, address, carrierLabel]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
  return `https://yandex.ru/maps/?text=${encodeURIComponent(query || carrierLabel)}`;
}

export function ManualPickupPicker({
  city,
  address,
  carrierLabel,
  onCityChange,
  onAddressChange,
  labels,
  inputClass,
}: {
  city: string;
  address: string;
  /** Appended to the maps query, e.g. "Wildberries пункт выдачи". */
  carrierLabel: string;
  onCityChange: (city: string) => void;
  onAddressChange: (address: string) => void;
  labels: {
    city: string;
    address: string;
    hint: string;
    placeholder: string;
    openOnMap: string;
  };
  inputClass: string;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-[color:var(--color-mute)]">{labels.hint}</p>
      <label className="block">
        <span className="mb-1 block font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
          {labels.city}
        </span>
        <input
          required
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
          className={inputClass}
        />
      </label>
      <label className="block">
        <span className="mb-1 block font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
          {labels.address}
        </span>
        <input
          required
          value={address}
          onChange={(e) => onAddressChange(e.target.value)}
          className={inputClass}
          placeholder={labels.placeholder}
        />
      </label>
      {(city.trim() || address.trim()) && (
        <a
          href={pickupMapsUrl(city, address, carrierLabel)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "inline-flex min-h-[44px] items-center font-[family-name:var(--font-mono)] text-[13px] uppercase tracking-[0.2em]",
            "text-[color:var(--color-brass)] underline-offset-4 hover:underline"
          )}
        >
          {labels.openOnMap}
        </a>
      )}
    </div>
  );
}
