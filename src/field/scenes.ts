import { field, pressBed, ROOMS, type Bed, type FieldState } from "./store";
import { hub as community, outcomes, roles } from "@/content/site";
import { PATH_MS, runTime, VISIT_MS, withWall } from "./maze";
import type { Layer, Painter } from "./painter";

/** Each scene is one shape the surface can take: how to frame it, how to draw it, and what a press does. */

export type SceneId =
  | "name"
  | "portrait"
  | "outcomes"
  | "hostelrr"
  | "studybuddy"
  | "passport"
  | "pitchit"
  | "hub"
  | "maze"
  | "skills"
  | "timeline"
  | "range"
  | "calm"
  | "contact";

export type Frame = {
  /** The shape's size in blocks. The camera backs off until it fits the space the page leaves for it. */
  width: number;
  depth: number;
  /** Camera angles in degrees: around the shape, and above it. */
  yaw: number;
  pitch: number;
};

export type Context = {
  portrait: boolean;
  time: number;
  state: FieldState;
  /** Where the pointer rests on the surface, in blocks from the middle. */
  pointer: { u: number; v: number; over: boolean };
  face: CanvasImageSource;
};

export interface Scene {
  /** Wall colours: right-facing, left-facing, front-facing. */
  pigments: [string, string, string];
  /** From 0 to 1: how far walls take the colour of their own block instead of a pigment. */
  own?: number;
  /** Height of the slow swell that runs across a resting surface. */
  ambient?: number;
  /** Cuts the swell into flat steps this tall, like the contour lines on a map. */
  terrace?: number;
  /** Keeps the surface level and out of sight: no swell, no ripples, and nothing lifts under the pointer. */
  flat?: boolean;
  /** How far the camera travels round the shape as the section scrolls, in degrees. */
  sweep?: number;
  /** How far the camera leans after the pointer, in degrees. */
  lean?: number;
  frame(ctx: Context): Frame;
  paint(p: Painter, ctx: Context): void;
  /** How long each block waits before it moves when this shape first appears, in seconds. */
  arrive?(u: number, v: number): number;
  /** Where a change spreads from, and how many blocks it covers in a second. Without one, it starts at the pointer. */
  spread?(state: FieldState): (Spot & { speed: number }) | null;
  /** The part of the state this shape depends on. The surface redraws when it changes. */
  watch?(state: FieldState): unknown;
  /** Runs every frame. Return true to redraw. */
  tick?(ctx: Context): boolean;
  /** Somewhere to send a ripple from, now and then. Runs every frame, and mostly returns null. */
  beat?(ctx: Context): Spot | null;
  press?(u: number, v: number, ctx: Context): void;
  drag?(u: number, v: number, ctx: Context, first: boolean): void;
}

const NAME = "Anudeep";

const CYAN = "#29c5ff";
const AZURE = "#2f7bff";
const COBALT = "#2f7bff";
const SEA = "#3d8bff";
const AMBER = "#ffc247";

/* Name: nothing but colour, so the page being built in front of it has all the attention -------------------------- */

const name: Scene = {
  pigments: ["#5fb2ff", "#8cc8ff", AZURE],
  flat: true,
  frame: ({ portrait }) => ({ width: 118, depth: 84, yaw: -16, pitch: portrait ? 50 : 42 }),
  paint() {},
};

/** Breaks a phrase into at most two lines, at the space nearest the middle. */
function split(phrase: string, limit: number): string[] {
  if (phrase.length <= limit || !phrase.includes(" ")) return [phrase];
  const middle = phrase.length / 2;
  let best = -1;
  for (let i = 0; i < phrase.length; i++) {
    if (phrase[i] === " " && (best === -1 || Math.abs(i - middle) < Math.abs(best - middle))) best = i;
  }
  return [phrase.slice(0, best), phrase.slice(best + 1)];
}

/* Portrait --------------------------------------------------------------------------------------------------- */

/** The portrait is a print in a few flat blues, each cut as its own layer. Deepest and lowest first. */
const SKIN = ["#2560e8", "#3f83ff", "#62a2ff", "#8abfff", "#b3d7ff", "#dcedff", "#ffffff"];
const SHIRT = ["#2f7bff", "#4a94ff", "#69abff"];

/** Where the middle of each lens falls, in blocks. */
const LENSES = [-12.4, 9.6];

const portrait: Scene = {
  pigments: [AZURE, CYAN, COBALT],
  ambient: 0.8,
  own: 0.55,
  // Faces the viewer squarely and stays that way, so the head never looks tilted.
  sweep: 0,
  lean: 3,
  frame: () => ({ width: 92, depth: 98, yaw: 0, pitch: 76 }),
  paint(p, { face }) {
    // A sun behind the head, with the ripples it sends out across the water.
    for (let v = -52; v <= 40; v++) {
      for (let u = -50; u <= 50; u++) {
        const r = Math.hypot(u, v + 10);
        if (r <= 34) p.set(u, v, 2, AMBER);
        else if (r <= 46 && (r - 34) % 4 >= 2) p.set(u, v, 1.6, r < 40 ? "#3d86ff" : "#7fb4ff");
      }
    }
    p.image(face, 92, 100, (x, y, [r, g, b]) => {
      // The shoulders break up into single blocks before they reach the edge of the picture.
      const grain = Math.sin(x * 9187.3 + y * 5113.7) * 43758.5453;
      if (grain - Math.floor(grain) < (y - 0.39) / 0.12) return null;
      const light = (r * 0.3 + g * 0.59 + b * 0.11) / 255;
      // A rough head: highest at the nose, falling away to the ears, with the shoulders sitting lower.
      const head = Math.exp(-((x / 0.24) ** 2 + ((y + 0.06) / 0.3) ** 2));
      if (b > r + 8 && y > 0.22) {
        const tone = clamp(Math.floor((light - 0.45) * 10), 0, SHIRT.length - 1);
        return { height: 3 + tone, color: SHIRT[tone] };
      }
      const tone = clamp(Math.floor(((light - 0.12) / 0.7) * SKIN.length), 0, SKIN.length - 1);
      return { height: 3 + head * 4 + tone * 0.6, color: SKIN[tone] };
    });
    // The glasses' clear frames are too fine for blocks this size, so they are traced from the photo.
    const frame = (u: number, v: number) => p.set(u, v, 10.5, AMBER);
    for (let v = -14; v <= 4; v++) {
      for (let u = -22; u <= 20; u++) {
        if (LENSES.some((lens) => Math.abs(Math.hypot(u - lens, (v + 4.6) * 1.06) - 7.9) < 0.55)) frame(u, v);
      }
    }
    for (let u = -4; u <= 1; u++) frame(u, -7);
    for (let i = 0; i < 3; i++) {
      frame(-21 - i, -7);
      frame(18 + i, -7);
    }
  },
};

/* Outcomes: one result at a time, spelled out ------------------------------------------------------------------ */

/** The picture under each number, in the order of `outcomes`. Everything countable is drawn to the real count. */
const RESULT: ((p: Painter) => void)[] = [
  // Fifty record cards.
  (p) => {
    for (let i = 0; i < 50; i++) {
      const [u, v] = [-49 + (i % 10) * 10, 1 + Math.floor(i / 10) * 8];
      p.rect(u, v, 8, 6, 4 + (i % 10) * 0.7, "#d5e8ff");
      p.rect(u, v, 8, 1, 5 + (i % 10) * 0.7, i % 7 === 3 ? AMBER : "#4a9cff");
      p.rect(u + 1, v + 3, 5, 1, 3.6 + (i % 10) * 0.7, "#5f86d8");
    }
  },
  // Two bars, the second 45% longer.
  (p) => {
    p.rect(-49, 5, 67, 12, 7, "#5aa8ff");
    p.rect(-49, 22, 97, 12, 12, AMBER);
  },
  // Twenty questions, of which five have sunk.
  (p) => {
    for (let i = 0; i < 20; i++) {
      const [u, v] = [-49 + (i % 7) * 14.2, 1 + Math.floor(i / 7) * 13];
      const gone = i % 4 === 2;
      const x = Math.round(u) + (i >= 14 ? 7 : 0);
      p.rect(x, v, 12, 7, gone ? 0.8 : 8, gone ? "#8dbdff" : "#ffffff");
      p.rect(x + 2, v + 7, 3, 2, gone ? 0.8 : 8, gone ? "#8dbdff" : "#ffffff");
      if (!gone) for (let dot = 0; dot < 3; dot++) p.rect(x + 2 + dot * 3, v + 3, 2, 2, 7, "#2f7bff");
    }
  },
  // 270 people, and one of them on top.
  (p) => {
    for (let i = 0; i < 270; i++) p.rect(-45 + (i % 30) * 3, 5 + Math.floor(i / 30) * 3, 2, 2, 3.4, i % 5 ? "#6db4ff" : "#cfe5ff");
    p.rect(-6, 14, 11, 11, 7, "#ffffff");
    p.rect(-4, 16, 7, 7, 18, AMBER);
  },
  // Fifty students, and one mentor.
  (p) => {
    for (let i = 0; i < 50; i++) p.disc(-36 + (i % 10) * 9 + (Math.floor(i / 10) % 2) * 3, 12 + Math.floor(i / 10) * 6, 2.3, 5, i % 3 ? "#8cc6ff" : "#ffffff", 2);
    p.disc(-46, 24, 5, 12, AMBER, 5);
  },
];

const outcomesScene: Scene = {
  pigments: [AZURE, CYAN, COBALT],
  ambient: 1.8,
  sweep: 16,
  lean: 8,
  frame: () => ({ width: 112, depth: 88, yaw: 7, pitch: 56 }),
  watch: (s) => s.outcome,
  paint(p, { state }) {
    // This typeface strikes through its zeros, which reads as another letter at this size. Its O is a plain ring.
    p.text([outcomes[state.outcome].value.replaceAll("0", "O")], { width: 92, depth: 32, v: -25, height: 14, stretch: 1.25, color: "#ffffff" });
    RESULT[state.outcome](p);
  },
};

/* Hostelrr: a building, seen from above, with a bed on every block ------------------------------------------- */

const BED = { width: 10, depth: 15 };
type Spot = { u: number; v: number };

const BED_SPOTS: Spot[] = (() => {
  const spots: Spot[] = [];
  ROOMS.forEach((floor, row) => {
    let u = -45;
    floor.forEach(({ beds }) => {
      beds.forEach(() => {
        spots.push({ u, v: -22 + row * 20 });
        u += BED.width + 1;
      });
      u += 6;
    });
  });
  return spots;
})();

const BED_LOOK: Record<Bed, { height: number; color: string; pillow: string }> = {
  paid: { height: 8, color: "#ffd98a", pillow: "#fff6dd" },
  due: { height: 11, color: "#ff8f6e", pillow: "#ffe3d8" },
  free: { height: 3.4, color: "#8dbdff", pillow: "#c3dcff" },
};

const hostelrr: Scene = {
  pigments: [AZURE, "#5fb2ff", "#3d8bff"],
  ambient: 0.8,
  sweep: 48,
  lean: 8,
  frame: () => ({ width: 98, depth: 86, yaw: -20, pitch: 54 }),
  watch: (s) => s.beds,
  paint(p, { state }) {
    p.rect(-49, -26, 98, 67, 5, "#e8f3ff");
    for (let row = 0; row < 14; row++) {
      const half = Math.round(6 + (row / 13) * 43);
      p.rect(-half, -40 + row, half * 2, 1, 8 + (13 - row) * 0.4, row < 3 ? "#58b0ff" : "#1f6bff");
    }
    BED_SPOTS.forEach(({ u, v }, i) => {
      const look = BED_LOOK[state.beds[i]];
      p.rect(u, v, BED.width, BED.depth, look.height, look.color);
      p.rect(u + 2, v + 1, BED.width - 4, 3, look.height + 1, look.pillow);
    });
  },
  press(u, v) {
    const hit = BED_SPOTS.findIndex((s) => u >= s.u && u < s.u + BED.width && v >= s.v && v < s.v + BED.depth);
    if (hit !== -1) pressBed(hit);
  },
};

/* StudyBuddy: Buddy, from the mascot's own artwork, inside a ring that fills as he focuses -------------------- */

const buddyLayers = (() => {
  let cache: { body: Layer[]; eyes: Path2D; mouth: Path2D; smile: Path2D } | null = null;
  return () => {
    if (cache) return cache;
    const eyes = new Path2D();
    eyes.ellipse(54, 68, 4.6, 6.2, 0, 0, Math.PI * 2);
    eyes.ellipse(80, 65, 4.6, 6.2, 0, 0, Math.PI * 2);
    cache = {
      body: [
        {
          path: new Path2D("M45 110a7 4.5 0 1 0 14 0a7 4.5 0 1 0 -14 0M69 110a7 4.5 0 1 0 14 0a7 4.5 0 1 0 -14 0"),
          height: 3,
          color: "#0b1230",
        },
        {
          path: new Path2D(
            "M30 41 C23 43 19 47 20 54 L27 98 C28 104 32 107 38 106 C46 105 54 106 62 109 L36 48 Z",
          ),
          height: 4,
          color: "#3e70e0",
        },
        {
          path: new Path2D(
            "M31 48 C30 36 35 30 43 30 C53 30 61 35 66 45 C71 35 80 27 91 26 C98 26 100 30 100 36 L100 48 Z",
          ),
          height: 9,
          color: "#ffffff",
        },
        {
          path: new Path2D(
            "M28 50 C27 44 31 41 38 41 C50 41 59 45 66 51 C73 45 84 40 95 40 C101 40 104 43 104 49 L107 93 C107 99 103 102 97 102 C86 103 77 105 70 110 C68 111.5 65.5 111.5 63.5 110 C56 105 46 103 36 104 C31 104 28 101 28 96 Z",
          ),
          height: 7,
          color: "#6a9cf8",
        },
        {
          path: new Path2D("M97 17 L99.5 8 M104 22 L112 14 M107 30 L117 28"),
          stroke: 5,
          height: 6,
          color: "#fcc94a",
        },
      ],
      eyes,
      mouth: new Path2D("M58 80 C59 91 77 91 78 78 C72 80 64 81 58 80 Z"),
      smile: new Path2D("M59 82 Q68 90 77 80"),
    };
    return cache;
  };
})();

const FOCUS_NOTCHES = 60;
let blinkUntil = 0;
let nextBlink = 0;
let look = "0,0";

const studybuddy: Scene = {
  pigments: [CYAN, "#6fa8ff", "#3d8bff"],
  ambient: 1.2,
  sweep: 44,
  lean: 10,
  frame: () => ({ width: 100, depth: 104, yaw: 13, pitch: 62 }),
  watch: (s) => (s.focus === null ? null : Math.floor(s.focus * FOCUS_NOTCHES)),
  tick({ time, pointer }) {
    let redraw = false;
    if (time > nextBlink) {
      blinkUntil = time + 0.16;
      nextBlink = time + 2.6 + Math.random() * 3;
      redraw = true;
    } else if (blinkUntil && time > blinkUntil) {
      blinkUntil = 0;
      redraw = true;
    }
    const seen = pointer.over
      ? `${Math.round(clamp(pointer.u / 30, -1, 1) * 3)},${Math.round(clamp(pointer.v / 30, -1, 1) * 3)}`
      : "0,0";
    if (seen !== look) {
      look = seen;
      redraw = true;
    }
    return redraw;
  },
  paint(p, { state }) {
    const session = state.focus !== null;
    if (state.focus !== null) {
      const done = Math.floor(state.focus * FOCUS_NOTCHES);
      for (let v = -52; v <= 52; v++) {
        for (let u = -52; u <= 52; u++) {
          const r = Math.hypot(u, v);
          if (r < 45.5 || r > 51) continue;
          const turn = ((Math.atan2(u, -v) / (Math.PI * 2) + 1) % 1) * FOCUS_NOTCHES;
          if (turn % 1 < 0.2) continue;
          const lit = turn < done;
          p.set(u, v, lit ? 7 : 1.6, lit ? "#ffc247" : "#7db4ff");
        }
      }
    }
    const { body, eyes, mouth, smile } = buddyLayers();
    const place = (ctx: CanvasRenderingContext2D) => {
      ctx.translate(52, 54);
      if (session) ctx.scale(0.63, 0.68);
      else ctx.scale(0.94, 1);
      ctx.translate(-65, -62);
    };
    p.layers(104, 108, body, place);
    const [dx, dy] = look.split(",").map(Number);
    const ink = "#0b1230";
    const finished = state.focus === 1;
    p.layers(
      104,
      108,
      [
        finished
          ? { path: new Path2D("M48 70 Q54 61 60 70 M74 67 Q80 58 86 67"), stroke: 3.6, height: 7.8, color: ink }
          : blinkUntil
            ? { path: new Path2D("M49 68 H59 M75 65 H85"), stroke: 3, height: 7.6, color: ink }
            : { path: eyes, height: 8.8, color: ink },
        session && !finished
          ? { path: smile, stroke: 3, height: 7.6, color: ink }
          : { path: mouth, height: 7.6, color: ink },
      ],
      (ctx) => {
        place(ctx);
        ctx.translate(dx * 1.3, dy * 1.3);
      },
    );
  },
  press() {
    nextBlink = 0;
  },
};

/* PassportSahayak AI: a shelf of passages. The five that answer the question stand up ------------------------- */

const SHELF = { cols: 12, rows: 7, width: 7, depth: 9 };
/** For each sample question: the passages that match loosely, the closest five first. */
const MATCHES = [
  [29, 41, 66, 18, 55, 3, 14, 26, 30, 47, 52, 71, 77, 9, 62],
  [16, 38, 57, 72, 21, 5, 11, 33, 44, 50, 63, 68, 80, 27, 2],
  [45, 7, 34, 60, 75, 13, 22, 31, 40, 49, 58, 70, 82, 19, 25],
];

const shelfSpot = (i: number): Spot => ({
  u: -48 + (i % SHELF.cols) * (SHELF.width + 1),
  v: -35 + Math.floor(i / SHELF.cols) * (SHELF.depth + 1),
});

/** The middle of each passage an answer cites. */
export const citedSpots = (question: number): Spot[] =>
  MATCHES[question].slice(0, 5).map((i) => {
    const { u, v } = shelfSpot(i);
    return { u: u + SHELF.width / 2, v: v + SHELF.depth / 2 };
  });

const passport: Scene = {
  pigments: [AZURE, "#5aa8ff", "#3d8bff"],
  ambient: 0.8,
  sweep: 44,
  lean: 8,
  frame: () => ({ width: 98, depth: 76, yaw: -22, pitch: 52 }),
  watch: (s) => `${s.question}/${s.step}`,
  paint(p, { state }) {
    const near = MATCHES[state.question];
    const best = new Set(near.slice(0, 5));
    const loose = new Set(near);
    for (let i = 0; i < SHELF.cols * SHELF.rows; i++) {
      const { u, v } = shelfSpot(i);
      const chosen = state.step >= 3 && best.has(i);
      const candidate = state.step === 2 && loose.has(i);
      const height = chosen ? 12 : candidate ? 5 : state.step >= 3 ? 1.2 : 2.4;
      const color = chosen ? AMBER : candidate ? "#5aa8ff" : "#ffffff";
      p.rect(u, v, SHELF.width, SHELF.depth, height, color, chosen || candidate ? 1 : 0.8);
      for (let line = 0; line < 3 && !chosen; line++) {
        const length = line === 2 ? 3 : 5;
        p.rect(u + 1, v + 2 + line * 2, length, 1, height - 0.5, "#1b2a63", 0.22);
      }
    }
  },
  press() {
    field.set((s) => ({ question: (s.question + 1) % MATCHES.length, step: 1 }));
  },
};

/* Pitchit: four steps from an idea to a live product ------------------------------------------------------------ */

const STEP_LOOK = [
  { height: 4, color: "#8cc6ff" },
  { height: 9, color: "#4a9cff" },
  { height: 14, color: "#1c6dff" },
  { height: 19, color: "#1a68ff" },
];
const STEP_WIDTH = 25;
const stepLeft = (i: number) => -51 + i * (STEP_WIDTH + 1);

/** The name of each step, on its front edge. */
export const stageLabels = STEP_LOOK.map((_, i) => `${stepLeft(i) + STEP_WIDTH / 2} 17 0.5`);

/** Fellow founders around the steps. More of them turn up as the idea moves on. */
const CROWD: Spot[] = [
  { u: -44, v: 31 },
  { u: -30, v: 36 },
  { u: -15, v: 30 },
  { u: -2, v: 36 },
  { u: 11, v: 30 },
  { u: 25, v: 36 },
  { u: 38, v: 30 },
  { u: 49, v: 37 },
];

const pitchit: Scene = {
  pigments: [AZURE, CYAN, SEA],
  ambient: 1.4,
  sweep: 44,
  lean: 10,
  frame: () => ({ width: 108, depth: 74, yaw: 17, pitch: 47 }),
  watch: (s) => s.stage,
  paint(p, { state }) {
    STEP_LOOK.forEach(({ height, color }, i) => {
      const here = i === state.stage;
      p.rect(stepLeft(i), -22, STEP_WIDTH, 44, height, here ? "#ffffff" : color);
      if (i < 3) p.rect(stepLeft(i) + STEP_WIDTH - 4, -3, 4, 8, height + 2.5, here ? "#d5e7ff" : color);
    });
    const { height } = STEP_LOOK[state.stage];
    const u = stepLeft(state.stage) + 12;
    p.disc(u, -5, 8, height + 4, AMBER, 6);
    CROWD.forEach((spot, i) => {
      const joined = i < 2 + state.stage * 2;
      p.disc(spot.u, spot.v, 3.4, joined ? 7 : 2.6, joined ? "#ffffff" : "#5fa8ff", 1.5);
    });
  },
  press(u, v) {
    const step = STEP_LOOK.findIndex((_, i) => u >= stepLeft(i) && u < stepLeft(i) + STEP_WIDTH);
    if (step !== -1 && Math.abs(v) < 26) field.set({ stage: step });
  },
};

/* Founders Hub: people gathered in four circles, all joined to the middle --------------------------------------- */

const CIRCLES: Spot[] = [
  { u: -31, v: -23 },
  { u: 31, v: -23 },
  { u: 31, v: 23 },
  { u: -31, v: 23 },
];

/** The name of each circle, behind the people in it. */
export const hubLabels = CIRCLES.map(({ u, v }) => `${u} ${v} 9`);

/** Everyone who isn't in a circle just now, scattered evenly round the edge. */
const CROWD_EDGE: Spot[] = Array.from({ length: 64 }, (_, i) => {
  const turn = i * 2.39996;
  const reach = 0.93 + ((i * 7) % 5) * 0.035;
  return { u: Math.cos(turn) * 54 * reach, v: Math.sin(turn) * 45 * reach };
});
let nextHello = 0;

const hub: Scene = {
  pigments: [AZURE, "#5aa8ff", "#3d8bff"],
  ambient: 1,
  sweep: 40,
  lean: 10,
  frame: () => ({ width: 116, depth: 98, yaw: -14, pitch: 55 }),
  watch: (s) => s.hub,
  beat({ time, state }) {
    if (time < nextHello) return null;
    nextHello = time + 1.7;
    return CIRCLES[state.hub];
  },
  paint(p, { state }) {
    CROWD_EDGE.forEach(({ u, v }, i) => p.disc(u, v, 1.7, 4, i % 4 ? "#3f86ff" : "#ffffff", 1.2));
    CIRCLES.forEach(({ u, v }, i) => {
      const here = i === state.hub;
      p.line(0, 0, u, v, 3, here ? 5 : 2.2, here ? AMBER : "#5aa2ff");
      p.disc(u, v, 17, here ? 4 : 2, here ? "#2f7bff" : "#8fc6ff");
      for (let n = 0; n < 14; n++) {
        const turn = (n / 14) * Math.PI * 2;
        p.disc(u + Math.cos(turn) * 13, v + Math.sin(turn) * 13, 2.2, here ? 13 : 6, here && n % 5 === 0 ? AMBER : "#ffffff", 1.6);
      }
    });
    p.disc(0, 0, 11, 7, "#2f7bff");
    p.disc(0, 0, 7, 15, AMBER, 6);
  },
  press(u, v) {
    const hit = CIRCLES.findIndex((spot) => Math.hypot(u - spot.u, v - spot.v) < 18);
    if (hit !== -1) field.set({ hub: hit });
    else if (Math.hypot(u, v) < 12) field.set((s) => ({ hub: (s.hub + 1) % community.circles.length }));
  },
};

/* Maze: Dijkstra's algorithm, drawn as it runs ---------------------------------------------------------------- */

const NODE = 4;
let shown = -1;
let drawing: boolean | null = null;

function nodeAt(u: number, v: number, ctx: Context): number {
  const { cols, rows } = ctx.state.maze;
  const col = Math.floor((u + (cols * NODE) / 2) / NODE);
  const row = Math.floor((v + (rows * NODE) / 2) / NODE);
  return col < 0 || row < 0 || col >= cols || row >= rows ? -1 : row * cols + col;
}

const maze: Scene = {
  pigments: [AZURE, CYAN, "#3d8bff"],
  sweep: 26,
  lean: 6,
  frame: ({ state }) => ({
    width: state.maze.cols * NODE + 2,
    depth: state.maze.rows * NODE + 4,
    yaw: -10,
    pitch: 58,
  }),
  watch: (s) => s.maze,
  tick({ state }) {
    const { startedAt } = state.maze;
    if (startedAt === null) return false;
    const elapsed = performance.now() - startedAt;
    const frame = Math.min(Math.floor(elapsed / VISIT_MS), Math.ceil(runTime(state.maze) / VISIT_MS));
    if (frame === shown) return false;
    shown = frame;
    return true;
  },
  paint(p, { state }) {
    const { cols, rows, walls, start, goal, visited, path, startedAt } = state.maze;
    const elapsed = startedAt === null ? -1 : performance.now() - startedAt;
    const left = -(cols * NODE) / 2;
    const top = -(rows * NODE) / 2;
    const tile = (node: number, height: number, color: string, alpha = 1) =>
      p.rect(left + (node % cols) * NODE, top + Math.floor(node / cols) * NODE, NODE - 1, NODE - 1, height, color, alpha);

    for (let node = 0; node < cols * rows; node++) {
      if (walls[node]) tile(node, 6, "#4a94ff");
      else tile(node, 0.7, "#f3f8ff", 1);
    }
    const seen = elapsed < 0 ? 0 : Math.min(visited.length, Math.floor(elapsed / VISIT_MS));
    for (let i = 0; i < seen; i++) tile(visited[i], 1.8, i > seen - 14 && seen < visited.length ? "#5fc4ff" : "#a9d8ff");
    const walked = elapsed < 0 ? 0 : Math.floor((elapsed - visited.length * VISIT_MS) / PATH_MS);
    for (let i = 0; i < Math.min(path.length, walked); i++) tile(path[i], 9, AMBER);
    tile(start, 11, "#22c493");
    tile(goal, 11, "#ff8f6e");
  },
  press(u, v, ctx) {
    if (drawing !== null) return;
    const node = nodeAt(u, v, ctx);
    if (node !== -1) field.set({ maze: withWall(ctx.state.maze, node, !ctx.state.maze.walls[node]) });
  },
  drag(u, v, ctx, first) {
    const node = nodeAt(u, v, ctx);
    if (node === -1) return;
    if (first || drawing === null) drawing = !ctx.state.maze.walls[node];
    const next = withWall(ctx.state.maze, node, drawing);
    if (next !== ctx.state.maze) field.set({ maze: next });
  },
};

/* Skills: whatever is chosen, spelled out ---------------------------------------------------------------------- */

const skills: Scene = {
  pigments: [CYAN, "#69b4ff", COBALT],
  ambient: 1.2,
  sweep: 44,
  lean: 14,
  frame: () => ({ width: 100, depth: 62, yaw: -16, pitch: 56 }),
  watch: (s) => s.skill,
  paint(p, { state }) {
    p.text(split(state.skill, 7), { width: 98, depth: 58, height: 12, stretch: 1.2, gap: 6, color: "#ffffff" });
  },
};

/* Timeline: every bar is to scale, from the first month of the degree to this month ----------------------------- */

const TODAY: [number, number] = [new Date().getFullYear(), new Date().getMonth() + 1];
const FIRST = Math.min(...roles.map(({ from }) => from[0] * 12 + from[1]));
const monthOf = ([year, month]: [number, number]) => year * 12 + month - FIRST;
const SPAN = monthOf(TODAY) + 1;
/** Blocks to a month. Two while they fit, a little less as the years add up. */
const UNIT = Math.min(2, 112 / SPAN);
const at = (month: number) => Math.round((month - SPAN / 2) * UNIT);

const ERA_LOOK: Record<string, { v: number; depth: number; height: number; color: string }> = {
  degree: { v: -19, depth: 10, height: 3, color: "#ffffff" },
  metasketch: { v: -5, depth: 12, height: 6, color: "#7cc4ff" },
  massmutual: { v: -5, depth: 12, height: 10, color: "#3f8cff" },
  infosys: { v: -5, depth: 12, height: 16, color: "#1f6bff" },
};

const ERAS = roles.map(({ id, from, to }) => {
  const u = at(monthOf(from));
  return { id, u, width: at(monthOf(to ?? TODAY) + 1) - u, ...ERA_LOOK[id] };
});

/** The jobs in the order they began, which is the order the timeline tells them in. */
export const STORY = [...ERAS].sort((a, b) => a.u - b.u).map(({ id }) => id);

/** Where the page puts its labels: a tag with a name on each bar, and a year under each January. */
export const eraLabels = ERAS.map(({ id, u, width, v, depth }) => ({
  id,
  at: `${u + Math.min(width / 2, 15)} ${v + depth / 2} 0.5`,
}));
export const yearLabels = Array.from({ length: TODAY[0] - 2022 }, (_, i) => ({
  year: 2023 + i,
  at: `${at(monthOf([2023 + i, 1])) + 0.5} 19 0`,
}));

const timeline: Scene = {
  pigments: [AZURE, "#8cc8ff", "#3d8bff"],
  sweep: 22,
  lean: 6,
  frame: ({ portrait }) => ({ width: SPAN * UNIT + 4, depth: portrait ? 44 : 39, yaw: portrait ? -8 : -5, pitch: portrait ? 50 : 41 }),
  watch: (s) => `${s.role}/${s.told}`,
  // Time passes from left to right, so the line of years is drawn that way, and each bar grows that way after it.
  arrive: (u) => 0.1 + ((u + (SPAN * UNIT) / 2) / (SPAN * UNIT)) * 0.9,
  spread({ role, told }) {
    const era = ERAS.find(({ id }) => id === role);
    return era && STORY[told - 1] === role ? { u: era.u, v: era.v + era.depth / 2, speed: Math.max(60, era.width / 0.7) } : null;
  },
  paint(p, { state }) {
    p.rect(at(0), 12, at(SPAN) - at(0), 1, 0.9, "#8f99c2");
    for (const { year } of yearLabels) p.rect(at(monthOf([year, 1])), 10, 1, 5, 1.8, "#4a5379");
    for (const { id, u, width, v, depth, height, color } of ERAS) {
      if (STORY.indexOf(id) < state.told) p.rect(u, v, width, depth, height + (state.role === id ? 5 : 0), color);
      else p.rect(u, v, width, depth, 0.7, color, 0.35);
    }
  },
  press(u, v) {
    const hit = ERAS.find((era) => u >= era.u && u < era.u + era.width && v >= era.v && v < era.v + era.depth);
    field.set({ role: hit?.id ?? null, told: STORY.length });
  },
};

/* Calm, and contact -------------------------------------------------------------------------------------------- */

const range: Scene = {
  pigments: ["#5fb2ff", "#8cc8ff", AZURE],
  ambient: 6,
  terrace: 1.4,
  sweep: 24,
  lean: 6,
  frame: () => ({ width: 128, depth: 84, yaw: 16, pitch: 46 }),
  paint() {},
};

const calm: Scene = {
  pigments: [AZURE, CYAN, SEA],
  ambient: 7,
  terrace: 1.6,
  sweep: 24,
  lean: 6,
  frame: () => ({ width: 128, depth: 84, yaw: -14, pitch: 50 }),
  paint() {},
};

const contact: Scene = {
  pigments: [AZURE, CYAN, SEA],
  ambient: 3.4,
  sweep: 40,
  lean: 15,
  frame: ({ portrait }) =>
    portrait ? { width: 90, depth: 62, yaw: 8, pitch: 60 } : { width: 140, depth: 62, yaw: 8, pitch: 56 },
  watch: (s) => s.word,
  paint(p, { portrait, state }) {
    const lines = state.word ? [state.word, `+ ${NAME}`] : ["Say", "hello"];
    p.text(lines, {
      width: portrait ? 88 : 136,
      depth: 60,
      height: 12,
      stretch: 1.2,
      gap: 6,
      justify: Boolean(state.word),
      color: "#ffffff",
    });
  },
};

export const SCENES: Record<SceneId, Scene> = {
  name,
  portrait,
  outcomes: outcomesScene,
  hostelrr,
  studybuddy,
  passport,
  pitchit,
  hub,
  maze,
  skills,
  timeline,
  range,
  calm,
  contact,
};

export function endDrag() {
  drawing = null;
}

function clamp(value: number, low: number, high: number) {
  return Math.min(high, Math.max(low, value));
}
