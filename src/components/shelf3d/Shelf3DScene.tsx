import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, Environment, PerspectiveCamera } from "@react-three/drei";
import type { PointLight } from "three";
import type { ShelfItem, ShelfSlotPlacement, ShelfWorldDecor } from "@/types/unmask";
import {
  DEFAULT_SHELF_FINISH,
  DEFAULT_SHELF_PRESET,
  type ShelfFinishId,
  type ShelfPresetId,
} from "./constants";
import { SHELF_FINISH_PALETTES } from "./finishes";
import { ShelfFixtureMesh } from "./ShelfFixtureMesh";
import { NoirSoloGLB } from "./NoirSoloGLB";
import { ShelfProductProxy } from "./ShelfProductProxy";
import { ShelfDecorInstances } from "./ShelfDecorInstances";
import { buildSlotsForPreset } from "./slots";
import { mergePlacements, placementPosition } from "./shelfLayout";
import type { ShelfQualityProfile } from "./deviceQuality";

interface Shelf3DSceneProps {
  items: ShelfItem[];
  presetId?: ShelfPresetId;
  finishId?: ShelfFinishId;
  layout?: ShelfSlotPlacement[];
  decor: ShelfWorldDecor[];
  quality: ShelfQualityProfile;
  cinematicProgress: number;
  interactive: boolean;
  lightOn: boolean;
  onLayoutChange: (next: ShelfSlotPlacement[]) => void;
  onProductClick?: (productId: string) => void;
}

export function Shelf3DScene({
  items,
  presetId = DEFAULT_SHELF_PRESET,
  finishId = DEFAULT_SHELF_FINISH,
  layout,
  decor,
  quality,
  cinematicProgress,
  interactive,
  lightOn,
  onLayoutChange,
  onProductClick,
}: Shelf3DSceneProps) {
  const palette = SHELF_FINISH_PALETTES[finishId];
  const slots = useMemo(() => buildSlotsForPreset(presetId), [presetId]);
  const capped = items.slice(0, quality.maxProducts);
  const placements = useMemo(
    () => mergePlacements(capped, layout, slots),
    [capped, layout, slots],
  );

  const keyLight = useRef<PointLight>(null);
  const noirSoloGlbUrl =
    typeof import.meta.env.VITE_UNMASK_NOIR_SOLO_GLB_URL === "string"
      ? import.meta.env.VITE_UNMASK_NOIR_SOLO_GLB_URL.trim()
      : "";
  const camZ = presetId === "noir-solo" ? 3.25 - cinematicProgress * 0.45 : 3.2 - cinematicProgress * 0.55;
  const camY = presetId === "noir-solo" ? 1.15 + cinematicProgress * 0.10 : 1.35 + cinematicProgress * 0.15;
  const { camera } = useThree();

  useFrame(() => {
    camera.position.set(0, camY, camZ);
    camera.lookAt(0, presetId === "noir-solo" ? 0.95 : 1.1, 0);
    if (keyLight.current) {
      keyLight.current.intensity = (lightOn ? 0.65 : 0.18) + cinematicProgress * 0.3;
    }
  });

  const handleSnap = (itemId: string, tier: number, slotIndex: number) => {
    const prev = placements.find((p) => p.itemId === itemId);
    let next = placements.filter((p) => p.itemId !== itemId);
    const occupant = next.find((p) => p.tier === tier && p.slotIndex === slotIndex);
    if (occupant) {
      next = next.filter((p) => p.itemId !== occupant.itemId);
      if (prev) next.push({ itemId: occupant.itemId, tier: prev.tier, slotIndex: prev.slotIndex });
    }
    next.push({ itemId, tier, slotIndex });
    onLayoutChange(next);
  };

  return (
    <>
      <PerspectiveCamera makeDefault position={[0, camY, camZ]} fov={presetId === "noir-solo" ? 40 : 42} />
      <color attach="background" args={[palette.backdrop]} />
      <ambientLight intensity={presetId === "noir-solo" ? (lightOn ? 0.28 : 0.12) : 0.35 + cinematicProgress * 0.25} />
      <pointLight ref={keyLight} position={[0.4, 1.9, 1.15]} color="#fff4ea" />
      {presetId !== "noir-solo" ? (
        <spotLight
          position={[-1.2, 3, 1.5]}
          angle={0.35}
          penumbra={0.8}
          intensity={0.18 + cinematicProgress * 0.32}
          castShadow={quality.dynamicShadows}
        />
      ) : null}
      {presetId === "noir-solo" && noirSoloGlbUrl ? (
        <NoirSoloGLB url={noirSoloGlbUrl} lightOn={lightOn} />
      ) : (
        <ShelfFixtureMesh
          presetId={presetId}
          palette={palette}
          doorOpen={cinematicProgress}
          lightOn={lightOn}
        />
      )}
      {capped.map((item) => {
        const pos = placementPosition(placements, item.id, slots);
        if (!pos) return null;
        return (
          <ShelfProductProxy
            key={item.id}
            item={item}
            position={pos}
            slots={slots}
            interactive={interactive && cinematicProgress >= 0.98}
            onSnap={handleSnap}
            onSelect={onProductClick}
          />
        );
      })}
      <ShelfDecorInstances decor={decor} maxCount={quality.decorInstances} />
      {quality.dynamicShadows && presetId !== "noir-solo" ? (
        <ContactShadows position={[0, 0.01, 0]} opacity={0.45} scale={4} blur={2.5} far={3} />
      ) : null}
      {presetId !== "noir-solo" ? <Environment preset="apartment" /> : null}
    </>
  );
}
