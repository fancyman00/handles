"use client";

import { Canvas, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Component, Suspense, useEffect, useLayoutEffect, useState, type ReactNode } from "react";
import * as THREE from "three";
import { type Finish, type HandleShape } from "@/lib/handles";
import {
  FRONT_DEPTH,
  MM,
  mountPoint,
  type Piece,
  type Profile,
  type Room,
  type View,
} from "./studio";
import { EDGE_PULL_HEIGHT_MM, sectionWidthMmForShape } from "@/lib/handle-spec";
import { SceneEnvironment } from "@/components/three/SceneEnvironment";
import { UploadedHandleModel } from "@/components/three/UploadedHandleModel";
import { StudioRoom } from "./Room";
import { Cabinetry } from "./Cabinetry";
import { useCabinetMaterials } from "./materials";

type Props = {
  piece: Piece;
  surface: string;
  profile: Profile;
  room: Room;
  view: View;
  resetKey: number;
  vertical: boolean;
  shape: HandleShape;
  finish: Finish;
  modelUrl: string | null;
  length: number;
  detailIndex?: number;
  onDetail: (index: number) => void;
  loadingLabel: string;
  errorLabel: string;
};

const LIGHT = {
  gallery: { sun: "#fff2dd", power: 2.25, ambient: 0.63, env: 0.69, preset: "apartment" },
  japandi: { sun: "#fff0d6", power: 1.95, ambient: 0.68, env: 0.72, preset: "city" },
  paris: { sun: "#fff9f0", power: 2.35, ambient: 0.8, env: 0.8, preset: "apartment" },
  loft: { sun: "#ffddb7", power: 1.78, ambient: 0.44, env: 0.54, preset: "warehouse" },
} as const;

function Lighting({ room }: Pick<Props, "room">) {
  const { sun, power, ambient, env, preset } = LIGHT[room];
  const mobile = useThree((s) => s.size.width < 600);
  return (
    <>
      <hemisphereLight args={["#fffaf1", "#d9bfa9", ambient]} />
      <directionalLight
        castShadow
        position={[-3.4, 4.5, 2.7]}
        color={sun}
        intensity={power}
        shadow-mapSize={[mobile ? 1024 : 2048, mobile ? 1024 : 2048]}
        shadow-normalBias={0.0016}
        shadow-bias={-0.00006}
        shadow-camera-left={-2.1}
        shadow-camera-right={2.1}
        shadow-camera-bottom={-1.6}
        shadow-camera-top={3}
        shadow-camera-near={0.1}
        shadow-camera-far={12}
      />
      <directionalLight position={[3.5, 2, 1.5]} intensity={0.24} color="#ddeaff" />
      <SceneEnvironment
        preset={preset}
        environmentIntensity={env}
        environmentRotation={[0, Math.PI / 2.25, 0]}
      />
    </>
  );
}

// Frame the whole object at any aspect ratio, or orbit around an actual pull.
function Rig({
  piece,
  view,
  vertical,
  length,
  resetKey,
  detailIndex,
}: Pick<Props, "piece" | "view" | "vertical" | "length" | "resetKey" | "detailIndex">) {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.size.width / s.size.height);
  const compact = useThree((s) => s.size.height < 500);
  const invalidate = useThree((s) => s.invalidate);
  const detail = view === "detail";
  const straight = view === "front";
  const { w, h, d, fronts } = piece;
  const targetFront = fronts[detailIndex ?? Math.floor(fronts.length / 2)];
  const pull = mountPoint(targetFront, vertical);
  const tx = detail && !vertical ? pull.x : 0;
  const headroom =
    piece.kind === "vanity"
      ? 0.96
      : piece.kind === "kitchen"
        ? 0.73
        : piece.kind === "wardrobe"
          ? 0.03
          : Math.min(0.38, h * 0.44);
  // On a phone the view switcher covers the bottom 50 px of the canvas.
  const ty = detail ? pull.y : (h + headroom) * (compact ? 0.445 : 0.5);
  const tz = detail ? d / 2 : 0;
  const yaw = straight ? 0 : detail ? 0.34 : 0.285;
  const pitch = straight ? 0 : detail ? 0.23 : h > 1.6 ? 0.055 : 0.205;
  const span = length * MM;
  const width = detail ? (vertical ? 0.27 : span + 0.12) : w * Math.cos(yaw) + d * Math.sin(yaw);
  const height = detail
    ? vertical
      ? span + 0.09
      : 0.24
    : h + headroom + d * Math.sin(pitch) * 0.52;
  const distance =
    Math.max(width / aspect, height) * (detail ? 1.85 : 2.04) * (compact ? 1.09 : 1) +
    (detail ? 0.04 : d / 2);
  useLayoutEffect(() => {
    camera.position.set(
      tx + distance * Math.sin(yaw) * Math.cos(pitch),
      ty + distance * Math.sin(pitch),
      tz + distance * Math.cos(yaw) * Math.cos(pitch),
    );
    camera.lookAt(tx, ty, tz);
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, invalidate, tx, ty, tz, distance, yaw, pitch, resetKey]);
  return (
    <OrbitControls
      makeDefault
      enablePan={false}
      target={[tx, ty, tz]}
      minDistance={detail ? 0.14 : d / 2 + 0.18}
      maxDistance={Math.max(distance * 1.35, 2)}
      minAzimuthAngle={-1.04}
      maxAzimuthAngle={1.04}
      minPolarAngle={Math.PI / 3.5}
      maxPolarAngle={Math.PI / 2}
      rotateSpeed={0.55}
      zoomSpeed={0.8}
      dampingFactor={0.09}
    />
  );
}

function Furniture({
  piece,
  surface,
  profile,
  vertical,
  length,
  shape,
  modelUrl,
  finish,
  onDetail,
}: Props) {
  const horizontal = piece.kind !== "wardrobe" && piece.kind !== "double-door";
  const mats = useCabinetMaterials(surface, horizontal);
  const section = sectionWidthMmForShape(shape);
  // UploadedHandleModel places its mounting flange at z = -section.
  const z = piece.d / 2 - FRONT_DEPTH + (section - 1) * MM;
  return (
    <>
      <Cabinetry piece={piece} mats={mats} profile={profile} />
      {length > 0 &&
        piece.fronts.map((front, i) => {
          const { x, y } = mountPoint(front, vertical);
          return (
            <group
              key={i}
              position={[x, y, z]}
              rotation-z={vertical ? (Math.sign(front.x) * Math.PI) / 2 : 0}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onDetail(i);
              }}
            >
              {modelUrl ? (
                <UploadedHandleModel
                  key={modelUrl}
                  url={modelUrl}
                  lengthMm={length}
                  mm={MM}
                  heightMm={EDGE_PULL_HEIGHT_MM}
                  sectionWidthMm={section}
                />
              ) : (
                <mesh castShadow position={[0, 0.015, (-section * MM) / 2]}>
                  <boxGeometry args={[length * MM, 0.002, section * MM]} />
                  <meshStandardMaterial
                    color={finish.hex}
                    metalness={finish.metalness}
                    roughness={finish.roughness}
                  />
                </mesh>
              )}
            </group>
          );
        })}
    </>
  );
}

class SceneGuard extends Component<{ children: ReactNode; fallback: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Ready({ notify }: { notify: (ready: boolean) => void }) {
  useEffect(() => {
    notify(true);
    return () => notify(false);
  }, [notify]);
  return null;
}

export function FurnitureScene(props: Props) {
  const [ready, setReady] = useState(false);
  const [supported] = useState(() => {
    const gl = document.createElement("canvas").getContext("webgl2");
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return !!gl;
  });
  const fallback = (
    <div
      role="status"
      className="absolute inset-0 grid place-items-center bg-stone-200 p-10 text-center text-sm"
    >
      {props.errorLabel}
    </div>
  );
  if (!supported) return fallback;
  return (
    <SceneGuard fallback={fallback}>
      <Canvas
        shadows
        frameloop="demand"
        dpr={[1, 1.65]}
        camera={{ fov: 34, near: 0.01, far: 32 }}
        gl={{
          antialias: true,
          alpha: false,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1,
        }}
      >
        <color attach="background" args={["#dedad1"]} />
        <Suspense fallback={null}>
          <Lighting room={props.room} />
          <StudioRoom room={props.room} {...props.piece} />
          <Furniture {...props} />
          <Ready notify={setReady} />
        </Suspense>
        <Rig {...props} key={props.view + props.piece.kind + props.resetKey} />
      </Canvas>
      {!ready && (
        <div
          role="status"
          className="pointer-events-none absolute inset-0 grid place-items-center bg-stone-200 text-sm"
        >
          {props.loadingLabel}
        </div>
      )}
    </SceneGuard>
  );
}
