/**
 * Draws a shape as two arrays, one height and one tint per block. Positions are in blocks from the middle of the
 * surface: u runs right, v runs towards the viewer.
 */

export type Rgb = [number, number, number];

const parsed = new Map<string, Rgb>();
export function rgb(hex: string): Rgb {
  let value = parsed.get(hex);
  if (!value) {
    const n = parseInt(hex.slice(1), 16);
    value = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    parsed.set(hex, value);
  }
  return value;
}

export type TextOptions = {
  width: number;
  depth: number;
  height: number;
  v?: number;
  color?: string;
  /** Sizes every line to the full width, like a poster, instead of giving them all one size. */
  justify?: boolean;
  /** Draws letters taller, to make up for the camera looking down at an angle. */
  stretch?: number;
  gap?: number;
};

export type Layer = { path: Path2D; stroke?: number; height: number; color: string };

const SAMPLES = 4;

export class Painter {
  readonly height: Float32Array;
  readonly tint: Uint8ClampedArray;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(
    readonly cols: number,
    readonly rows: number,
    private readonly font: string,
  ) {
    this.height = new Float32Array(cols * rows);
    this.tint = new Uint8ClampedArray(cols * rows * 4);
    const canvas = document.createElement("canvas");
    this.ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  }

  clear() {
    this.height.fill(0);
    this.tint.fill(0);
  }

  /** The array index of a block, or -1 when it falls off the surface. */
  index(u: number, v: number): number {
    const col = u + (this.cols >> 1);
    const row = v + (this.rows >> 1);
    if (col < 0 || row < 0 || col >= this.cols || row >= this.rows) return -1;
    return row * this.cols + col;
  }

  set(u: number, v: number, height: number, color?: string, alpha = 1) {
    const i = this.index(u, v);
    if (i === -1) return;
    this.height[i] = height;
    this.paintTint(i, color, alpha);
  }

  rect(u: number, v: number, width: number, depth: number, height: number, color?: string, alpha = 1) {
    for (let y = v; y < v + depth; y++) for (let x = u; x < u + width; x++) this.set(x, y, height, color, alpha);
  }

  /** A round column. A dome above 0 rounds its top. */
  disc(u: number, v: number, radius: number, height: number, color?: string, dome = 0) {
    const reach = Math.ceil(radius);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const d = Math.hypot(x, y) / radius;
        if (d <= 1) this.set(Math.round(u + x), Math.round(v + y), height + dome * Math.sqrt(1 - d * d), color);
      }
    }
  }

  /** A ridge between two points. Leaves anything already taller alone. */
  line(u1: number, v1: number, u2: number, v2: number, width: number, height: number, color?: string, alpha = 1) {
    const steps = Math.ceil(Math.hypot(u2 - u1, v2 - v1) * 1.5);
    for (let s = 0; s <= steps; s++) {
      const u = u1 + ((u2 - u1) * s) / steps;
      const v = v1 + ((v2 - v1) * s) / steps;
      for (let y = 0; y < width; y++) {
        for (let x = 0; x < width; x++) {
          const i = this.index(Math.round(u + x - width / 2), Math.round(v + y - width / 2));
          if (i === -1 || this.height[i] >= height) continue;
          this.height[i] = height;
          this.paintTint(i, color, alpha);
        }
      }
    }
  }

  text(lines: string[], options: TextOptions) {
    const { width, depth, height, v = 0, color, justify = false, stretch = 1.15, gap = 5 } = options;
    const ctx = this.begin(width, depth);
    const words = lines.map((line) => line.toUpperCase());
    const longest = Math.max(...words.map((word) => word.length));
    const face = longest <= 9 ? "expanded" : longest <= 12 ? "normal" : "condensed";
    const style = (size: number) => `900 ${face} ${size}px ${this.font}`;

    ctx.font = style(100);
    const cap = ctx.measureText("H").actualBoundingBoxAscent / 100;
    const extents = words.map((word) => {
      const m = ctx.measureText(word);
      return { left: m.actualBoundingBoxLeft / 100, width: (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) / 100 };
    });
    let sizes = extents.map((e) => (width - 2) / e.width);
    if (!justify) sizes = sizes.map(() => Math.min(...sizes));
    const room = depth - gap * (words.length - 1);
    const needed = sizes.reduce((sum, size) => sum + size * cap * stretch, 0);
    const fit = Math.min(1, room / needed);
    sizes = sizes.map((size) => size * fit);

    const total = sizes.reduce((sum, size) => sum + size * cap * stretch, 0) + gap * (words.length - 1);
    let baseline = (depth - total) / 2;
    ctx.fillStyle = "#000";
    words.forEach((word, i) => {
      const size = sizes[i];
      baseline += size * cap * stretch;
      ctx.save();
      ctx.translate((width - extents[i].width * size) / 2 + extents[i].left * size, baseline);
      ctx.scale(1, stretch);
      ctx.font = style(size);
      ctx.fillText(word, 0, 0);
      ctx.restore();
      baseline += gap;
    });
    this.stamp(width, depth, v, height, color);
  }

  /** Vector layers, drawn back to front. The transform maps the artwork's own units to blocks. */
  layers(
    width: number,
    depth: number,
    layers: Layer[],
    place: (ctx: CanvasRenderingContext2D) => void,
    middle = { u: 0, v: 0 },
  ) {
    for (const layer of layers) {
      const ctx = this.begin(width, depth);
      place(ctx);
      if (layer.stroke) {
        ctx.lineWidth = layer.stroke;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke(layer.path);
      } else {
        ctx.fill(layer.path);
      }
      this.stamp(width, depth, middle.v, layer.height, layer.color, middle.u);
    }
  }

  /** One block per pixel. `look` turns each pixel into a height and a colour, or leaves it out. */
  image(
    source: CanvasImageSource,
    width: number,
    depth: number,
    look: (x: number, y: number, pixel: Rgb) => { height: number; color: string } | null,
  ) {
    const ctx = this.ctx;
    ctx.canvas.width = width;
    ctx.canvas.height = depth;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(source, 0, 0, width, depth);
    const { data } = ctx.getImageData(0, 0, width, depth);
    for (let y = 0; y < depth; y++) {
      for (let x = 0; x < width; x++) {
        const p = (y * width + x) * 4;
        if (data[p + 3] < 128) continue;
        const block = look(x / width - 0.5, y / depth - 0.5, [data[p], data[p + 1], data[p + 2]]);
        if (block) this.set(x - (width >> 1), y - (depth >> 1), block.height, block.color);
      }
    }
  }

  private begin(width: number, depth: number) {
    const ctx = this.ctx;
    ctx.canvas.width = width * SAMPLES;
    ctx.canvas.height = depth * SAMPLES;
    ctx.scale(SAMPLES, SAMPLES);
    return ctx;
  }

  /** Copies what was drawn: a block stands up when more than half of it is covered. */
  private stamp(width: number, depth: number, v: number, height: number, color?: string, u = 0) {
    const { data } = this.ctx.getImageData(0, 0, width * SAMPLES, depth * SAMPLES);
    const stride = width * SAMPLES * 4;
    for (let y = 0; y < depth; y++) {
      for (let x = 0; x < width; x++) {
        let sum = 0;
        for (let sy = 0; sy < SAMPLES; sy++) {
          const row = (y * SAMPLES + sy) * stride + x * SAMPLES * 4 + 3;
          for (let sx = 0; sx < SAMPLES; sx++) sum += data[row + sx * 4];
        }
        if (sum / (SAMPLES * SAMPLES) > 127) this.set(x - (width >> 1) + u, y - (depth >> 1) + v, height, color);
      }
    }
  }

  private paintTint(i: number, color: string | undefined, alpha: number) {
    if (!color) {
      this.tint[i * 4 + 3] = 0;
      return;
    }
    const [r, g, b] = rgb(color);
    this.tint[i * 4] = r;
    this.tint[i * 4 + 1] = g;
    this.tint[i * 4 + 2] = b;
    this.tint[i * 4 + 3] = alpha * 255;
  }
}
