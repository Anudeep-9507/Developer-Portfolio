"use client";

import { useEffect, useRef, useState } from "react";
import { mazeLinks } from "@/content/site";
import { createMaze, run, runTime, scatter } from "@/field/maze";
import { field, useField } from "@/field/store";
import { Out } from "./Out";

const NODE = 4;

/** Where a square sits on the surface, for its label. */
function spot(node: number, cols: number, rows: number) {
  const u = (node % cols) * NODE - (cols * NODE) / 2 + 1.5;
  const v = Math.floor(node / cols) * NODE - (rows * NODE) / 2 + 1.5;
  return `${u} ${v} 5`;
}

function search() {
  const next = run(field.get().maze, performance.now());
  // Without motion, the answer is simply there.
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) next.startedAt! -= runTime(next);
  field.set({ maze: next });
}

export function Playground() {
  const maze = useField((s) => s.maze);
  const section = useRef<HTMLElement>(null);
  const [finished, setFinished] = useState<number | null>(null);

  useEffect(() => {
    // A phone gets fewer, larger squares, so each one is big enough to press.
    if (window.innerWidth < 820 && window.innerHeight > window.innerWidth) {
      field.set({ maze: scatter(createMaze(18, 18)) });
    }
    // The first time someone gets here, it runs by itself, so they can see what it does.
    let timer = 0;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return clearTimeout(timer);
        timer = window.setTimeout(() => {
          watcher.disconnect();
          if (field.get().maze.startedAt === null) search();
        }, 1700);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    watcher.observe(section.current!);
    return () => {
      clearTimeout(timer);
      watcher.disconnect();
    };
  }, []);

  useEffect(() => {
    if (maze.startedAt === null) return;
    const left = maze.startedAt + runTime(maze) - performance.now();
    const timer = setTimeout(() => setFinished(maze.startedAt), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [maze]);

  const searching = maze.startedAt !== null && finished !== maze.startedAt;
  const walls = maze.walls.some(Boolean);
  let result = "Press or drag to draw walls, then find the path.";
  if (searching) result = "Searching outward from the start.";
  else if (maze.startedAt !== null) {
    result = maze.path.length
      ? `Checked ${maze.visited.length} squares. The shortest way takes ${maze.path.length - 1} steps.`
      : "There’s no way through. Open a gap and try again.";
  }

  return (
    <section id="playground" ref={section} className="scene pinned playground" data-scene="maze">
      <div className="pin">
        <div className="playground-text" data-quiet>
          <h2>Dijkstra, under your cursor</h2>
          <p>
            I built a pathfinding visualiser. <span className="on-surface">Here it runs on the page itself.</span>
          </p>
          <div className="actions on-surface">
            <button type="button" className="block-button is-solid" disabled={searching} onClick={search}>
              Find the path
            </button>
            <button type="button" className="block-button" onClick={() => field.set({ maze: scatter(maze) })}>
              New walls
            </button>
            {walls && (
              <button
                type="button"
                className="block-button"
                onClick={() => field.set({ maze: createMaze(maze.cols, maze.rows) })}
              >
                Clear
              </button>
            )}
          </div>
          <p className="demo-line on-surface" role="status">
            {result}
          </p>
          <p className="links">
            <Out href={mazeLinks.live}>Open the original</Out>
            <Out href={mazeLinks.source}>Read the code</Out>
          </p>
        </div>
        <div className="stage is-drawable" data-stage aria-hidden="true">
          <span className="at is-tag" data-at={spot(maze.start, maze.cols, maze.rows)}>
            Start
          </span>
          <span className="at is-tag" data-at={spot(maze.goal, maze.cols, maze.rows)}>
            Goal
          </span>
        </div>
      </div>
    </section>
  );
}
