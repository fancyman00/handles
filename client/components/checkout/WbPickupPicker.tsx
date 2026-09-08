"use client";

import { cn } from "@/lib/utils";

type WbPickupPickerProps = {
  city: string;
  address: string;
  onCityChange: (city: string) => void;
  onAddressChange: (address: string) => void;
  labels: {
    city: string;
    address: string;
    hint: string;
    openOnMap: string;
  };
  inputClass: string;
};

function wbMapsUrl(city: string, address: string) {
  const query = [city, address, "Wildberries пункт выдачи"]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(", ");
  return `https://yandex.ru/maps/?text=${encodeURIComponent(query || "Wildberries пункт выдачи")}`;
}

export function WbPickupPicker({
  city,
  address,
  onCityChange,
  onAddressChange,
  labels,
  inputClass,
}: WbPickupPickerProps) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-[color:var(--color-mute)]">{labels.hint}</p>
      <label className="block">
        <span className="mb-1 block font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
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
        <span className="mb-1 block font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.25em] text-[color:var(--color-mute)]">
          {labels.address}
        </span>
        <input
          required
          value={address}
          onChange={(e) => onAddressChange(e.target.value)}
          className={inputClass}
          placeholder="Улица, дом — как в приложении WB"
        />
      </label>
      {(city.trim() || address.trim()) && (
        <a
          href={wbMapsUrl(city, address)}
          target="_blank"
          rel="noopener noreferrer"
          className={cn(
            "inline-flex min-h-[44px] items-center font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.2em]",
            "text-[color:var(--color-brass)] underline-offset-4 hover:underline"
          )}
        >
          {labels.openOnMap}
        </a>
      )}
    </div>
  );
}
