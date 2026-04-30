"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import {
  Center,
  ContactShadows,
  Environment,
  Float,
  OrbitControls,
  useGLTF,
} from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { HandleGeometry } from "./HandleGeometry";
import { getFinish, type Handle } from "@/lib/handles";

type Props = {
  handle: Handle;
  controls?: boolean;
  autoRotate?: boolean;
  className?: string;
  height?: string;
};

export function Handle3D({
  handle,
  controls = true,
  autoRotate = true,
  className,
  height = "100%",
}: Props) {
  const finish = getFinish(handle.finish);
  const [bg, setBg] = useState("#0b0a08");
  const [fog, setFog] = useState("#0b0a08");

  useEffect(() => {
    const root = document.documentElement;
    const styles = getComputedStyle(root);
    const read = (name: string, fallback: string) =>
      (styles.getPropertyValue(name).trim() || fallback).toString();

    // Match the card background / page background via CSS tokens.
    setBg(read("--color-ink-2", "#0b0a08"));
    setFog(read("--color-ink", "#0b0a08"));
  }, []);

  return (
    <div className={className} style={{ height, width: "100%" }}>
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [0, 0.4, 3.2], fov: 40 }}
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
          <Float floatIntensity={0.35} rotationIntensity={0.15} speed={1.2}>
            <Spinner autoRotate={autoRotate}>
              {handle.modelUrl ? (
                <UploadedGlb url={handle.modelUrl} />
              ) : (
                <HandleGeometry shape={handle.shape} finish={finish} scale={1.1} />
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

          <Environment preset="warehouse" environmentIntensity={0.6} />
        </Suspense>

        {controls && (
          <OrbitControls
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 3}
            maxPolarAngle={Math.PI / 1.8}
            autoRotate={false}
          />
        )}
      </Canvas>
    </div>
  );
}

function UploadedGlb({ url }: { url: string }) {
  const gltf = useGLTF(url);
  const cloned = useMemo(() => gltf.scene.clone(true), [gltf.scene]);
  return (
    <Center scale={1.15}>
      <primitive object={cloned} />
    </Center>
  );
}

function Spinner({
  autoRotate,
  children,
}: {
  autoRotate: boolean;
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, delta) => {
    if (autoRotate && ref.current) {
      ref.current.rotation.y += delta * 0.35;
    }
  });
  return <group ref={ref}>{children}</group>;
}
