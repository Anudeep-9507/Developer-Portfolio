import type { SceneId } from "./scenes";

/**
 * The blues. Every section has its own light one, and the change from one to the next travels across the surface as a
 * ring. All of them take dark text, so keep them at least this light.
 */
export type Mood = {
  /** The still surface, low on the screen. */
  paper: string;
  /** The same surface further away, at the top of the screen and behind the menu. */
  far: string;
  /** What a swell or a ripple turns as it rises. */
  crest: string;
};

const mood = (paper: string, far: string, crest = "#ffffff"): Mood => ({ paper, far, crest });

const MOODS: Record<SceneId, Mood> = {
  // The first two values are repeated at the top of globals.css, for the moment before the surface starts.
  name: mood("#b9e6ff", "#8fd2ff"),
  portrait: mood("#dbe8ff", "#b9d3ff"),
  outcomes: mood("#b4dbff", "#93c8ff"),
  hostelrr: mood("#c6e9ff", "#9cd6ff"),
  studybuddy: mood("#d3e0ff", "#b0c9ff"),
  passport: mood("#bfeaf8", "#97d9f2"),
  pitchit: mood("#bcdcff", "#98c8ff"),
  hub: mood("#c4e6ff", "#9ad2ff"),
  maze: mood("#d6e4ff", "#b3cdff"),
  skills: mood("#b8e4ff", "#92d0ff"),
  timeline: mood("#dcebff", "#b9d6ff"),
  range: mood("#c4e8fb", "#9cd8f4"),
  calm: mood("#bfdcff", "#9ccaff"),
  contact: mood("#b3e2ff", "#8ccfff"),
};

export function moodOf(id: SceneId): Mood {
  return MOODS[id];
}

/** Gives the page's own background the colours that go with a mood. */
export function dress(mood: Mood) {
  const root = document.documentElement;
  root.style.setProperty("--paper", mood.paper);
  root.style.setProperty("--far", mood.far);
  // Colours the browser's own bar on phones.
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", mood.far);
}
