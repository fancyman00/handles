"use client";

import { Environment, type EnvironmentProps } from "@react-three/drei";

const LOCAL_HDRI = {
  apartment: "/hdr/lebombo_1k.hdr",
  city: "/hdr/potsdamer_platz_1k.hdr",
  warehouse: "/hdr/empty_warehouse_01_1k.hdr",
} as const;

export type HdriPreset = keyof typeof LOCAL_HDRI;

type Props = {
  preset: HdriPreset;
  environmentIntensity?: number;
} & Omit<EnvironmentProps, "preset" | "files">;

/** HDRI from /public/hdr — avoids blocked raw.githack.com CDN used by drei presets. */
export function SceneEnvironment({
  preset,
  environmentIntensity = 0.6,
  ...rest
}: Props) {
  return (
    <Environment
      files={LOCAL_HDRI[preset]}
      environmentIntensity={environmentIntensity}
      {...rest}
    />
  );
}
