import type { ShelfFinishId } from "./constants";

export interface ShelfFinishPalette {
  lacquer: string;
  lacquerRoughness: number;
  metal: string;
  metalRoughness: number;
  accent: string;
  backdrop: string;
}

export const SHELF_FINISH_PALETTES: Record<ShelfFinishId, ShelfFinishPalette> = {
  "lacquer-black-brass": {
    lacquer: "#0c0a0b",
    lacquerRoughness: 0.22,
    metal: "#c9a227",
    metalRoughness: 0.35,
    accent: "#690719",
    backdrop: "#1a1214",
  },
  "walnut-oil-brass": {
    lacquer: "#3d2818",
    lacquerRoughness: 0.55,
    metal: "#b8923a",
    metalRoughness: 0.42,
    accent: "#5c3d2e",
    backdrop: "#241a14",
  },
  "white-lacquer-gold": {
    lacquer: "#f4f0ec",
    lacquerRoughness: 0.18,
    metal: "#d4af37",
    metalRoughness: 0.28,
    accent: "#8a6d3b",
    backdrop: "#ebe4dc",
  },
};