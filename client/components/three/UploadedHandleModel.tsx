"use client";

import { useGLTF } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";

type Props = {
  url: string;
  size?: number;
  lengthMm?: number;
  mm?: number;
  heightMm?: number;
  sectionWidthMm?: number;
};

/** Loads a finish GLB as authored in Blender — materials stay inside the file. */
export function UploadedHandleModel({
  url,
  size = 2.2,
  lengthMm,
  mm,
  heightMm = 17,
  sectionWidthMm = 32,
}: Props) {
  const gltf = useGLTF(url);

  const prepared = useMemo(() => {
    const root = gltf.scene.clone(true);
    const helpers: THREE.Object3D[] = [];

    root.traverse((object) => {
      if (object.name === "speredi" || object.name === "sboku") helpers.push(object);
      if (!(object instanceof THREE.Mesh)) return;
      object.castShadow = true;
      object.receiveShadow = true;
    });
    for (const helper of helpers) helper.parent?.remove(helper);

    root.updateWorldMatrix(true, true);
    const bounds = new THREE.Box3();
    root.traverse((object) => {
      if (!(object instanceof THREE.Mesh) || !object.geometry) return;
      const geometry = object.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox) return;
      const meshBounds = geometry.boundingBox.clone();
      meshBounds.applyMatrix4(object.matrixWorld);
      bounds.union(meshBounds);
    });
    const center = bounds.getCenter(new THREE.Vector3());
    const dimensions = bounds.getSize(new THREE.Vector3());
    const longest = Math.max(dimensions.x, dimensions.y, dimensions.z) || 1;

    if (lengthMm != null && mm != null) {
      root.position.x -= center.x;
      root.position.y -= bounds.min.y;
      root.position.z -= bounds.max.z;
      return {
        root,
        scale: [
          (lengthMm * mm) / Math.max(dimensions.x, 1e-6),
          (heightMm * mm) / Math.max(dimensions.y, 1e-6),
          (sectionWidthMm * mm) / Math.max(dimensions.z, 1e-6),
        ] as [number, number, number],
      };
    }

    root.position.sub(center);
    return { root, scale: size / longest };
  }, [gltf.scene, size, lengthMm, mm, heightMm, sectionWidthMm]);

  return (
    <group scale={prepared.scale}>
      <primitive object={prepared.root} dispose={null} />
    </group>
  );
}
