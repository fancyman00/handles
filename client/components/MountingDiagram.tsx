"use client";

import { useId, useMemo, useState } from "react";
import {
  DEFAULT_HANDLES_MOUNTING,
  mountingGuideForSizes,
  type HandleMountingEntry,
} from "@/lib/handle-mounting";
import { useI18n } from "@/lib/i18n/provider";

/** Hole centres, in mm from the left end of the handle. */
export function holePositionsMm(entry: HandleMountingEntry): number[] {
  const L = entry.lengthMm;
  if (entry.pitchMm && entry.pitchMm > 0) {
    const count = Math.max(2, Math.floor((L - 16) / entry.pitchMm) + 1);
    const span = (count - 1) * entry.pitchMm;
    const start = (L - span) / 2;
    return Array.from({ length: count }, (_, i) => start + i * entry.pitchMm!);
  }
  if (entry.centresMm && entry.centresMm > 0) {
    const a = (L - entry.centresMm) / 2;
    const b = a + entry.centresMm;
    return entry.centerFastener ? [a, (a + b) / 2, b] : [a, b];
  }
  return [];
}

const VB_W = 1000;
const VB_H = 232;
const BAR_X0 = 78;
/** Right edge of the drawing area — reached only by the longest handle in the set. */
const BAR_X_MAX = 890;
const BAR_CY = 104;
const DIM_TOP_Y = 38;
const DIM_BOTTOM_Y = 186;
/** Long bars are only ~15 mm tall; keep them readable without lying about length. */
const MIN_BAR_H = 18;
const MAX_BAR_H = 56;
/** Screw hole, mm. */
const HOLE_DIA_MM = 5;
const DEFAULT_WIDTH_MM = 17;

/** LORA has softly rounded ends, CADO is cut square. */
export type EndStyle = "rounded" | "straight";

const END_RADIUS: Record<EndStyle, number> = { rounded: 0.34, straight: 0.06 };

type DiagramProps = {
  entry: HandleMountingEntry;
  /** Handle width (the short side of the face), mm. */
  widthMm?: number;
  /**
   * Longest handle shown alongside this one. It sets the reference the drawing
   * is scaled against, so a 146 bar really is drawn shorter than a 1180 one.
   */
  maxLengthMm?: number;
  endStyle?: EndStyle;
  className?: string;
};

export function MountingDiagram({
  entry,
  widthMm,
  maxLengthMm,
  endStyle = "rounded",
  className = "",
}: DiagramProps) {
  const { t } = useI18n();
  const mm = t("common.mm");
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const arrow = `arr-${uid}`;

  const L = entry.lengthMm;
  const maxL = Math.max(maxLengthMm ?? L, L);
  // Longer really is drawn longer, but the ratio is compressed by a square root:
  // at true scale a 146 bar next to a 1180 one shrinks to 12% of the width and
  // its dimensions stop being readable.
  const drawnWidth = (BAR_X_MAX - BAR_X0) * Math.sqrt(L / maxL);
  const scale = drawnWidth / L;
  const toX = (posMm: number) => BAR_X0 + posMm * scale;
  const barX1 = toX(L);
  const barH = Math.min(
    MAX_BAR_H,
    Math.max(MIN_BAR_H, (widthMm ?? DEFAULT_WIDTH_MM) * scale)
  );
  const barY0 = BAR_CY - barH / 2;
  const barY1 = BAR_CY + barH / 2;
  const radius = barH * END_RADIUS[endStyle];

  const holes = holePositionsMm(entry);
  const holeXs = holes.map(toX);
  const edgeMm = holes.length ? Math.round(holes[0]) : null;
  const holeR = Math.min(
    barH * 0.3,
    Math.max(4, ((HOLE_DIA_MM / 2) * scale * 3) / 2)
  );
  const dimRightX = Math.min(barX1 + 40, VB_W - 54);

  return (
    <div className={className}>
      <svg
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        className="w-full"
        role="img"
        aria-label={`${L} ${mm}`}
      >
        <defs>
          <marker
            id={arrow}
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M0,1 L10,5 L0,9 z" fill="currentColor" />
          </marker>
        </defs>

        <g className="text-[color:var(--color-mute)]">
          {/* Extension lines: ends of the bar and every hole centre */}
          <g stroke="currentColor" strokeWidth="1" opacity="0.5">
            <line x1={BAR_X0} y1={barY0 - 6} x2={BAR_X0} y2={DIM_TOP_Y - 10} />
            <line x1={barX1} y1={barY0 - 6} x2={barX1} y2={DIM_TOP_Y - 10} />
            <line x1={BAR_X0} y1={barY1 + 6} x2={BAR_X0} y2={DIM_BOTTOM_Y + 10} />
            {widthMm ? (
              <>
                <line x1={barX1 + 6} y1={barY0} x2={dimRightX + 10} y2={barY0} />
                <line x1={barX1 + 6} y1={barY1} x2={dimRightX + 10} y2={barY1} />
              </>
            ) : null}
            {holeXs.map((x, i) => (
              <line key={i} x1={x} y1={barY0 + 4} x2={x} y2={DIM_BOTTOM_Y + 10} />
            ))}
          </g>

          {/* Overall length */}
          <Dim
            kind="h"
            from={BAR_X0}
            to={barX1}
            at={DIM_TOP_Y}
            marker={arrow}
            label={`${L}`}
          />

          {/* Width (short side) */}
          {widthMm ? (
            <Dim
              kind="v"
              from={barY0}
              to={barY1}
              at={dimRightX}
              marker={arrow}
              label={`${widthMm}`}
            />
          ) : null}

          {/* Edge offset + hole spacing */}
          {holeXs.length ? (
            <>
              <Dim
                kind="h"
                from={BAR_X0}
                to={holeXs[0]}
                at={DIM_BOTTOM_Y}
                marker={arrow}
                label={`${edgeMm}`}
                outward
              />
              {holeXs.length === 2 || (entry.centresMm && entry.centerFastener) ? (
                <Dim
                  kind="h"
                  from={holeXs[0]}
                  to={holeXs[holeXs.length - 1]}
                  at={DIM_BOTTOM_Y}
                  marker={arrow}
                  label={`${entry.centresMm ?? Math.round(holes[holes.length - 1] - holes[0])}`}
                  accent
                />
              ) : (
                holeXs.slice(1).map((x, i) => (
                  <Dim
                    key={i}
                    kind="h"
                    from={holeXs[i]}
                    to={x}
                    at={DIM_BOTTOM_Y}
                    marker={arrow}
                    label={`${Math.round(holes[i + 1] - holes[i])}`}
                    accent
                  />
                ))
              )}
            </>
          ) : null}
        </g>

        {/* The handle itself */}
        <rect
          x={BAR_X0}
          y={barY0}
          width={barX1 - BAR_X0}
          height={barH}
          rx={radius}
          className="fill-[color:var(--color-ink-2)] stroke-[color:var(--color-bone-2)]"
          strokeWidth="1.5"
        />
        {holeXs.map((x, i) => (
          <g key={i} className="stroke-[color:var(--color-brass)]" strokeWidth="1.25" fill="none">
            <circle cx={x} cy={BAR_CY} r={holeR} />
            <circle cx={x} cy={BAR_CY} r={holeR * 0.45} />
            <line x1={x - holeR} y1={BAR_CY} x2={x + holeR} y2={BAR_CY} />
            <line x1={x} y1={BAR_CY - holeR} x2={x} y2={BAR_CY + holeR} />
          </g>
        ))}
      </svg>

      <p className="mt-3 font-[family-name:var(--font-mono)] text-[10px] uppercase tracking-[0.22em] text-[color:var(--color-mute)]">
        {t("mounting.diagramNote", { unit: mm })}
      </p>
      <p className="mt-1.5 max-w-xl font-[family-name:var(--font-body)] text-[10px] leading-snug text-[color:var(--color-mute)] opacity-45">
        {t("mounting.diagramDisclaimer")}
      </p>
    </div>
  );
}

type DimProps = {
  kind: "h" | "v";
  from: number;
  to: number;
  at: number;
  marker: string;
  label: string;
  /** Draw arrows pointing inward from outside — for very short spans. */
  outward?: boolean;
  accent?: boolean;
};

function Dim({ kind, from, to, at, marker, label, outward, accent }: DimProps) {
  const short = Math.abs(to - from) < 60;
  const markerProps =
    outward || short
      ? {}
      : { markerStart: `url(#${marker})`, markerEnd: `url(#${marker})` };
  const textClass = `font-[family-name:var(--font-mono)] ${
    accent ? "fill-[color:var(--color-brass)]" : "fill-[color:var(--color-bone-2)]"
  }`;

  if (kind === "h") {
    return (
      <g>
        <line
          x1={from}
          y1={at}
          x2={to}
          y2={at}
          stroke="currentColor"
          strokeWidth="1.25"
          {...markerProps}
        />
        {outward || short ? (
          <g stroke="currentColor" strokeWidth="1.25">
            <line x1={from - 22} y1={at} x2={from} y2={at} markerStart={`url(#${marker})`} />
            <line x1={to + 22} y1={at} x2={to} y2={at} markerStart={`url(#${marker})`} />
          </g>
        ) : null}
        {/* A short span has no room for its label between the arrows. */}
        <text
          x={short ? from - 28 : (from + to) / 2}
          y={short ? at + 9 : at - 12}
          textAnchor={short ? "end" : "middle"}
          fontSize="26"
          letterSpacing="1.5"
          className={textClass}
        >
          {label}
        </text>
      </g>
    );
  }

  // A thin bar leaves no room for arrowheads between its faces.
  const textX = at + (short ? 30 : 18);
  const textY = (from + to) / 2 + 9;
  return (
    <g>
      <line
        x1={at}
        y1={from}
        x2={at}
        y2={to}
        stroke="currentColor"
        strokeWidth="1.25"
        {...(short
          ? {}
          : { markerStart: `url(#${marker})`, markerEnd: `url(#${marker})` })}
      />
      {short ? (
        <g stroke="currentColor" strokeWidth="1.25">
          <line x1={at} y1={from - 24} x2={at} y2={from} markerStart={`url(#${marker})`} />
          <line x1={at} y1={to + 24} x2={at} y2={to} markerStart={`url(#${marker})`} />
        </g>
      ) : null}
      <text
        x={textX}
        y={textY}
        textAnchor="middle"
        fontSize="26"
        letterSpacing="1.5"
        className={textClass}
        transform={`rotate(-90 ${textX} ${textY})`}
      >
        {label}
      </text>
    </g>
  );
}

type ExplorerProps = {
  entries?: HandleMountingEntry[];
  sizesMm?: number[];
  widthMm?: number;
  endStyle?: EndStyle;
  initialMm?: number;
  className?: string;
};

/** Size picker + drawing, for pages that used to show the whole size table. */
export function MountingExplorer({
  entries,
  sizesMm,
  widthMm,
  endStyle,
  initialMm,
  className = "",
}: ExplorerProps) {
  const { t } = useI18n();
  const mm = t("common.mm");
  const rows = useMemo(
    () =>
      sizesMm?.length
        ? mountingGuideForSizes(sizesMm, entries ?? DEFAULT_HANDLES_MOUNTING)
        : entries?.length
          ? [...entries].sort((a, b) => a.lengthMm - b.lengthMm)
          : DEFAULT_HANDLES_MOUNTING,
    [entries, sizesMm]
  );
  const [selected, setSelected] = useState<number | null>(initialMm ?? null);
  const active =
    rows.find((r) => r.lengthMm === (selected ?? initialMm)) ??
    rows[Math.min(2, rows.length - 1)] ??
    rows[0];
  const maxLengthMm = rows.reduce((m, r) => Math.max(m, r.lengthMm), 0);

  if (!active) return null;

  return (
    <div className={className}>
      <div className="flex flex-wrap gap-2">
        {rows.map((row) => {
          const on = row.lengthMm === active.lengthMm;
          return (
            <button
              key={row.lengthMm}
              type="button"
              onClick={() => setSelected(row.lengthMm)}
              aria-pressed={on}
              className={`rounded-[2px] border px-3 py-1.5 font-[family-name:var(--font-mono)] text-[11px] tabular-nums tracking-[0.14em] transition ${
                on
                  ? "border-[color:var(--color-brass)] text-[color:var(--color-brass)]"
                  : "border-[color:var(--color-ink-3)] text-[color:var(--color-mute)] hover:border-[color:var(--color-bone-2)] hover:text-[color:var(--color-bone-2)]"
              }`}
            >
              {row.lengthMm} {mm}
            </button>
          );
        })}
      </div>
      <MountingDiagram
        entry={active}
        widthMm={widthMm}
        maxLengthMm={maxLengthMm}
        endStyle={endStyle}
        className="mt-6"
      />
    </div>
  );
}
