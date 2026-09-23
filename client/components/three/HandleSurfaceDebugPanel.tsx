"use client";

import {
  defaultSurfaceTuning,
  type HandleSurfaceTuning,
} from "@/lib/handle-surface-debug";
import type { Finish } from "@/lib/handles";
import { cn } from "@/lib/utils";
import { useState } from "react";

type Props = {
  finishId: string;
  finish: Finish;
  value: HandleSurfaceTuning;
  onChange: (next: HandleSurfaceTuning) => void;
  className?: string;
};

export function HandleSurfaceDebugPanel({
  finishId,
  finish,
  value,
  onChange,
  className,
}: Props) {
  const [copied, setCopied] = useState(false);
  const defaults = defaultSurfaceTuning(finishId, finish);

  const set = <K extends keyof HandleSurfaceTuning>(key: K, next: HandleSurfaceTuning[K]) =>
    onChange({ ...value, [key]: next });

  const copy = async () => {
    const payload = { finishId, tuning: value };
    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1200);
  };

  return (
    <div
      className={cn(
        "pointer-events-auto absolute bottom-16 right-4 z-20 w-[272px] max-h-[min(68%,620px)] overflow-y-auto rounded-sm border border-[color:var(--color-brass)]/45 bg-[color:var(--color-ink-2)]/95 p-3 font-[family-name:var(--font-mono)] text-[color:var(--color-bone-2)] shadow-lg backdrop-blur",
        className
      )}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="text-[11px] uppercase tracking-[0.22em] text-[color:var(--color-brass)]">
          Texture debug
        </span>
        <button
          type="button"
          onClick={() => onChange(defaults)}
          className="text-[10px] uppercase tracking-[0.18em] text-[color:var(--color-mute)] hover:text-[color:var(--color-brass)]"
        >
          Reset
        </button>
      </div>

      <p className="mb-3 text-[10px] uppercase tracking-[0.16em] text-[color:var(--color-mute)]">
        {finishId} · {finish.label}
      </p>

      <SliderRow
        label="Anisotropy"
        hint="браш"
        value={value.anisotropy}
        min={0}
        max={1}
        step={0.01}
        onChange={(n) => set("anisotropy", n)}
      />
      <SliderRow
        label="Normal"
        hint="рельеф"
        value={value.normalScale}
        min={0}
        max={2}
        step={0.02}
        onChange={(n) => set("normalScale", n)}
      />
      <SliderRow
        label="Mm / tile"
        hint="вдоль"
        value={value.mmPerTile}
        min={30}
        max={160}
        step={1}
        onChange={(n) => set("mmPerTile", n)}
      />
      <SliderRow
        label="Profile tiles"
        hint="профиль"
        value={value.profileTiles}
        min={0.5}
        max={2.5}
        step={0.05}
        onChange={(n) => set("profileTiles", n)}
      />

      <p className="mt-3 mb-1 text-[10px] uppercase tracking-[0.2em] text-[color:var(--color-mute)]">
        Материал
      </p>
      <SliderRow
        label="Metalness"
        value={value.metalness}
        min={0}
        max={1}
        step={0.01}
        onChange={(n) => set("metalness", n)}
      />
      <SliderRow
        label="Roughness"
        hint="x map"
        value={value.roughness}
        min={0}
        max={1}
        step={0.01}
        onChange={(n) => set("roughness", n)}
      />
      <SliderRow
        label="Env"
        hint="HDRI"
        value={value.envMapIntensity}
        min={0}
        max={3}
        step={0.05}
        onChange={(n) => set("envMapIntensity", n)}
      />
      <SliderRow
        label="Clearcoat"
        value={value.clearcoat}
        min={0}
        max={1}
        step={0.01}
        onChange={(n) => set("clearcoat", n)}
      />
      <SliderRow
        label="Coat rough"
        value={value.clearcoatRoughness}
        min={0}
        max={1}
        step={0.01}
        onChange={(n) => set("clearcoatRoughness", n)}
      />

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

function SliderRow({
  label,
  hint,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div className="mb-2">
      <div className="mb-0.5 flex items-baseline justify-between">
        <span className="text-[11px] uppercase tracking-[0.16em]">{label}</span>
        <span className="text-[10px] tabular-nums text-[color:var(--color-mute)]">
          {hint ? `${hint} ` : ""}
          {fmt(value)}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 w-full accent-[color:var(--color-brass)]"
      />
    </div>
  );
}

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(2);
}
