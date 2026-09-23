"use client";

import {
  DEFAULT_HANDLE_MOUNT_DEBUG,
  poseFacingPartner,
  wrapDeg,
  type HandleMountDebug,
  type HandlePoseDebug,
} from "@/lib/handle-mount-debug";
import { cn } from "@/lib/utils";
import { useState } from "react";

type Slot = "left" | "right";

type Props = {
  value: HandleMountDebug;
  onChange: (next: HandleMountDebug) => void;
  pair: boolean;
  defaults?: HandleMountDebug;
};

export function HandleMountDebugPanel({
  value,
  onChange,
  pair,
  defaults = DEFAULT_HANDLE_MOUNT_DEBUG,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [slot, setSlot] = useState<Slot>("left");
  const active: Slot = pair ? slot : "left";
  const pose = value[active];

  const setPose = (next: HandlePoseDebug) =>
    onChange({ ...value, [active]: next });

  const nudgeRot = (key: keyof Omit<HandlePoseDebug, "offsetMm">, delta: number) =>
    setPose({ ...pose, [key]: wrapDeg(pose[key] + delta) });

  const setOffset = (axis: "x" | "y" | "z", next: number) =>
    setPose({ ...pose, offsetMm: { ...pose.offsetMm, [axis]: next } });

  const copy = async () => {
    await navigator.clipboard.writeText(JSON.stringify(value, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div className="pointer-events-auto absolute bottom-16 left-4 z-20 w-[252px] max-h-[min(68%,560px)] overflow-y-auto rounded-sm border border-[color:var(--color-brass)]/45 bg-[color:var(--color-ink-2)]/95 p-3 font-[family-name:var(--font-mono)] text-[color:var(--color-bone-2)] shadow-lg backdrop-blur">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-brass)]">
          Mount debug
        </span>
        <button
          type="button"
          onClick={() =>
            onChange({
              ...defaults,
              left: { ...defaults.left, offsetMm: { ...defaults.left.offsetMm } },
              right: {
                ...defaults.right,
                offsetMm: { ...defaults.right.offsetMm },
              },
            })
          }
          className="text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)]"
        >
          Reset
        </button>
      </div>

      {pair && (
        <div className="mb-3 grid grid-cols-2 gap-1">
          {(["left", "right"] as const).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setSlot(id)}
              className={cn(
                "rounded-[2px] border px-2 py-1 text-[10px] uppercase tracking-[0.18em]",
                active === id
                  ? "border-[color:var(--color-brass)] bg-[color:var(--color-brass)]/15 text-[color:var(--color-brass)]"
                  : "border-[color:var(--color-ink-3)] text-[color:var(--color-mute)]"
              )}
            >
              {id === "left" ? "Левая" : "Правая"}
            </button>
          ))}
        </div>
      )}

      <AxisRow
        label="Pitch X"
        hint="камера"
        value={pose.pitchDeg}
        onNudge={(d) => nudgeRot("pitchDeg", d)}
        onSlide={(n) => setPose({ ...pose, pitchDeg: n })}
      />
      <AxisRow
        label="Yaw Y"
        hint="в стороны"
        value={pose.yawDeg}
        onNudge={(d) => nudgeRot("yawDeg", d)}
        onSlide={(n) => setPose({ ...pose, yawDeg: n })}
      />
      <AxisRow
        label="Roll Z"
        hint="кромка"
        value={pose.rollDeg}
        onNudge={(d) => nudgeRot("rollDeg", d)}
        onSlide={(n) => setPose({ ...pose, rollDeg: n })}
      />
      <AxisRow
        label="Profile X"
        hint="губа"
        value={pose.profileDeg}
        onNudge={(d) => nudgeRot("profileDeg", d)}
        onSlide={(n) => setPose({ ...pose, profileDeg: n })}
      />

      <p className="mt-3 mb-1 text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        Смещение мм · {pair ? (active === "left" ? "левая" : "правая") : "ручка"}
      </p>
      {(["x", "y", "z"] as const).map((axis) => (
        <OffsetRow
          key={axis}
          axis={axis}
          value={pose.offsetMm[axis]}
          onChange={(n) => setOffset(axis, n)}
        />
      ))}

      {pair && (
        <button
          type="button"
          onClick={() =>
            onChange({
              ...value,
              right: poseFacingPartner(value.left),
            })
          }
          className="mt-3 w-full rounded-[2px] border border-[color:var(--color-ink-3)] px-2 py-1.5 text-[10px] uppercase tracking-[0.16em] hover:border-[color:var(--color-brass)]/60"
        >
          Правая креплением к левой
        </button>
      )}

      <label className="mt-2 flex items-center gap-2 text-[11px] uppercase tracking-[0.16em]">
        <input
          type="checkbox"
          checked={value.showAxes}
          onChange={(e) => onChange({ ...value, showAxes: e.target.checked })}
        />
        Оси XYZ
      </label>

      <button
        type="button"
        onClick={copy}
        className={cn(
          "mt-3 w-full rounded-[2px] border px-2 py-1.5 text-[10px] uppercase tracking-[0.2em] transition",
          copied
            ? "border-[color:var(--color-brass)] text-[color:var(--color-brass)]"
            : "border-[color:var(--color-ink-3)] hover:border-[color:var(--color-brass)]/60"
        )}
      >
        {copied ? "Скопировано" : "Копировать JSON"}
      </button>
    </div>
  );
}

function AxisRow({
  label,
  hint,
  value,
  onNudge,
  onSlide,
}: {
  label: string;
  hint: string;
  value: number;
  onNudge: (delta: number) => void;
  onSlide: (value: number) => void;
}) {
  return (
    <div className="mb-2">
      <div className="mb-0.5 flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.16em]">{label}</span>
        <span className="text-[10px] text-[color:var(--color-mute)]">
          {hint} {fmt(value)}°
        </span>
      </div>
      <div className="flex items-center gap-1">
        <button type="button" className={stepClass} onClick={() => onNudge(-90)}>
          −90
        </button>
        <input
          type="range"
          min={-180}
          max={180}
          step={1}
          value={sliderDeg(value)}
          onChange={(e) => onSlide(Number(e.target.value))}
          className="h-1 w-full accent-[color:var(--color-brass)]"
        />
        <button type="button" className={stepClass} onClick={() => onNudge(90)}>
          +90
        </button>
      </div>
    </div>
  );
}

function OffsetRow({
  axis,
  value,
  onChange,
}: {
  axis: "x" | "y" | "z";
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="mb-1 flex items-center gap-1">
      <span className="w-4 text-[11px] uppercase text-[color:var(--color-brass)]">{axis}</span>
      <button type="button" className={stepClass} onClick={() => onChange(value - 1)}>
        −
      </button>
      <input
        type="range"
        min={-40}
        max={40}
        step={0.5}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-full accent-[color:var(--color-brass)]"
      />
      <button type="button" className={stepClass} onClick={() => onChange(value + 1)}>
        +
      </button>
      <span className="w-8 text-right text-[10px] tabular-nums">{value}</span>
    </div>
  );
}

const stepClass =
  "shrink-0 rounded-[2px] border border-[color:var(--color-ink-3)] px-1.5 py-0.5 text-[10px] uppercase tracking-wider hover:border-[color:var(--color-brass)]/50";

function sliderDeg(deg: number) {
  const wrapped = wrapDeg(deg);
  return wrapped === 180 ? 180 : wrapped;
}

function fmt(deg: number) {
  const n = wrapDeg(deg);
  return Number.isInteger(n) ? String(n) : n.toFixed(0);
}
