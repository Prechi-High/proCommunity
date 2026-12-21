import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { ShelfWorldDecor } from "@/types/unmask";

interface ShelfDecorInstancesProps {
  decor: ShelfWorldDecor[];
  maxCount: number;
}

/** Simple instanced rose proxies (no external GLB — CC0 procedural mesh). */
export function ShelfDecorInstances({ decor, maxCount }: ShelfDecorInstancesProps) {
  const mesh = useRef<THREE.InstancedMesh>(null);
  const geom = useMemo(() => new THREE.DodecahedronGeometry(0.06, 0), []);
  const mat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: "#e8a0b8",
        roughness: 0.6,
        emissive: "#690719",
        emissiveIntensity: 0.15,
      }),
    [],
  );

  const visible = decor.filter((d) => d.kind === "flower").slice(0, maxCount);

  useFrame((state) => {
    if (!mesh.current) return;
    const t = state.clock.elapsedTime;
    const dummy = new THREE.Object3D();
    visible.forEach((d, i) => {
      const x = (d.xPercent / 100 - 0.5) * 1.2;
      const y = 0.25 + d.shelfTier * 0.65 + Math.sin(t * 0.8 + i) * 0.02;
      dummy.position.set(x, y, 0.35);
      dummy.rotation.set(0, t * 0.2 + i, 0);
      dummy.scale.setScalar(1 + Math.sin(t + i) * 0.06);
      dummy.updateMatrix();
      mesh.current!.setMatrixAt(i, dummy.matrix);
    });
    mesh.current.count = visible.length;
    mesh.current.instanceMatrix.needsUpdate = true;
  });

  if (!visible.length) return null;

  return <instancedMesh ref={mesh} args={[geom, mat, maxCount]} />;
}