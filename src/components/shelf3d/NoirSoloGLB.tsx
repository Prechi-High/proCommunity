import { useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";

interface NoirSoloGLBProps {
  url: string;
  lightOn: boolean;
}

export function NoirSoloGLB({ url, lightOn }: NoirSoloGLBProps) {
  const { scene } = useGLTF(url);
  const instance = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((material) => (material as THREE.Material).clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    });
    return clone;
  }, [scene]);

  useEffect(() => {
    instance.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || typeof mesh.name !== "string") return;
      const name = mesh.name.toLowerCase();
      if (!name.startsWith("led_")) return;
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      materials.forEach((material) => {
        const standard = material as THREE.MeshStandardMaterial;
        standard.emissiveIntensity = lightOn ? 1.0 : 0.04;
      });
    });
  }, [instance, lightOn]);

  return <primitive object={instance} />;
}
