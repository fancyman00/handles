"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Suspense } from "react";
import * as THREE from "three";
import {
  CatalogSceneLighting,
  CATALOG_SCENE_EXPOSURE,
} from "@/components/three/CatalogSceneLighting";
import { UploadedHandleModel } from "@/components/three/UploadedHandleModel";

export default function SurfaceCanvas({ modelUrl }: { modelUrl: string }) {
  return (
    <div className="h-[70vh] overflow-hidden rounded-xl border border-white/10">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0.31, 0.16, 0.34], fov: 30 }}
        gl={{
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: CATALOG_SCENE_EXPOSURE,
        }}
      >
        <Suspense fallback={null}>
          <group position={[0, 0.01, 0]} rotation={[-0.28, 0.52, 0.1]}>
            <UploadedHandleModel
              key={modelUrl}
              url={modelUrl}
              size={0.55}
              lengthMm={296}
              mm={0.001}
              sectionWidthMm={modelUrl.includes("pryamaya") ? 32 : 39}
            />
          </group>
          <CatalogSceneLighting detail />
        </Suspense>
        <OrbitControls
          makeDefault
          target={[0, 0.02, 0]}
          minDistance={0.25}
          maxDistance={1.4}
        />
      </Canvas>
    </div>
  );
}
