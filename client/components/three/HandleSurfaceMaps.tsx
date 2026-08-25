"use client";

import { useTexture } from "@react-three/drei";
import type { ReactNode } from "react";
import {
  getHandleSurface,
  surfaceHasMaps,
  type HandleSurface,
  type HandleSurfaceMaps,
} from "@/lib/handle-surface";

export function HandleSurfaceMaps({
  finishId,
  children,
}: {
  finishId: string;
  children: (maps: HandleSurfaceMaps, surface: HandleSurface) => ReactNode;
}) {
  const surface = getHandleSurface(finishId);
  if (!surfaceHasMaps(surface)) {
    return <>{children({}, surface)}</>;
  }
  return <LoadedSurfaceMaps surface={surface}>{children}</LoadedSurfaceMaps>;
}

function LoadedSurfaceMaps({
  surface,
  children,
}: {
  surface: HandleSurface;
  children: (maps: HandleSurfaceMaps, surface: HandleSurface) => ReactNode;
}) {
  const urls: Record<string, string> = {};
  if (surface.colorUrl) urls.color = surface.colorUrl;
  if (surface.metalnessUrl) urls.metalness = surface.metalnessUrl;
  if (surface.roughnessUrl) urls.roughness = surface.roughnessUrl;
  if (surface.normalUrl) urls.normal = surface.normalUrl;
  const loaded = useTexture(urls);
  return (
    <>
      {children(
        {
          color: "color" in loaded ? loaded.color : null,
          metalness: "metalness" in loaded ? loaded.metalness : null,
          roughness: "roughness" in loaded ? loaded.roughness : null,
          normal: "normal" in loaded ? loaded.normal : null,
        },
        surface
      )}
    </>
  );
}
