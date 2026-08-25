"use client";

import { ContactShadows } from "@react-three/drei";
import { SceneEnvironment } from "./SceneEnvironment";

export const CATALOG_SCENE_BACKGROUND = "#c9ccc9";
export const CATALOG_SCENE_EXPOSURE = 1.06;

type Props = {
  detail?: boolean;
  moving?: boolean;
};

/**
 * Shared high-key product-lighting rig. The smaller detail preset keeps the
 * same light directions and reflection character for the millimetre-scale
 * surface preview.
 */
export function CatalogSceneLighting({ detail = false, moving = false }: Props) {
  const scale = detail ? 0.18 : 1;

  return (
    <>
      <color attach="background" args={[CATALOG_SCENE_BACKGROUND]} />
      <hemisphereLight args={["#fffdf7", "#6f7679", 0.5]} />
      <ambientLight intensity={0.08} />

      {/* Broad warm key: a grazing highlight reveals brushed grain. */}
      <directionalLight
        position={[4.6 * scale, 2.4 * scale, 2.6 * scale]}
        intensity={0.9}
        color="#fff8ed"
        castShadow
        shadow-bias={-0.0001}
        shadow-normalBias={0.025}
        shadow-mapSize={[2048, 2048]}
        shadow-radius={7}
      />
      {/* Cool fill separates white and black finishes from the neutral sweep. */}
      <directionalLight
        position={[-3.2 * scale, 2.8 * scale, 2.4 * scale]}
        intensity={0.42}
        color="#d8e6f0"
      />
      {/* Tight rear strip gives metals a clean rim without flattening matte paint. */}
      <directionalLight
        position={[0.4 * scale, 1.8 * scale, -3.8 * scale]}
        intensity={0.72}
        color="#ffe2bd"
      />

      <ContactShadows
        position={[0, detail ? -0.02 : -0.9, 0]}
        opacity={detail ? 0.3 : 0.26}
        scale={detail ? 1.2 : 6}
        blur={detail ? 2.5 : 3.2}
        far={detail ? 0.45 : 3}
        resolution={512}
        frames={moving ? Infinity : 1}
        color="#4b5254"
      />

      <SceneEnvironment
        preset="warehouse"
        environmentIntensity={1.18}
        blur={0.16}
        environmentRotation={[0, Math.PI / 2.25, 0]}
      />
    </>
  );
}
