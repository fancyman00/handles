"use client";

import type { OrderDelivery } from "@/lib/account/orders";

/**
 * The buyer's view of the same stages the manager sees in Admin. Yandex orders
 * advance on their own (the carrier reports over the API); the rest move when
 * the manager marks them, and every move also arrives by e-mail.
 */
export function DeliveryStatus({ delivery }: { delivery: OrderDelivery }) {
  const canceled = delivery.stage === "canceled";
  const pickup = delivery.pickup_point;

  return (
    <div className="border border-[color:var(--color-ink-3)] p-4">
      <p className="mb-3 font-[family-name:var(--font-mono)] text-[11px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        Статус доставки
      </p>

      {canceled ? (
        <p className="text-sm text-red-300">{delivery.stage_label}</p>
      ) : (
        <ol className="mb-3 flex flex-wrap items-center gap-x-2 gap-y-1">
          {delivery.steps.map((step, index) => (
            <li key={step.stage} className="flex items-center gap-2">
              <span
                className={`font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.16em] ${
                  step.current
                    ? "text-[color:var(--color-brass)]"
                    : step.done
                      ? "text-[color:var(--color-bone-2)]"
                      : "text-[color:var(--color-mute)]"
                }`}
              >
                {step.label}
              </span>
              {index < delivery.steps.length - 1 && (
                <span className="text-[color:var(--color-mute)]">·</span>
              )}
            </li>
          ))}
        </ol>
      )}

      <p className="text-sm text-[color:var(--color-bone)]">{delivery.note}</p>

      <dl className="mt-3 space-y-1 text-sm text-[color:var(--color-bone-2)]">
        <Row label="Доставка" value={delivery.carrier} />
        {pickup && (
          <Row
            label="Пункт выдачи"
            value={[pickup.name, pickup.address]
              .filter((part, index, all) => part && all.indexOf(part) === index)
              .join(", ")}
          />
        )}
        {delivery.tracking_number && (
          <Row label="Трек-номер" value={delivery.tracking_number} />
        )}
      </dl>

      {delivery.tracking_url && (
        <a
          href={delivery.tracking_url}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-block font-[family-name:var(--font-mono)] text-[12px] uppercase tracking-[0.24em] text-[color:var(--color-brass)]"
        >
          Отследить заказ
        </a>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <dt className="text-[color:var(--color-mute)]">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}
