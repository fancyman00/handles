"use client";

import { useEffect, useId, useRef, useState } from "react";

export type YandexWidgetPickupPoint = {
  id: string;
  name: string;
  address: string;
  city: string;
  postalCode: string;
  latitude: number | null;
  longitude: number | null;
};

type YaDeliveryApi = {
  createWidget(options: {
    containerId: string;
    params: Record<string, unknown>;
  }): void;
};

declare global {
  interface Window {
    YaDelivery?: YaDeliveryApi;
  }
}

const SCRIPT_ID = "yandex-delivery-pvz-widget";
// The Yandex CDN occasionally terminates browser downloads before the declared
// content length is reached. The same-origin route buffers and validates it.
const SCRIPT_URL = "/yandex-delivery-widget.js?proxy=2";

export function YandexPickupWidget({
  city = "Москва",
  selectedPoint,
  onSelect,
}: {
  city?: string;
  selectedPoint: YandexWidgetPickupPoint | null;
  onSelect: (point: YandexWidgetPickupPoint) => void;
}) {
  const reactId = useId();
  const containerId = `yandex-delivery-widget-${reactId.replace(/[^a-z0-9]/gi, "")}`;
  const [error, setError] = useState<string | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const widgetCity = city.trim() || "Москва";

  useEffect(() => {
    let active = true;
    let started = false;

    const start = () => {
      if (!active || started || !window.YaDelivery) return;
      started = true;
      try {
        setError(null);
        window.YaDelivery.createWidget({
          containerId,
          params: {
            city: widgetCity,
            size: { height: "480px", width: "100%" },
            show_select_button: true,
            filter: {
              type: ["pickup_point", "terminal"],
              payment_methods: ["already_paid"],
              payment_methods_filter: "or",
            },
          },
        });
      } catch (reason) {
        setError(
          reason instanceof Error
            ? reason.message
            : "Не удалось открыть карту пунктов выдачи."
        );
      }
    };

    const handlePointSelected = (event: Event) => {
      const detail = (event as CustomEvent<Record<string, unknown>>).detail ?? {};
      const address = recordValue(detail.address);
      const position = recordValue(detail.position);
      const id = stringValue(detail.id);
      if (!id) return;
      onSelectRef.current({
        id,
        name: stringValue(detail.name ?? detail.title) || "Пункт выдачи Яндекс",
        address: stringValue(
          address.full_address ?? detail.full_address ?? detail.address
        ),
        city: stringValue(
          address.locality ?? address.city ?? detail.locality ?? detail.city
        ),
        postalCode: stringValue(
          address.postal_code ?? address.zip_code ?? detail.postal_code
        ),
        latitude: numberValue(position.latitude ?? detail.latitude),
        longitude: numberValue(position.longitude ?? detail.longitude),
      });
    };

    document.addEventListener("YaNddWidgetPointSelected", handlePointSelected);
    document.addEventListener("YaNddWidgetLoad", start);

    const existing = document.getElementById(SCRIPT_ID) as HTMLScriptElement | null;
    if (window.YaDelivery) {
      start();
    } else if (existing) {
      existing.addEventListener("load", start, { once: true });
    } else {
      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = SCRIPT_URL;
      script.async = true;
      script.addEventListener("load", start, { once: true });
      script.addEventListener(
        "error",
        () => setError("Не удалось загрузить виджет Яндекс Доставки."),
        { once: true }
      );
      document.head.appendChild(script);
    }

    return () => {
      active = false;
      document.removeEventListener("YaNddWidgetPointSelected", handlePointSelected);
      document.removeEventListener("YaNddWidgetLoad", start);
      existing?.removeEventListener("load", start);
    };
  }, [containerId, widgetCity]);

  return (
    <div className="space-y-3">
      <div
        id={containerId}
        className="min-h-[480px] overflow-hidden rounded-[2px] bg-white"
      />
      {selectedPoint ? (
        <p className="rounded-[2px] border border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/5 px-4 py-3 text-sm text-[color:var(--color-bone)]">
          Выбрано: {selectedPoint.name}
          {selectedPoint.address ? ` — ${selectedPoint.address}` : ""}
        </p>
      ) : null}
      {error ? <p className="text-sm text-red-300">{error}</p> : null}
    </div>
  );
}

function recordValue(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function stringValue(value: unknown) {
  return typeof value === "string" ? value.trim() : value == null ? "" : String(value);
}

function numberValue(value: unknown) {
  const result = Number(value);
  return Number.isFinite(result) ? result : null;
}
