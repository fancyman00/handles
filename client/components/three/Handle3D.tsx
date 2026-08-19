"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  AdaptiveDpr,
  ContactShadows,
  Float,
  OrbitControls,
} from "@react-three/drei";
import { Suspense, useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { HandleGeometry } from "./HandleGeometry";
import { SceneEnvironment } from "./SceneEnvironment";
import { UploadedHandleModel } from "./UploadedHandleModel";
import { getFinish, type Handle } from "@/lib/handles";
import { defaultEdgePullModelUrl } from "@/lib/handle-spec";

type Props = {
  handle: Handle;
  controls?: boolean;
  autoRotate?: boolean;
  className?: string;
  height?: string;
  cameraPosition?: [number, number, number];
  modelRotation?: [number, number, number];
  modelSize?: number;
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
}: Props) {
  const finish = getFinish(handle.finish);
  const [bg, setBg] = useState("#16191c");
  const [fog, setFog] = useState("#0e1012");

  useEffect(() => {
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    const read = (name: string, fallback: string) =>
      (styles.getPropertyValue(name).trim() || fallback).toString();

    // Match the card background / page background via CSS tokens.
    setBg(read("--color-ink-2", "#16191c"));
    setFog(read("--color-ink", "#0e1012"));
  }, []);

  return (
    <div className={className} style={{ height, width: "100%" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: cameraPosition, fov: 40 }}
        gl={{ antialias: true, alpha: true }}
      >
        <color attach="background" args={[bg]} />
        <fog attach="fog" args={[fog, 5, 9]} />

        <ambientLight intensity={0.2} />
        <directionalLight
          position={[3, 5, 2]}
          intensity={1.4}
          color="#fff3d0"
          castShadow
          shadow-mapSize={[1024, 1024]}
        />
        <directionalLight position={[-4, 2, -2]} intensity={0.6} color="#8ea4b8" />
        <pointLight position={[0, -2, 3]} intensity={0.4} color="#c8a561" />

        <Suspense fallback={null}>
          <Float
            floatIntensity={autoRotate ? 0.35 : 0}
            rotationIntensity={autoRotate ? 0.15 : 0}
            speed={1.2}
          >
            <Spinner autoRotate={autoRotate} initialRotation={modelRotation}>
              {handle.modelUrl || defaultEdgePullModelUrl(handle.shape) ? (
                <UploadedHandleModel
                  url={handle.modelUrl || defaultEdgePullModelUrl(handle.shape)!}
                  finish={finish}
                  textureUrl={handle.finishTextureUrl}
                  size={modelSize}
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
          </Float>

          <ContactShadows
            position={[0, -0.9, 0]}
            opacity={0.55}
            scale={6}
            blur={2.6}
            far={3}
            color="#000"
          />

          <SceneEnvironment preset="warehouse" environmentIntensity={0.6} />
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
