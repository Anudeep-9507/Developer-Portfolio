import type { Project } from "./site";

/**
 * The pages the hero builds. Each is a real screen of a live product, and every piece is cut from it. /public/pages holds
 * one picture per product with all its pieces in place, and each piece here is a window onto that picture.
 */

export type Piece = {
  /** How it is sketched before it lands: as a box, a line of writing, a list, or a drawing. */
  kind: "box" | "text" | "list" | "art";
  x: number;
  y: number;
  w: number;
  h: number;
  /** Corner radius. */
  r: number;
};

export type BuiltPage = {
  id: Project["id"];
  name: string;
  address: string;
  /** The colour of the page behind the pieces. */
  paper: string;
  /** The size the pieces are measured in. */
  size: [width: number, height: number];
  pieces: Piece[];
};

export const builtPages: BuiltPage[] = [
  {
    id: "studybuddy",
    name: "StudyBuddy",
    address: "studybuddy-space.vercel.app",
    paper: "#e4eefc",
    size: [1216, 760],
    pieces: [
      { kind: "box", x: 128, y: 0, w: 960, h: 58, r: 24 },
      { kind: "text", x: 32, y: 80, w: 484, h: 78, r: 0 },
      { kind: "box", x: 32, y: 183, w: 471, h: 272, r: 28 },
      { kind: "box", x: 519, y: 183, w: 373, h: 272, r: 28 },
      { kind: "box", x: 908, y: 183, w: 276, h: 272, r: 28 },
      { kind: "box", x: 32, y: 470, w: 276, h: 272, r: 28 },
      { kind: "box", x: 324, y: 470, w: 373, h: 272, r: 28 },
      { kind: "box", x: 713, y: 470, w: 471, h: 272, r: 28 },
      { kind: "art", x: 1079, y: 102, w: 84, h: 84, r: 0 },
    ],
  },
  {
    id: "pitchit",
    name: "PitchIt",
    address: "pitchit-waitlist.vercel.app",
    paper: "#f1f5f9",
    size: [1160, 725],
    pieces: [
      { kind: "box", x: 52, y: 10, w: 1037, h: 65, r: 33 },
      { kind: "text", x: 42, y: 267, w: 81, h: 17, r: 0 },
      { kind: "text", x: 42, y: 300, w: 455, h: 44, r: 0 },
      { kind: "text", x: 42, y: 361, w: 441, h: 46, r: 0 },
      { kind: "list", x: 42, y: 434, w: 448, h: 92, r: 0 },
      { kind: "box", x: 626, y: 162, w: 504, h: 468, r: 24 },
    ],
  },
  {
    id: "hostelrr",
    name: "Hostelrr",
    address: "hostelrr.in",
    paper: "#fbfdff",
    size: [1160, 725],
    pieces: [
      { kind: "text", x: 65, y: 33, w: 286, h: 48, r: 0 },
      { kind: "list", x: 851, y: 29, w: 244, h: 57, r: 0 },
      { kind: "box", x: 65, y: 130, w: 246, h: 103, r: 12 },
      { kind: "box", x: 327, y: 130, w: 246, h: 103, r: 12 },
      { kind: "box", x: 588, y: 130, w: 246, h: 103, r: 12 },
      { kind: "box", x: 850, y: 130, w: 246, h: 103, r: 12 },
      { kind: "box", x: 65, y: 257, w: 594, h: 450, r: 16 },
      { kind: "box", x: 675, y: 257, w: 420, h: 228, r: 16 },
      { kind: "box", x: 675, y: 500, w: 420, h: 96, r: 12 },
    ],
  },
];
