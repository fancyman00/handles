"use client";

import {
  DEFAULT_HANDLES_MOUNTING,
  formatMountingLabel,
  mountingGuideForSizes,
  type HandleMountingEntry,
} from "@/lib/handle-mounting";
import { useI18n } from "@/lib/i18n/provider";

type Props = {
  entries?: HandleMountingEntry[];
  sizesMm?: number[];
  highlightMm?: number;
  compact?: boolean;
  className?: string;
};

export function MountingTable({
  entries,
  sizesMm,
  highlightMm,
  compact,
  className = "",
}: Props) {
  const { t } = useI18n();
  const mm = t("common.mm");
  const rows = sizesMm?.length
    ? mountingGuideForSizes(sizesMm, entries ?? DEFAULT_HANDLES_MOUNTING)
    : entries?.length
      ? [...entries].sort((a, b) => a.lengthMm - b.lengthMm)
      : DEFAULT_HANDLES_MOUNTING;

  return (
    <div
      className={`overflow-hidden rounded-[2px] border border-[color:var(--color-ink-3)] ${className}`}
    >
      <table className="w-full border-collapse text-left">
        <thead>
          <tr className="border-b border-[color:var(--color-ink-3)] bg-[color:var(--color-ink-2)] font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
            <th className={`font-normal ${compact ? "px-3 py-2.5" : "px-4 py-3"}`}>
              {t("mounting.colLength")}
            </th>
            <th className={`font-normal ${compact ? "px-3 py-2.5" : "px-4 py-3"}`}>
              {t("mounting.colFastening")}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const active = highlightMm === row.lengthMm;
            return (
              <tr
                key={row.lengthMm}
                className={`border-b border-[color:var(--color-ink-3)] last:border-b-0 transition ${
                  active
                    ? "bg-[color:var(--color-brass)]/10"
                    : "hover:bg-[color:var(--color-ink-2)]/60"
                }`}
              >
                <td
                  className={`font-[family-name:var(--font-mono)] tabular-nums tracking-[0.08em] ${
                    compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm"
                  } ${active ? "text-[color:var(--color-brass)]" : "text-[color:var(--color-bone)]"}`}
                >
                  {row.lengthMm} {mm}
                </td>
                <td
                  className={`font-[family-name:var(--font-body)] ${
                    compact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm"
                  } ${active ? "text-[color:var(--color-brass)]" : "text-[color:var(--color-bone-2)]"}`}
                >
                  {formatMountingLabel(row, t, mm)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
