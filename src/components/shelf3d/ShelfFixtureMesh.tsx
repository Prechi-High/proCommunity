import type { ShelfPresetId } from "./constants";
import type { ShelfFinishPalette } from "./finishes";

interface ShelfFixtureMeshProps {
  presetId: ShelfPresetId;
  palette: ShelfFinishPalette;
  doorOpen: number;
}

function Panel({
  args,
  position,
  color,
  roughness,
  metalness = 0,
}: {
  args: [number, number, number];
  position: [number, number, number];
  color: string;
  roughness: number;
  metalness?: number;
}) {
  return (
    <mesh position={position} castShadow receiveShadow>
      <boxGeometry args={args} />
      <meshStandardMaterial color={color} roughness={roughness} metalness={metalness} />
    </mesh>
  );
}

function BrassTrim({
  args,
  position,
  palette,
}: {
  args: [number, number, number];
  position: [number, number, number];
  palette: ShelfFinishPalette;
}) {
  return (
    <mesh position={position}>
      <boxGeometry args={args} />
      <meshStandardMaterial
        color={palette.metal}
        roughness={palette.metalRoughness}
        metalness={0.85}
      />
    </mesh>
  );
}

function StandOrganic({ palette, doorOpen }: { palette: ShelfFinishPalette; doorOpen: number }) {
  const headerRot = doorOpen * -1.15;
  return (
    <group>
      <Panel args={[1.35, 0.08, 0.42]} position={[0, 0.12, 0]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      <Panel args={[0.06, 2.1, 0.38]} position={[-0.62, 1.1, 0]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      <Panel args={[0.06, 2.1, 0.38]} position={[0.62, 1.1, 0]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      {[0.35, 1.05, 1.75].map((y) => (
        <Panel key={y} args={[1.22, 0.05, 0.36]} position={[0, y, 0.02]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      ))}
      <group position={[-0.55, 2.35, 0.12]} rotation={[headerRot, 0, 0]}>
        <Panel args={[0.9, 0.55, 0.04]} position={[0.45, 0, 0]} color={palette.lacquer} roughness={0.28} />
        <mesh position={[0.45, 0, 0.03]}>
          <planeGeometry args={[0.78, 0.4]} />
          <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.35 * doorOpen} />
        </mesh>
      </group>
      <BrassTrim args={[1.28, 0.02, 0.02]} position={[0, 0.16, 0.2]} palette={palette} />
    </group>
  );
}

function WallNiche({ palette, doorOpen }: { palette: ShelfFinishPalette; doorOpen: number }) {
  const slide = doorOpen * 0.55;
  return (
    <group>
      <Panel args={[1.5, 1.95, 0.28]} position={[0, 1.05, -0.12]} color={palette.backdrop} roughness={0.9} />
      <Panel args={[1.42, 0.06, 0.24]} position={[0, 0.55, -0.02]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      <Panel args={[1.42, 0.06, 0.24]} position={[0, 1.35, -0.02]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      <group position={[0.71, 1.05, 0.08]} rotation={[0, 0, 0]}>
        <group position={[slide, 0, 0]}>
          <Panel args={[0.04, 1.85, 0.32]} position={[0, 0, 0]} color={palette.lacquer} roughness={0.25} />
          <mesh position={[0, 0, 0.17]}>
            <planeGeometry args={[0.02, 1.6]} />
            <meshPhysicalMaterial
              color="#ffffff"
              transparent
              opacity={0.12 + doorOpen * 0.08}
              roughness={0.05}
              metalness={0}
              transmission={0.6}
            />
          </mesh>
        </group>
      </group>
      <pointLight position={[0, 1.5, 0.35]} intensity={0.4 * doorOpen} color="#fff5e8" distance={3} />
    </group>
  );
}

function BoutiqueVitrine({ palette, doorOpen }: { palette: ShelfFinishPalette; doorOpen: number }) {
  const doorAngle = doorOpen * 1.35;
  return (
    <group>
      <Panel args={[1.45, 0.1, 0.48]} position={[0, 0.15, 0]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      <Panel args={[0.08, 2.15, 0.44]} position={[-0.68, 1.12, 0]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      <Panel args={[0.08, 2.15, 0.44]} position={[0.68, 1.12, 0]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
      {[0.4, 1.1, 1.8].map((y) => (
        <group key={y}>
          <Panel args={[1.32, 0.05, 0.4]} position={[0, y, 0.02]} color={palette.lacquer} roughness={palette.lacquerRoughness} />
          <BrassTrim args={[1.34, 0.015, 0.015]} position={[0, y + 0.03, 0.22]} palette={palette} />
        </group>
      ))}
      <group position={[-0.66, 1.1, 0.22]} rotation={[0, -doorAngle, 0]}>
        <Panel args={[0.03, 2, 0.38]} position={[0, 0, 0]} color={palette.lacquer} roughness={0.2} />
        <mesh position={[0.02, 0, 0]}>
          <planeGeometry args={[0.02, 1.85]} />
          <meshPhysicalMaterial color="#e8e4e0" transparent opacity={0.15} transmission={0.55} roughness={0.04} />
        </mesh>
      </group>
      <group position={[0.66, 1.1, 0.22]} rotation={[0, doorAngle, 0]}>
        <Panel args={[0.03, 2, 0.38]} position={[0, 0, 0]} color={palette.lacquer} roughness={0.2} />
        <mesh position={[-0.02, 0, 0]}>
          <planeGeometry args={[0.02, 1.85]} />
          <meshPhysicalMaterial color="#e8e4e0" transparent opacity={0.15} transmission={0.55} roughness={0.04} />
        </mesh>
      </group>
      <mesh position={[0, 2.32, 0.14]}>
        <boxGeometry args={[1.1, 0.35, 0.06]} />
        <meshStandardMaterial
          color={palette.lacquer}
          roughness={0.25}
          emissive={palette.accent}
          emissiveIntensity={0.25 + doorOpen * 0.45}
        />
      </mesh>
      <BrassTrim args={[1.15, 0.025, 0.025]} position={[0, 2.15, 0.24]} palette={palette} />
    </group>
  );
}

export function ShelfFixtureMesh({ presetId, palette, doorOpen }: ShelfFixtureMeshProps) {
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[4, 4]} />
        <meshStandardMaterial color="#2a2224" roughness={0.95} />
      </mesh>
      {presetId === "stand-organic" ? (
        <StandOrganic palette={palette} doorOpen={doorOpen} />
      ) : presetId === "wall-niche" ? (
        <WallNiche palette={palette} doorOpen={doorOpen} />
      ) : (
        <BoutiqueVitrine palette={palette} doorOpen={doorOpen} />
      )}
    </group>
  );
}