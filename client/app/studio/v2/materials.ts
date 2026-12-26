"use client";

import { useLoader } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { SURFACES, SURFACE_MAPS } from "./studio-surfaces";

export type CabinetMaterials = Record<
  "front" | "side" | "panel" | "plinth" | "stone" | "rail",
  THREE.MeshStandardMaterial
>;

type Direction = "vertical" | "horizontal" | "stone";

// Project in metres so a single sheet of veneer spans multiple panels. Box UVs
// would stretch one copy of the entire pattern across every stile and flute.
const PROJECTIONS: Record<Direction, string> = {
  vertical: "vec2(p.x + p.z, p.y) / vec2(0.9, 1.94)",
  horizontal: "vec2(p.y - p.z, p.x) / vec2(0.9, 1.94)",
  stone: "vec2(p.x + 0.35 * p.z, p.y - p.z) / 1.65",
};

function textured(color: string, map: THREE.Texture, direction: Direction, shade = 1) {
  const polished = direction === "stone";
  const mat = new THREE.MeshStandardMaterial({
    // The maps are neutral sRGB, centred around 218 (wood) and 227 (stone).
    color: new THREE.Color(color).multiplyScalar(shade / (polished ? 0.77 : 0.7)),
    vertexColors: true,
    map,
    bumpMap: polished ? null : map,
    bumpScale: 0.14,
    roughness: polished ? 0.31 : 0.53,
  });
  mat.customProgramCacheKey = () => `studio-${direction}`;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <uv_vertex>",
      `#include <uv_vertex>
      {
        vec4 local = vec4(position, 1.0);
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
        #endif
        vec3 p = (modelMatrix * local).xyz;
        vMapUv = ${PROJECTIONS[direction]};
        #ifdef USE_BUMPMAP
          vBumpMapUv = vMapUv;
        #endif
      }`,
    );
    // At handle distance blend in a finer cut for the open pores of the wood.
    if (!polished) {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float pores = texture2D(map, vMapUv * vec2(4.4, 5.3) + vec2(0.2, 0.6)).r;
        diffuseColor.rgb *= 1.0 + (pores - 0.70) * 0.38;`,
      );
    }
  };
  return mat;
}

export function useCabinetMaterials(id: string, horizontal: boolean): CabinetMaterials {
  // Load all three small maps once. Changing a finish never suspends the room.
  const source = useLoader(THREE.TextureLoader, Object.values(SURFACE_MAPS));
  const maps = useMemo(() => {
    const [oak, walnut, marble] = source.map((image) => {
      const map = image.clone();
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      return map;
    });
    return { oak, walnut, marble };
  }, [source]);

  useEffect(
    () => () => {
      for (const map of Object.values(maps)) map.dispose();
    },
    [maps],
  );

  const materials = useMemo(() => {
    const surface = SURFACES.find((option) => option.id === id) ?? SURFACES[0];
    const { color, family, grain } = surface;
    const direction = horizontal ? "horizontal" : "vertical";
    function finish(axis: Direction, shade = 1) {
      if (grain) {
        return textured(color, maps[grain], family === "stone" ? "stone" : axis, shade);
      }
      return new THREE.MeshStandardMaterial({
        color: new THREE.Color(color).multiplyScalar(shade),
        vertexColors: true,
        roughness: 0.42,
      });
    }
    const side = finish("vertical");
    const rail = grain && family === "wood" ? finish("horizontal") : side;
    return {
      front: horizontal ? rail : side,
      side,
      rail,
      panel: finish(direction, 0.91),
      plinth: finish("vertical", 0.52),
      stone: textured("#ede8df", maps.marble, "stone"),
    };
  }, [id, horizontal, maps]);

  useEffect(
    () => () => {
      for (const mat of new Set(Object.values(materials))) mat.dispose();
    },
    [materials],
  );

  return materials;
}
