"use client";

import { useGLTF, useTexture } from "@react-three/drei";
import { useMemo } from "react";
import * as THREE from "three";
import type { Finish } from "@/lib/handles";

type Props = {
  url: string;
  finish: Finish;
  textureUrl?: string | null;
  size?: number;
  lengthMm?: number;
  mm?: number;
  heightMm?: number;
  sectionWidthMm?: number;
};

export function UploadedHandleModel(props: Props) {
  return props.textureUrl ? (
    <TexturedUploadedHandleModel {...props} textureUrl={props.textureUrl} />
  ) : (
    <UploadedHandleModelBase {...props} />
  );
}

function TexturedUploadedHandleModel(
  props: Props & { textureUrl: string }
) {
  const texture = useTexture(props.textureUrl);
  return <UploadedHandleModelBase {...props} texture={texture} />;
}

function UploadedHandleModelBase({
  url,
  finish,
  size = 2.2,
  lengthMm,
  mm,
  heightMm = 17,
  sectionWidthMm = 32,
  texture,
}: Props & { texture?: THREE.Texture }) {
  const gltf = useGLTF(url);
  const prepared = useMemo(() => {
    const root = gltf.scene.clone(true);
    const map = texture?.clone();
    if (map) {
      map.colorSpace = THREE.SRGBColorSpace;
      map.wrapS = map.wrapT = THREE.RepeatWrapping;
      map.repeat.set(2, 2);
      map.needsUpdate = true;
    }

    const helpers: THREE.Object3D[] = [];
    root.traverse((object) => {
      if (object.name === "speredi" || object.name === "sboku") helpers.push(object);
      if (!(object instanceof THREE.Mesh)) return;
      const materials = Array.isArray(object.material)
        ? object.material
        : [object.material];
      const next = materials.map((source) => {
        const material = source.clone() as THREE.MeshStandardMaterial;
        if ("color" in material) {
          material.color = new THREE.Color(map ? "#ffffff" : finish.hex);
        }
        if ("metalness" in material) material.metalness = finish.metalness;
        if ("roughness" in material) material.roughness = finish.roughness;
        if (map && "map" in material) material.map = map;
        material.needsUpdate = true;
        return material;
      });
      object.material = Array.isArray(object.material) ? next : next[0];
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
  }, [gltf.scene, finish, size, lengthMm, mm, heightMm, sectionWidthMm, texture]);

  return (
    <group scale={prepared.scale}>
      <primitive object={prepared.root} />
    </group>
  );
}
