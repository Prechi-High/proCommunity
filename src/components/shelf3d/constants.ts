export const SHELF_PRESET_IDS = ["noir-solo", "stand-organic", "wall-niche", "boutique-vitrine"] as const;
export type ShelfPresetId = (typeof SHELF_PRESET_IDS)[number];

export const SHELF_FINISH_IDS = [
  "lacquer-black-brass",
  "walnut-oil-brass",
  "white-lacquer-gold",
] as const;
export type ShelfFinishId = (typeof SHELF_FINISH_IDS)[number];

export const DEFAULT_SHELF_PRESET: ShelfPresetId = "noir-solo";
export const DEFAULT_SHELF_FINISH: ShelfFinishId = "lacquer-black-brass";

export const SHELF_PRESET_LABELS: Record<ShelfPresetId, string> = {
  "noir-solo": "Noir Solo",
  "stand-organic": "Organic stand",
  "wall-niche": "Wall niche",
  "boutique-vitrine": "Boutique vitrine",
};

export const SHELF_FINISH_LABELS: Record<ShelfFinishId, string> = {
  "lacquer-black-brass": "Lacquer black + brass",
  "walnut-oil-brass": "Walnut + brass",
  "white-lacquer-gold": "White lacquer + gold",
};

export const SHELF_PRESET_TIER_COUNTS: Record<ShelfPresetId, number> = {
  "noir-solo": 1,
  "stand-organic": 3,
  "wall-niche": 2,
  "boutique-vitrine": 3,
};

export const SLOTS_PER_TIER = 4;