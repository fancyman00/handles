"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

const FINISH_IDS = [
  "matte-gold",
  "brushed-silver",
  "matte-black",
  "matte-black-premium",
  "matte-white",
] as const;
const MODEL_OPTIONS = [
  { id: "curved", label: "Curved", prefix: "ruchka" },
  { id: "straight", label: "Straight", prefix: "ruchka_pryamaya" },
] as const;

const SurfaceCanvas = dynamic(() => import("./SurfaceCanvas"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[70vh] items-center justify-center rounded-xl border border-white/10 bg-[#2a2e33] text-sm text-white/50">
      Loading 3D…
    </div>
  ),
});

export default function HandleSurfacePreviewPage() {
  const [finishId, setFinishId] =
    useState<(typeof FINISH_IDS)[number]>("matte-gold");
  const [modelId, setModelId] =
    useState<(typeof MODEL_OPTIONS)[number]["id"]>("curved");

  const model =
    MODEL_OPTIONS.find((option) => option.id === modelId) ?? MODEL_OPTIONS[0];
  const modelUrl = `/medusa-static/${model.prefix}-${finishId}.glb?v=20260827-black-baked-dark`;

  return (
    <main className="min-h-screen bg-[#1a1d21] p-6 text-white">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="mb-2 font-serif text-2xl">Handle surface preview</h1>
          <p className="text-sm opacity-70">
            GLB materials from Blender — scene only provides light and environment
          </p>
        </div>
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FINISH_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setFinishId(id)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              finishId === id
                ? "border-white bg-white text-black"
                : "border-white/30 hover:border-white/60"
            }`}
          >
            {id}
          </button>
        ))}
        <span className="mx-2 h-6 w-px bg-white/20" />
        {MODEL_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            onClick={() => setModelId(option.id)}
            className={`rounded-full border px-3 py-1.5 text-sm ${
              modelId === option.id
                ? "border-[#d4a84f] bg-[#d4a84f] text-black"
                : "border-white/30 hover:border-white/60"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
      <div className="relative">
        <SurfaceCanvas modelUrl={modelUrl} />
      </div>
    </main>
  );
}
