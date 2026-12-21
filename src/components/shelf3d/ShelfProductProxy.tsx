import { useEffect, useMemo, useRef, useState } from "react";
import { useGLTF } from "@react-three/drei";
import { useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { inferVesselShape, type VesselShape } from "@/components/motion/ProductVessel3D";
import type { ShelfItem } from "@/types/unmask";
import type { ShelfSlot } from "./slots";
import { nearestSlot } from "./slots";

interface ShelfProductProxyProps {
  item: ShelfItem;
  position: [number, number, number];
  slots: ShelfSlot[];
  interactive: boolean;
  onSnap: (itemId: string, tier: number, slotIndex: number) => void;
  onSelect?: (productId: string) => void;
}

function proxyGeometry(shape: VesselShape): THREE.BufferGeometry {
  switch (shape) {
    case "jar":
      return new THREE.CylinderGeometry(0.11, 0.12, 0.2, 24);
    case "tube":
      return new THREE.CylinderGeometry(0.075, 0.09, 0.26, 20);
    case "dropper":
      return new THREE.CylinderGeometry(0.07, 0.08, 0.24, 20);
    case "pump":
      return new THREE.CylinderGeometry(0.08, 0.09, 0.22, 20);
    default:
      return new THREE.CylinderGeometry(0.07, 0.08, 0.28, 22);
  }
}

function useLabelTexture(url: string | undefined) {
  const [texture, setTexture] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) {
      setTexture(null);
      return;
    }
    let cancelled = false;
    const loader = new THREE.TextureLoader();
    loader.crossOrigin = "anonymous";
    loader.load(
      url,
      (tex) => {
        if (cancelled) {
          tex.dispose();
          return;
        }
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
        setTexture(tex);
      },
      undefined,
      () => setTexture(null),
    );
    return () => {
      cancelled = true;
    };
  }, [url]);
  return texture;
}


function ShelfProductGLB({ url }: { url: string }) {
  const { scene } = useGLTF(url);
  const instance = useMemo(() => {
    const clone = scene.clone(true);
    clone.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh) return;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => (m as THREE.Material).clone());
      } else if (mesh.material) {
        mesh.material = mesh.material.clone();
      }
    });
    return clone;
  }, [scene]);

  return <primitive object={instance} scale={0.72} />;
}

export function ShelfProductProxy({
  item,
  position,
  slots,
  interactive,
  onSnap,
  onSelect,
}: ShelfProductProxyProps) {
  const group = useRef<THREE.Group>(null);
  const { camera, gl } = useThree();
  const [dragging, setDragging] = useState(false);
  const dragPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.25), []);
  const offset = useRef(new THREE.Vector3());
  const raycaster = useMemo(() => new THREE.Raycaster(), []);
  const suppressSelectUntil = useRef(0);
  const didDragMove = useRef(false);

  const shape = inferVesselShape(item.domain ?? item.usageContext);
  const geom = useMemo(() => proxyGeometry(shape), [shape]);
  const labelTex = useLabelTexture(item.image);

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!interactive) return;
    e.stopPropagation();
    setDragging(true);
    didDragMove.current = false;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    const hit = new THREE.Vector3();
    raycaster.setFromCamera(e.pointer, camera);
    raycaster.ray.intersectPlane(dragPlane, hit);
    if (group.current) {
      offset.current.copy(group.current.position).sub(hit);
    }
    gl.domElement.style.cursor = "grabbing";
  };

  const onPointerMove = (e: ThreeEvent<PointerEvent>) => {
    if (!dragging || !group.current) return;
    e.stopPropagation();
    const hit = new THREE.Vector3();
    raycaster.setFromCamera(e.pointer, camera);
    if (raycaster.ray.intersectPlane(dragPlane, hit)) {
      didDragMove.current = true;
      group.current.position.set(
        hit.x + offset.current.x,
        hit.y + offset.current.y,
        position[2],
      );
    }
  };

  const finishDrag = (e: ThreeEvent<PointerEvent>) => {
    if (!dragging || !group.current) return;
    e.stopPropagation();
    setDragging(false);
    gl.domElement.style.cursor = "grab";
    if (didDragMove.current) {
      suppressSelectUntil.current = Date.now() + 300;
    }
    const p: [number, number, number] = [
      group.current.position.x,
      group.current.position.y,
      group.current.position.z,
    ];
    const tierHint = slots.find(
      (s) =>
        Math.abs(s.position[0] - position[0]) < 0.01 && Math.abs(s.position[1] - position[1]) < 0.01,
    )?.tier;
    const slot = nearestSlot(slots, p, tierHint);
    if (slot) {
      group.current.position.set(...slot.position);
      onSnap(item.id, slot.tier, slot.slotIndex);
    } else {
      group.current.position.set(...position);
    }
  };

  return (
    <group
      ref={group}
      position={position}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={finishDrag}
      onPointerOut={finishDrag}
      onClick={(e) => {
        e.stopPropagation();
        if (dragging || Date.now() < suppressSelectUntil.current) return;
        onSelect?.(item.productId);
      }}
    >
      {item.model3dUrl ? (
        <ShelfProductGLB url={item.model3dUrl} />
      ) : (
        <mesh geometry={geom}>
          <meshStandardMaterial color="#f8f4f2" roughness={0.38} metalness={0.02} />
        </mesh>
      )}
      {labelTex ? (
        <mesh position={[0, 0.02, shape === "jar" ? 0.12 : 0.09]} rotation={[0, 0, 0]}>
          <planeGeometry args={[0.12, 0.14]} />
          <meshBasicMaterial map={labelTex} transparent toneMapped={false} />
        </mesh>
      ) : null}
    </group>
  );
}