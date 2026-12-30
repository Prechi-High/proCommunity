import { create } from "zustand";

export type ManageTab = "home" | "overview" | "activities" | "members" | "insights" | "settings";

export type CircleView =
  | { kind: "manage"; tab: ManageTab }
  | { kind: "journey"; id: string }
  | { kind: "activity"; id: string }
  | { kind: "moment" }
  | { kind: "watch"; id: string };

type State = {
  circleId: string | null;
  stack: CircleView[];
  open: (circleId: string, view: CircleView) => void;
  /** Changes the screen on top without adding a step back. */
  replace: (view: CircleView) => void;
  close: () => void;
  reset: () => void;
};

/** Screens open on top of a Circle, kept here so the URL can name the top one. */
export const useCircleViewStore = create<State>((set) => ({
  circleId: null,
  stack: [],
  open: (circleId, view) => set((s) => ({ circleId, stack: s.circleId === circleId ? [...s.stack, view] : [view] })),
  replace: (view) => set((s) => ({ stack: [...s.stack.slice(0, -1), view] })),
  close: () => set((s) => ({ stack: s.stack.slice(0, -1) })),
  reset: () => set({ circleId: null, stack: [] }),
}));

export const topCircleView = (state: State, circleId: string): CircleView | null =>
  state.circleId === circleId ? (state.stack[state.stack.length - 1] ?? null) : null;

/** The screen to keep mounted; the Moment composer and video viewer sit over it. */
export const circleScreen = (state: State, circleId: string): CircleView | null =>
  state.circleId === circleId
    ? (state.stack.filter((view) => view.kind !== "moment" && view.kind !== "watch").pop() ?? null)
    : null;

export function circlePath(circleId: string, view: CircleView | null): string {
  const base = `/circles/${circleId}`;
  if (!view) return base;
  if (view.kind === "manage") return view.tab === "home" ? `${base}/manage` : `${base}/manage/${view.tab === "overview" ? "dashboard" : view.tab}`;
  if (view.kind === "moment") return `${base}/moment/new`;
  if (view.kind === "watch") return `${base}/moments/${view.id}`;
  return `${base}/${view.kind === "journey" ? "journeys" : "activities"}/${view.id}`;
}

export function parseCirclePath(pathname: string): { circleId: string; view: CircleView | null } | null {
  const id = "([0-9a-fA-F-]{36})";
  const match = pathname.match(new RegExp(`^/circles/${id}(?:/(.*?))?/?$`));
  if (!match) return null;
  const circleId = match[1];
  const rest = match[2] ?? "";
  let part: RegExpMatchArray | null;
  if ((part = rest.match(/^manage(?:\/(dashboard|activities|members|insights|settings))?$/))) {
    return { circleId, view: { kind: "manage", tab: part[1] === "dashboard" ? "overview" : (part[1] as ManageTab | undefined) ?? "home" } };
  }
  if ((part = rest.match(new RegExp(`^(journeys|activities)/${id}$`)))) {
    return { circleId, view: { kind: part[1] === "journeys" ? "journey" : "activity", id: part[2] } };
  }
  if ((part = rest.match(new RegExp(`^moments/${id}$`)))) {
    return { circleId, view: { kind: "watch", id: part[1] } };
  }
  return { circleId, view: rest === "moment/new" ? { kind: "moment" } : null };
}
