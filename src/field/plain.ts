import type { Color, PerspectiveCamera } from "three";

/** Everything needed to draw the surface once. Colours come in pairs: the mood being left and the mood arriving. */
export type View = {
  cols: number;
  rows: number;
  /** Two numbers per block: its height, and how far it is hushed because there is text in front of it. */
  heights: Float32Array;
  /** Four bytes per block: a colour, and how strongly it applies. */
  tint: Uint8Array;
  camera: PerspectiveCamera;
  paper: Color[];
  far: Color[];
  crest: Color[];
  /** How far the arriving mood has taken over. */
  passed: number;
  /** The colours of walls that face right, left and front. */
  pigments: Color[];
  own: number;
};

type Rgb = [number, number, number];

/**
 * Draws the surface without the graphics chip, for browsers where WebGL is missing, broken or switched off.
 * It follows shaders.ts, minus the finest shading: blocks go down back to front, and level ones are left out.
 * It writes the pixels itself, because thousands of tiny canvas shapes take a phone several times as long.
 */
export class Plain {
  private readonly ctx: CanvasRenderingContext2D;
  private image!: ImageData;
  /** The same pixels as the image, one whole number each. */
  private pixels!: Uint32Array;
  private width = 0;
  private height = 0;
  /** The corners of the shape being filled: x and y, four times. */
  private readonly quad = new Float64Array(8);
  private matrix: number[] = [];

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(width: number, height: number) {
    this.width = this.canvas.width = Math.max(1, Math.round(width));
    this.height = this.canvas.height = Math.max(1, Math.round(height));
    this.image = this.ctx.createImageData(this.width, this.height);
    this.pixels = new Uint32Array(this.image.data.buffer);
  }

  render(view: View) {
    const { width: W, height: H, pixels, quad } = this;
    const { cols, rows, heights, tint, camera, own, passed } = view;
    const paper = blend(view.paper, passed);
    const far = blend(view.far, passed);
    const crest = blend(view.crest, passed);
    const [right, left, front] = view.pigments.map((c): Rgb => [c.r * 255, c.g * 255, c.b * 255]);

    for (let y = 0; y < H; y++) {
      const away = smooth(0.38, 0.94, 1 - y / H);
      const colour = pack(mix(paper[0], far[0], away), mix(paper[1], far[1], away), mix(paper[2], far[2], away));
      pixels.fill(colour, y * W, y * W + W);
    }

    this.matrix = camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse).elements;
    const fromRight = camera.position.x >= 0;
    const side = fromRight ? 1 : -1;
    const sidePigment = fromRight ? right : left;
    const base: Rgb = [0, 0, 0];
    // Blocks overlap by a third of a pixel, so nothing shows between two that differ by a hair.
    this.corner(0, 0, 0, 0);
    this.corner(1, 1, 0, 0);
    const pad = Math.min(0.25, 0.35 / Math.max(1, Math.hypot(quad[2] - quad[0], quad[3] - quad[1])));
    const heightAt = (c: number, r: number) =>
      c < 0 || r < 0 || c >= cols || r >= rows ? 0 : heights[(r * cols + c) * 2];

    for (let r = 0; r < rows; r++) {
      for (let n = 0; n < cols; n++) {
        const c = fromRight ? n : cols - 1 - n;
        const i = r * cols + c;
        const y = heights[i * 2];
        const alpha = (tint[i * 4 + 3] / 255) * (1 - heights[i * 2 + 1]);

        // Light comes from the back left, so that is where shadows are looked for.
        let shade = 0;
        for (let s = 1.2; s < 10; s += 1.8) {
          const over = heightAt(Math.floor(c + 0.5 - 0.72 * s), Math.floor(r + 0.5 - 0.69 * s)) - y - s * 1.05;
          if (over > 0) shade = Math.max(shade, Math.min(1, over / (0.35 + s * 0.22)));
        }
        const onRight = rise(heightAt(c + 1, r) - y);
        const onLeft = rise(heightAt(c - 1, r) - y);
        const behind = rise(heightAt(c, r - 1) - y);
        const seen = onRight + onLeft + behind;
        if (y < 0.12 && alpha < 0.02 && shade < 0.04 && seen < 0.04) continue;

        const x0 = c - cols / 2;
        const x1 = x0 + 1;
        const z0 = r - rows / 2;
        const z1 = z0 + 1;
        this.corner(0, x0, y, z1);
        if (quad[1] < -60 || quad[1] > H + 60 || quad[0] < -60 || quad[0] > W + 60) continue;

        const away = smooth(0.38, 0.94, 1 - quad[1] / H);
        const high = smooth(0.2, 7.5, y) * 0.9;
        for (let k = 0; k < 3; k++) {
          base[k] = mix(mix(mix(paper[k], far[k], away), crest[k], high), tint[i * 4 + k], alpha);
        }

        const near = heightAt(c + side, r);
        if (y - near > 0.04) {
          const x = fromRight ? x1 : x0;
          this.corner(0, x, near, z0);
          this.corner(1, x, near, z1);
          this.corner(2, x, y, z1);
          this.corner(3, x, y, z0);
          this.fill(wall(base, sidePigment, y - near, own * alpha, 0.8));
        }
        const ahead = heightAt(c, r + 1);
        if (y - ahead > 0.04) {
          this.corner(0, x0, ahead, z1);
          this.corner(1, x1, ahead, z1);
          this.corner(2, x1, y, z1);
          this.corner(3, x0, y, z1);
          this.fill(wall(base, front, y - ahead, own * alpha, 0.66));
        }

        // The top picks up colour from the walls beside it.
        const amount = Math.min(1, seen) * 0.72;
        const share = seen > 0 ? 0.9 / 255 / seen : 0;
        const top = (k: number, dark: number) => {
          const hue = (left[k] * onRight + right[k] * onLeft + front[k] * behind) * share + 0.22;
          return base[k] * mix(1, dark, shade) * mix(1, hue, amount);
        };
        this.corner(0, x0 - pad, y, z1 + pad);
        this.corner(1, x1 + pad, y, z1 + pad);
        this.corner(2, x1 + pad, y, z0 - pad);
        this.corner(3, x0 - pad, y, z0 - pad);
        this.fill(pack(top(0, 0.66), top(1, 0.69), top(2, 0.8)));
      }
    }
    this.ctx.putImageData(this.image, 0, 0);
  }

  /** Works out where a point on the surface lands on the canvas. */
  private corner(n: number, x: number, y: number, z: number) {
    const m = this.matrix;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    this.quad[n * 2] = ((m[0] * x + m[4] * y + m[8] * z + m[12]) / w / 2 + 0.5) * this.width;
    this.quad[n * 2 + 1] = (0.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w / 2) * this.height;
  }

  /** Fills the shape one row of pixels at a time. A pixel is filled when its middle is inside. */
  private fill(colour: number) {
    const { quad, pixels, width, height } = this;
    const low = Math.min(quad[1], quad[3], quad[5], quad[7]);
    const high = Math.max(quad[1], quad[3], quad[5], quad[7]);
    const last = Math.min(height, Math.ceil(high - 0.5));
    for (let y = Math.max(0, Math.ceil(low - 0.5)); y < last; y++) {
      const middle = y + 0.5;
      let from = Infinity;
      let to = -Infinity;
      for (let a = 0; a < 8; a += 2) {
        const b = (a + 2) & 7;
        const ya = quad[a + 1];
        const yb = quad[b + 1];
        if (ya <= middle === yb <= middle) continue;
        const x = quad[a] + ((middle - ya) / (yb - ya)) * (quad[b] - quad[a]);
        if (x < from) from = x;
        if (x > to) to = x;
      }
      const end = y * width + Math.min(width, Math.ceil(to - 0.5));
      for (let p = y * width + Math.max(0, Math.ceil(from - 0.5)); p < end; p++) pixels[p] = colour;
    }
  }
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const rise = (n: number) => (n <= 0 ? 0 : (n / (n + 1.55)) * 0.8);
const smooth = (from: number, to: number, x: number) => {
  const k = Math.max(0, Math.min(1, (x - from) / (to - from)));
  return k * k * (3 - 2 * k);
};
const byte = (n: number) => (n < 0 ? 0 : n > 255 ? 255 : n + 0.5) & 255;
/** Red is the lowest byte in memory on every phone and computer that runs a browser. */
const pack = (r: number, g: number, b: number) => ((255 << 24) | (byte(b) << 16) | (byte(g) << 8) | byte(r)) >>> 0;

/** A wall's colour. A tiny step blends into its own top, so it never shows as a stray line. */
function wall(base: Rgb, pigment: Rgb, drop: number, own: number, dim: number): number {
  const solid = smooth(0.02, 0.9, drop);
  const deep = mix(0.86, 1.02, Math.min(1, drop / 4));
  const of = (k: number) => mix(base[k], mix(pigment[k], base[k] * dim, own) * deep, solid);
  return pack(of(0), of(1), of(2));
}

function blend([a, b]: Color[], k: number): Rgb {
  return [mix(a.r, b.r, k) * 255, mix(a.g, b.g, k) * 255, mix(a.b, b.b, k) * 255];
}
