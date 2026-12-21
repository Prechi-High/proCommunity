export {
  UnmaskMotionProvider,
  UNMASK_EASE,
  UNMASK_SPRINGS,
  triggerHaptic,
  useUnmaskReducedMotion,
} from "./MotionProvider";
export type { HapticStyle } from "./MotionProvider";

export { ProductVessel3D, inferVesselShape } from "./ProductVessel3D";
export { LiveRoutineShelf } from "./LiveRoutineShelf";
export { inferDispenseKind } from "./productDispenseKind";
export type { DispenseKind } from "./productDispenseKind";
export type { ProductVessel3DProps, VesselShape } from "./ProductVessel3D";

export { RitualStepCard } from "./RitualStepCard";
export type { RitualStepCardProps, RitualDueProduct } from "./RitualStepCard";

export { SessionFinaleCard } from "./SessionFinaleCard";
export type { SessionFinaleCardProps, EarnedMilestoneBadge } from "./SessionFinaleCard";

export {
  MagneticShelfItem,
  CategoryFallbackCard,
  ReorderableRoutineList,
} from "./ShelfToRoutineMotion";
export type {
  MagneticShelfItemProps,
  CategoryFallbackOption,
  CategoryFallbackCardProps,
  ReorderableItem,
  ReorderableRoutineListProps,
} from "./ShelfToRoutineMotion";
