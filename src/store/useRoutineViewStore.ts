import { create } from "zustand";
import type { CreateEntry } from "@/components/routine/CreateRoutineFlow";
import type { DetailTab } from "@/components/routine/RoutineDetail";

type RoutineTarget = { routineId: string; tab?: DetailTab; checkIn?: boolean };

type State = {
  /** Routine the Routine tab should open next; consumed once. */
  target: RoutineTarget | null;
  createEntry: CreateEntry | null;
  openRoutine: (target: RoutineTarget) => void;
  clearTarget: () => void;
  setCreateEntry: (entry: CreateEntry | null) => void;
};

export const useRoutineViewStore = create<State>((set) => ({
  target: null,
  createEntry: null,
  openRoutine: (target) => set({ target }),
  clearTarget: () => set({ target: null }),
  setCreateEntry: (createEntry) => set({ createEntry }),
}));
