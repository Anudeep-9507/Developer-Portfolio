import { useSyncExternalStore } from "react";
import { roles } from "@/content/site";
import { createMaze, scatter, seeded, type Maze } from "./maze";

/** What the page and the surface both know. The page changes it; the surface redraws whatever depends on it. */

export type Bed = "free" | "paid" | "due";

/** Three floors, three rooms on each, from the sample hostel on hostelrr.in. */
export const ROOMS: { room: string; beds: Bed[] }[][] = [
  [
    { room: "301", beds: ["paid", "paid", "due"] },
    { room: "302", beds: ["paid", "free"] },
    { room: "303", beds: ["paid", "paid"] },
  ],
  [
    { room: "201", beds: ["paid", "due"] },
    { room: "202", beds: ["paid", "paid", "paid"] },
    { room: "203", beds: ["free", "paid"] },
  ],
  [
    { room: "101", beds: ["paid", "paid"] },
    { room: "102", beds: ["due", "paid"] },
    { room: "103", beds: ["paid", "free", "paid"] },
  ],
];

export type FieldState = {
  /** What the visitor typed, written on the hero's page, and spelled by the surface at the end. */
  word: string;
  /** Whether Skydive's box is open. */
  asking: boolean;
  beds: Bed[];
  /** The sample question being answered, and how far through the pipeline it is (0 is resting, 4 is answered). */
  question: number;
  step: number;
  /** A focus session in progress, from 0 to 1. Null when there isn't one. */
  focus: number | null;
  /** Which result the surface spells out, from `outcomes`. */
  outcome: number;
  /** How far the sample idea has got on Pitchit: 0 is an idea, 3 is live. */
  stage: number;
  /** Which circle of Founders Hub is lit. */
  hub: number;
  skill: string;
  role: string | null;
  /** How many of the jobs in the timeline have been told so far. The rest are only marked out on the ground. */
  told: number;
  maze: Maze;
};

const initial: FieldState = {
  word: "",
  asking: false,
  beds: ROOMS.flat().flatMap((r) => r.beds),
  question: 0,
  step: 0,
  focus: null,
  outcome: 0,
  stage: 0,
  hub: 0,
  skill: "Java",
  role: null,
  told: roles.length,
  maze: scatter(createMaze(28, 15), seeded(11)),
};

let state = initial;
const listeners = new Set<() => void>();

export const field = {
  get: () => state,
  set(patch: Partial<FieldState> | ((s: FieldState) => Partial<FieldState>)) {
    const next = typeof patch === "function" ? patch(state) : patch;
    state = { ...state, ...next };
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function useField<T>(select: (s: FieldState) => T): T {
  return useSyncExternalStore(
    field.subscribe,
    () => select(state),
    () => select(initial),
  );
}

const NEXT_BED: Record<Bed, Bed> = { free: "paid", paid: "due", due: "free" };

export function pressBed(index: number) {
  field.set((s) => ({ beds: s.beds.map((bed, i) => (i === index ? NEXT_BED[bed] : bed)) }));
}
