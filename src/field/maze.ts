/** The pathfinding grid behind the playground. Plain data in, plain data out: the surface only draws it. */

export type Maze = {
  cols: number;
  rows: number;
  walls: Uint8Array;
  start: number;
  goal: number;
  visited: number[];
  path: number[];
  /** When the search began, in performance.now() time. Null until someone asks for a path. */
  startedAt: number | null;
};

export const VISIT_MS = 6;
export const PATH_MS = 26;

export function createMaze(cols: number, rows: number): Maze {
  const middle = Math.floor(rows / 2) * cols;
  return {
    cols,
    rows,
    walls: new Uint8Array(cols * rows),
    start: middle + 3,
    goal: middle + cols - 4,
    visited: [],
    path: [],
    startedAt: null,
  };
}

/** Dijkstra's algorithm. Every step costs one, so the frontier is kept in buckets by distance. */
export function solve({ cols, rows, walls, start, goal }: Maze): { visited: number[]; path: number[] } {
  const distance = new Float64Array(cols * rows).fill(Infinity);
  const previous = new Int32Array(cols * rows).fill(-1);
  const visited: number[] = [];
  distance[start] = 0;
  let frontier = [start];

  while (frontier.length > 0) {
    const next: number[] = [];
    for (const node of frontier) {
      visited.push(node);
      if (node === goal) {
        const path: number[] = [];
        for (let at = goal; at !== -1; at = previous[at]) path.unshift(at);
        return { visited, path };
      }
      const col = node % cols;
      const neighbours = [
        node >= cols ? node - cols : -1,
        col < cols - 1 ? node + 1 : -1,
        node < cols * (rows - 1) ? node + cols : -1,
        col > 0 ? node - 1 : -1,
      ];
      for (const near of neighbours) {
        if (near === -1 || walls[near] || distance[node] + 1 >= distance[near]) continue;
        distance[near] = distance[node] + 1;
        previous[near] = node;
        next.push(near);
      }
    }
    frontier = next;
  }
  return { visited, path: [] };
}

export function withWall(maze: Maze, node: number, wall: boolean): Maze {
  if (node === maze.start || node === maze.goal || Boolean(maze.walls[node]) === wall) return maze;
  const walls = maze.walls.slice();
  walls[node] = wall ? 1 : 0;
  return { ...maze, walls, visited: [], path: [], startedAt: null };
}

/** Scatters walls, and tries again until there is a way through that isn't a straight line. */
export function scatter(maze: Maze, random: () => number = Math.random): Maze {
  const direct = (maze.goal % maze.cols) - (maze.start % maze.cols) + 1;
  for (let attempt = 0; attempt < 60; attempt++) {
    const walls = new Uint8Array(maze.cols * maze.rows);
    for (let i = 0; i < walls.length; i++) {
      walls[i] = i !== maze.start && i !== maze.goal && random() < 0.29 ? 1 : 0;
    }
    const candidate = { ...maze, walls, visited: [], path: [], startedAt: null };
    if (solve(candidate).path.length > direct + 2) return candidate;
  }
  return { ...maze, walls: new Uint8Array(maze.cols * maze.rows), visited: [], path: [], startedAt: null };
}

/** The same "random" numbers every time, so the first maze a visitor sees is a good one. */
export function seeded(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function run(maze: Maze, now: number): Maze {
  return { ...maze, ...solve(maze), startedAt: now };
}

export function runTime(maze: Maze): number {
  return maze.visited.length * VISIT_MS + maze.path.length * PATH_MS;
}
