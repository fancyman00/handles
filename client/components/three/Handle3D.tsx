"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  AdaptiveDpr,
  OrbitControls,
} from "@react-three/drei";
import { Component, Suspense, useRef } from "react";
import * as THREE from "three";
import {
  CatalogSceneLighting,
  CATALOG_SCENE_EXPOSURE,
} from "./CatalogSceneLighting";
import { HandleGeometry } from "./HandleGeometry";
import { UploadedHandleModel } from "./UploadedHandleModel";
import { getFinish, type Handle } from "@/lib/handles";
import { modelUrlForColor, sectionWidthMmForShape } from "@/lib/handle-spec";

type Props = {
  handle: Handle;
  controls?: boolean;
  autoRotate?: boolean;
  className?: string;
  height?: string;
  cameraPosition?: [number, number, number];
  modelRotation?: [number, number, number];
  modelSize?: number;
  lengthMm?: number;
};

export function Handle3D({
  handle,
  controls = true,
  autoRotate = true,
  className,
  height = "100%",
  cameraPosition = [0, 0.4, 3.2],
  modelRotation = [0, 0, 0],
  modelSize = 2.2,
  lengthMm,
}: Props) {
  const finish = getFinish(handle.finish);
  const resolvedUrl = modelUrlForColor(handle, finish.id);
  const glbUrl =
    resolvedUrl && !/\/models\//i.test(resolvedUrl) ? resolvedUrl : null;

  return (
    <div className={className} style={{ height, width: "100%" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: cameraPosition, fov: 40 }}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: CATALOG_SCENE_EXPOSURE,
        }}
      >
        <Suspense fallback={null}>
          <SceneGuard>
            <Spinner autoRotate={autoRotate} initialRotation={modelRotation}>
              {glbUrl ? (
                <UploadedHandleModel
                  key={glbUrl}
                  url={glbUrl}
                  size={modelSize}
                  lengthMm={lengthMm}
                  sectionWidthMm={sectionWidthMmForShape(handle.shape)}
                />
              ) : (
                <HandleGeometry
                  shape={handle.shape}
                  finish={finish}
                  textureUrl={handle.finishTextureUrl}
                  scale={1.1}
                />
              )}
            </Spinner>
            <CatalogSceneLighting moving={autoRotate} />
          </SceneGuard>
        </Suspense>

        <AdaptiveDpr pixelated />

        {controls && (
          <OrbitControls
            enablePan={false}
            enableZoom
            minDistance={2.2}
            maxDistance={5}
            minPolarAngle={Math.PI / 3}
            maxPolarAngle={Math.PI / 1.8}
            autoRotate={false}
          />
        )}
      </Canvas>
    </div>
  );
}

class SceneGuard extends Component<
  { children: React.ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (this.state.failed) return null;
    return this.props.children;
  }
}

function Spinner({
  autoRotate,
  initialRotation,
  children,
}: {
  autoRotate: boolean;
  initialRotation: [number, number, number];
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (autoRotate && ref.current) {
      ref.current.rotation.y += delta * 0.35;
    }
  });
  return (
    <group ref={ref} rotation={initialRotation}>
      {children}
    </group>
  );
}
