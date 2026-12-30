import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  FloatType,
  GLSL3,
  InstancedBufferGeometry,
  Mesh,
  PerspectiveCamera,
  RGFormat,
  RGBAFormat,
  Scene as ThreeScene,
  ShaderMaterial,
  UnsignedByteType,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from "three";
import { dress, moodOf, type Mood } from "./moods";
import { Painter } from "./painter";
import { Plain } from "./plain";
import { endDrag, SCENES, type Context, type Scene, type SceneId } from "./scenes";
import { blockFragment, blockVertex, groundFragment, groundVertex } from "./shaders";
import { field } from "./store";

const FOV = 26;
const TAN = Math.tan((FOV * Math.PI) / 360);
const RAD = Math.PI / 180;

/** Physics, in blocks and seconds. */
// Longer steps than this leave a checkerboard of blocks behind every ripple.
const STEP = 1 / 115;
/** The most time one frame may move the blocks on. Any more, and a slow frame would make the next one slower. */
const LONGEST = 1 / 40;
/** The camera and the order things arrive in keep closer to the clock, so a slow phone still gets there in time. */
const LONGEST_WAIT = 1 / 8;
/** Milliseconds to wait for the shaders, and for a graphics chip that went away to come back. */
const COMPILE_LIMIT = 2500;
const RETURN_LIMIT = 1500;
const SPRING = 92;
const SPRING_DRAG = 10.5;
const WAVE_SPEED = 2300;
const WAVE_PULL = 9;
const WAVE_DRAG = 2.1;
const SETTLE = 1.25;
/** Seconds the camera takes between sections, and for its first flight in. */
const GLIDE = 1.35;
const ENTRANCE = 3;
/** How far a ring travels before it is off every screen. */
const RING_END = 900;
/** How far from text the swell starts to die down, in blocks. Phones have less room, and less power to spare. */
const CALM = 24;
const CALM_SMALL = 13;

type Section = {
  id: SceneId;
  el: HTMLElement;
  stage: HTMLElement | null;
  quiet: HTMLElement[];
  labels: HTMLCollectionOf<Element>;
  scene: Scene;
};
type Pose = { distance: number; yaw: number; pitch: number; x: number; y: number };

export type FieldOptions = {
  reduced: boolean;
  font: string;
  face: CanvasImageSource;
  /** A second canvas, for drawing without WebGL. A canvas can only ever be used one way. */
  spare: HTMLCanvasElement;
};

/**
 * One surface of blocks behind the whole page. Each section names a shape; as it reaches the middle of the screen
 * the blocks rebuild into it, inside the space that section leaves for them, and lie flat under its text.
 */
export class Field {
  /** Null once the surface is drawn without WebGL. */
  private renderer: WebGLRenderer | null;
  private plain: Plain | null = null;
  private losses = 0;
  private proven = false;
  private readonly three = new ThreeScene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 5000);
  private readonly blocks: ShaderMaterial;
  private readonly ground: ShaderMaterial;
  private readonly shared = {
    uPaper: { value: [new Color(), new Color()] },
    uFar: { value: [new Color(), new Color()] },
    uCrest: { value: [new Color(), new Color()] },
    uRingOrigin: { value: new Vector2() },
    uRingRadius: { value: 1e4 },
    uView: { value: 1 },
  };

  private cols = 0;
  private rows = 0;
  private painter!: Painter;
  private heightTexture!: DataTexture;
  private tintTexture!: DataTexture;
  private meshes: Mesh[] = [];

  // One entry per block. The shape and the ripples are separate, so ripples can travel without bending the shape.
  private base!: Float32Array;
  private baseSpeed!: Float32Array;
  private target!: Float32Array;
  private pending!: Float32Array;
  private delay!: Float32Array;
  private wave!: Float32Array;
  private waveSpeed!: Float32Array;
  private drag!: Float32Array;
  private quiet!: Float32Array;
  private calm!: Float32Array;
  private shore!: Float32Array;
  private swellSin!: Float32Array;
  private swellCos!: Float32Array;
  private tint!: Float32Array;
  private tintTarget!: Float32Array;
  private tintPending!: Uint8ClampedArray;
  private fading!: Uint8Array;

  private sections: Section[] = [];
  private active: Section | null = null;
  private watched: unknown;
  private pose: Pose = { distance: 400, yaw: 0, pitch: 60, x: 0, y: 0 };
  private from: Pose | null = null;
  private since = 0;
  private glide = GLIDE;
  private pigments: [Color, Color, Color] = [new Color(), new Color(), new Color()];

  private pointer = { x: 0, y: 0, u: 0, v: 0, lastU: 0, lastV: 0, over: false, presence: 0, moved: 0, leanX: 0, leanY: 0 };
  private dragging = false;
  private dragged = false;
  private mood: Mood;
  /** The ring that carries a new mood across the surface, and how hard it kicks the blocks it passes. */
  private turn = { radius: 1e4, kick: 0 };

  private disposed = false;
  private raf = 0;
  private beat = 0;
  private last = 0;
  private time = 0;
  private phase = 0;
  private awake = 0;
  private transition = 0;
  private waving = true;
  private viewportKey = "";
  private pixelRatio: number;
  /** Recent frame times, and what they averaged before the last drop in resolution. */
  private pace = { frames: -20, total: 0, before: 0, ratio: 0, fixed: false };
  private portrait = false;
  private readonly cleanup: (() => void)[] = [];

  constructor(
    private canvas: HTMLCanvasElement,
    private readonly options: FieldOptions,
  ) {
    // Adding ?draw=plain to the address skips WebGL, to tell whether a phone's trouble comes from its graphics chip.
    const plainly = new URLSearchParams(window.location.search).get("draw") === "plain";
    this.renderer = plainly ? null : createRenderer(canvas);
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.blocks = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: blockVertex,
      fragmentShader: blockFragment,
      uniforms: {
        ...this.shared,
        uHeight: { value: null },
        uTint: { value: null },
        uGrid: { value: [1, 1] },
        uRight: { value: this.pigments[0] },
        uLeft: { value: this.pigments[1] },
        uFront: { value: this.pigments[2] },
        uOwn: { value: 0 },
      },
    });
    this.ground = new ShaderMaterial({
      glslVersion: GLSL3,
      vertexShader: groundVertex,
      fragmentShader: groundFragment,
      uniforms: this.shared,
    });
    this.mood = moodOf("name");
    this.wear(this.mood, null);
    if (!this.renderer) this.drawPlainly();
    this.resize();
    this.listen();
  }

  /** Finds the page's sections. Call again if they change. */
  attach(root: ParentNode) {
    this.sections = [...root.querySelectorAll<HTMLElement>("[data-scene]")].map((el) => {
      const id = el.dataset.scene as SceneId;
      return {
        id,
        el,
        scene: SCENES[id],
        stage: el.querySelector<HTMLElement>("[data-stage]"),
        quiet: [...el.querySelectorAll<HTMLElement>("[data-quiet]")],
        labels: el.getElementsByClassName("at"),
      };
    });
  }

  /** Compiles the shaders without holding up the page, checks that they work here, then begins. */
  async start() {
    if (this.renderer) {
      this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
      this.renderer.compile(this.three, this.camera);
      // Some phones never report that a shader is ready, so this doesn't wait for ever.
      const until = performance.now() + COMPILE_LIMIT;
      const programs = (this.renderer.info.programs ?? []) as unknown as { isReady(): boolean }[];
      while (performance.now() < until && !this.disposed && !programs.every((program) => program.isReady())) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      if (this.disposed) return;
      if (!this.works()) this.drawPlainly();
    }
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Paints everything again, for when something it is drawn from arrives late. */
  refresh() {
    this.repaint(null);
  }

  /**
   * Draws one tall red block and looks for its front. Some phones accept the shaders and then draw nothing, or read
   * every height as zero, which would leave the page's shapes lying flat.
   */
  private works(): boolean {
    const { renderer, cols, rows, camera } = this;
    if (!renderer || renderer.getContext().isContextLost()) return false;
    const size = 16;
    const result = new WebGLRenderTarget(size, size);
    const heights = this.heightTexture.image.data as Float32Array;
    const tint = this.tintTexture.image.data as Uint8Array;
    const before = [heights.slice(), tint.slice()] as const;
    const middle = (rows >> 1) * cols + (cols >> 1);
    const pixel = new Uint8Array(4);
    const own = this.blocks.uniforms.uOwn;
    const ownBefore = own.value;
    let red = false;
    try {
      heights.fill(0);
      for (const i of [middle, middle - 1, middle - cols, middle - cols - 1]) {
        heights[i * 2] = 8;
        tint.set([255, 0, 0, 255], i * 4);
      }
      this.heightTexture.needsUpdate = this.tintTexture.needsUpdate = true;
      own.value = 1;
      camera.position.set(0, 8, 24);
      camera.near = 1;
      camera.far = 100;
      camera.lookAt(0, 5, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      renderer.setRenderTarget(result);
      renderer.render(this.three, camera);
      renderer.readRenderTargetPixels(result, size / 2, size / 2, 1, 1, pixel);
      red = pixel[0] > 90 && pixel[1] < 70 && pixel[2] < 70;
    } catch (error) {
      console.warn("The 3D surface couldn’t be checked.", error);
    }
    renderer.setRenderTarget(null);
    result.dispose();
    own.value = ownBefore;
    heights.set(before[0]);
    tint.set(before[1]);
    this.heightTexture.needsUpdate = this.tintTexture.needsUpdate = true;
    return red;
  }

  /** Whether the portrait really reached the screen: one row of pixels across it can't all be the same colour. */
  private portraitShows(): boolean {
    const gl = this.renderer?.getContext();
    if (!gl || gl.isContextLost()) return true;
    const { width, height } = this.canvas;
    const row = new Uint8Array(width * 4);
    gl.readPixels(0, Math.round(((this.pose.y + 1) / 2) * height), width, 1, gl.RGBA, gl.UNSIGNED_BYTE, row);
    let [low, high] = [255, 0];
    for (let i = 0; i < row.length; i += 4) {
      low = Math.min(low, row[i]);
      high = Math.max(high, row[i]);
    }
    return high - low > 40;
  }

  /** Gives up on WebGL and draws the same blocks on the spare canvas. */
  private drawPlainly() {
    if (this.plain) return;
    const { spare } = this.options;
    this.canvas.hidden = true;
    spare.hidden = false;
    spare.toggleAttribute("data-flat", this.canvas.hasAttribute("data-flat"));
    this.canvas = spare;
    this.plain = new Plain(spare);
    this.renderer?.dispose();
    this.renderer = null;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    this.pace = { frames: -20, total: 0, before: 0, ratio: 0, fixed: false };
    if (this.cols > 0) this.resize();
  }

  private draw() {
    if (this.renderer) {
      this.renderer.render(this.three, this.camera);
      return;
    }
    const { shared } = this;
    this.plain?.render({
      cols: this.cols,
      rows: this.rows,
      heights: this.heightTexture.image.data as Float32Array,
      tint: this.tintTexture.image.data as Uint8Array,
      camera: this.camera,
      paper: shared.uPaper.value,
      far: shared.uFar.value,
      crest: shared.uCrest.value,
      passed: smooth(0, 160, shared.uRingRadius.value),
      pigments: this.pigments,
      own: this.blocks.uniforms.uOwn.value,
    });
  }

  /** Phones take the graphics chip away from a page to save memory. Usually it comes back, but not always. */
  private onLost = () => {
    this.losses++;
    const loss = this.losses;
    window.setTimeout(() => {
      if (this.disposed || !this.renderer || loss !== this.losses) return;
      if (loss > 2 || !this.works()) this.drawPlainly();
      this.wake();
    }, RETURN_LIMIT);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.cleanup.forEach((undo) => undo());
    this.meshes.forEach((mesh) => mesh.geometry.dispose());
    this.heightTexture?.dispose();
    this.tintTexture?.dispose();
    this.blocks.dispose();
    this.ground.dispose();
    this.renderer?.dispose();
  }

  /* Setup ------------------------------------------------------------------------------------------------------- */

  private listen() {
    const on = <K extends keyof WindowEventMap>(
      type: K,
      handler: (event: WindowEventMap[K]) => void,
      options?: AddEventListenerOptions,
    ) => {
      window.addEventListener(type, handler, options);
      this.cleanup.push(() => window.removeEventListener(type, handler, options));
    };
    on("resize", () => this.resize());
    on("pointermove", (event) => this.onMove(event), { passive: true });
    on("pointerdown", (event) => this.onDown(event), { passive: true });
    on("pointerup", () => this.onUp(), { passive: true });
    on("pointercancel", () => this.onUp(), { passive: true });
    on("click", (event) => this.onClick(event));
    const leave = () => (this.pointer.over = false);
    document.documentElement.addEventListener("pointerleave", leave);
    this.cleanup.push(() => document.documentElement.removeEventListener("pointerleave", leave));
    this.cleanup.push(field.subscribe(() => this.onState()));
    const { canvas } = this;
    const back = () => this.wake();
    canvas.addEventListener("webglcontextlost", this.onLost);
    canvas.addEventListener("webglcontextrestored", back);
    this.cleanup.push(() => {
      canvas.removeEventListener("webglcontextlost", this.onLost);
      canvas.removeEventListener("webglcontextrestored", back);
    });
  }

  private resize() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;
    this.renderer?.setPixelRatio(this.pixelRatio);
    this.renderer?.setSize(width, height, false);
    this.plain?.resize(width * this.pixelRatio, height * this.pixelRatio);
    this.shared.uView.value = this.canvas.height;
    this.camera.aspect = width / height;
    const portrait = width < 820 && height > width;
    if (portrait !== this.portrait || this.cols === 0) {
      this.portrait = portrait;
      this.build(portrait ? 124 : 212, portrait ? 168 : 140);
      if (this.active) this.repaint(null);
    }
    this.wake();
  }

  private build(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    const count = cols * rows;
    this.painter = new Painter(cols, rows, this.options.font);
    this.base = new Float32Array(count);
    this.baseSpeed = new Float32Array(count);
    this.target = new Float32Array(count);
    this.pending = new Float32Array(count);
    this.delay = new Float32Array(count);
    this.wave = new Float32Array(count);
    this.waveSpeed = new Float32Array(count);
    this.drag = new Float32Array(count).fill(WAVE_DRAG);
    this.quiet = new Float32Array(count);
    this.calm = new Float32Array(count);
    this.shore = new Float32Array(count);
    this.swellSin = new Float32Array(cols);
    this.swellCos = new Float32Array(cols);
    this.tint = new Float32Array(count * 4);
    this.tintTarget = new Float32Array(count * 4);
    this.tintPending = new Uint8ClampedArray(count * 4);
    this.fading = new Uint8Array(count);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const edge = Math.min(c, r, cols - 1 - c, rows - 1 - r) / 14;
        this.shore[r * cols + c] = edge >= 1 ? 1 : edge * edge * (3 - 2 * edge);
      }
    }

    this.heightTexture?.dispose();
    this.tintTexture?.dispose();
    this.heightTexture = new DataTexture(new Float32Array(count * 2), cols, rows, RGFormat, FloatType);
    this.tintTexture = new DataTexture(new Uint8Array(count * 4), cols, rows, RGBAFormat, UnsignedByteType);
    this.heightTexture.needsUpdate = true;
    this.tintTexture.needsUpdate = true;
    this.blocks.uniforms.uHeight.value = this.heightTexture;
    this.blocks.uniforms.uTint.value = this.tintTexture;
    this.blocks.uniforms.uGrid.value = [cols, rows];

    this.meshes.forEach((mesh) => {
      this.three.remove(mesh);
      mesh.geometry.dispose();
    });
    this.meshes = [new Mesh(blockGeometry(count), this.blocks), new Mesh(groundGeometry(cols, rows), this.ground)];
    this.meshes.forEach((mesh) => {
      mesh.frustumCulled = false;
      this.three.add(mesh);
    });
  }

  /* Input ------------------------------------------------------------------------------------------------------- */

  private onMove(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    if (!this.pointer.over) {
      this.locatePointer();
      this.pointer.lastU = this.pointer.u;
      this.pointer.lastV = this.pointer.v;
    }
    this.pointer.over = true;
    this.pointer.moved = this.time;
    if (this.dragging) {
      this.locatePointer();
      this.active?.scene.drag?.(this.pointer.u, this.pointer.v, this.context(), !this.dragged);
      this.dragged = true;
    }
    this.wake();
  }

  private onDown(event: PointerEvent) {
    if (event.pointerType === "touch" || event.button !== 0 || !this.active?.scene.drag) return;
    if (!(event.target instanceof Element) || !event.target.closest("[data-stage]")) return;
    this.dragging = true;
    this.dragged = false;
  }

  private onUp() {
    this.dragging = false;
  }

  private onClick(event: MouseEvent) {
    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest("a, button, input, label, dialog, [popover]")) return;
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    this.locatePointer();
    const { u, v } = this.pointer;
    // Text lies over the surface, so pressing it is not pressing whatever is underneath.
    if (!this.dragged && !target?.closest("[data-quiet]")) this.active?.scene.press?.(u, v, this.context());
    this.dragged = false;
    endDrag();
    if (!this.options.reduced) this.ring(u, v, 95, 2.6);
    this.wake();
  }

  private onState() {
    const state = field.get();
    const next = this.active?.scene.watch?.(state);
    if (next !== this.watched) {
      this.watched = next;
      const from = this.active?.scene.spread?.(state) ?? { u: this.pointer.u, v: this.pointer.v, speed: 420 };
      this.repaint(from, from.speed);
    }
    this.wake();
  }

  /** Takes on a new mood, spreading from a point. Without one, it changes everywhere at once. */
  private wear(mood: Mood, origin: { u: number; v: number } | null, kick = 0) {
    const { shared, turn } = this;
    const before = this.mood;
    this.mood = mood;
    if (!origin || this.options.reduced) {
      this.colour(0, mood, 1);
      this.colour(1, mood, 1);
      dress(mood);
      return;
    }
    // A ring already on its way changes colour as it goes. Starting another would make the first one jump.
    if (turn.radius < RING_END) {
      dress(mood);
      return;
    }
    this.colour(0, before, 1);
    this.colour(1, mood, 1);
    const limit = Math.max(this.cols, this.rows);
    shared.uRingOrigin.value.set(clamp(origin.u, -limit, limit), clamp(origin.v, -limit, limit));
    turn.radius = shared.uRingRadius.value = 0;
    turn.kick = kick;
    dress(mood);
  }

  /** Moves the mood on one side of the ring towards another. */
  private colour(side: 0 | 1, mood: Mood, amount: number) {
    const { uPaper, uFar, uCrest } = this.shared;
    for (const [uniform, hex] of [[uPaper, mood.paper], [uFar, mood.far], [uCrest, mood.crest]] as const) {
      setDisplay(scratch, hex);
      uniform.value[side].lerp(scratch, amount);
    }
  }

  private ring(u: number, v: number, strength: number, radius: number) {
    if (this.active?.scene.flat) return;
    const reach = Math.ceil(radius * 3);
    const cu = Math.round(u);
    const cv = Math.round(v);
    for (let y = -reach; y <= reach; y++) {
      for (let x = -reach; x <= reach; x++) {
        const i = this.painter.index(cu + x, cv + y);
        if (i === -1) continue;
        const calm = 1 - this.quiet[i] * 0.85;
        this.waveSpeed[i] += strength * calm * this.shore[i] * Math.exp(-(x * x + y * y) / (radius * radius));
      }
    }
    this.waving = true;
  }

  private context(): Context {
    return {
      portrait: this.portrait,
      time: this.time,
      state: field.get(),
      pointer: this.pointer,
      face: this.options.face,
    };
  }

  private wake() {
    this.awake = this.time;
  }

  /* Each frame -------------------------------------------------------------------------------------------------- */

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame);
    const elapsed = (now - this.last) / 1000;
    const dt = Math.min(elapsed, LONGEST);
    const wait = Math.min(elapsed, LONGEST_WAIT);
    this.last = now;
    this.time += wait;

    this.choose();
    if (!this.active) return;
    const moved = this.moveCamera(wait);
    if (this.active.scene.tick?.(this.context())) {
      this.repaint(null);
      this.wake();
    }
    const beat = this.options.reduced ? null : this.active.scene.beat?.(this.context());
    if (beat) this.ring(beat.u, beat.v, 120, 2.6);
    if (moved) this.wake();
    // Left alone, the swell slows to a stop, and then nothing is drawn until something changes.
    const idle = this.time - this.awake;
    const pace = this.options.reduced || !this.swell() ? 0 : 1 - smooth(9, 12, idle);
    this.phase += dt * pace;
    if (this.options.reduced ? idle > 0.1 : idle > SETTLE && pace === 0 && !this.waving) return;

    this.simulate(dt, wait);
    this.label();
    // Behind the opening section the surface has faded out, so drawing it would only use up the battery.
    if (this.active.scene.flat && this.since > 0.8) return;
    this.draw();
    // Checked once, in the same frame it was drawn, because the browser clears the picture after that.
    if (!this.proven && this.active.id === "portrait" && this.since > 2.5 && Math.abs(this.pose.y) < 0.8) {
      this.proven = true;
      if (!this.portraitShows()) {
        this.drawPlainly();
        this.draw();
      }
    }
    this.measure(elapsed);
  };

  /**
   * Lowers the resolution when frames average under about 52 a second, so motion stays smooth on slower machines.
   * If a drop doesn't help, the graphics chip wasn't what was slow, so the resolution goes back up and stays there.
   */
  private measure(elapsed: number) {
    const { pace } = this;
    // The flight in passes close to the blocks, which costs far more than anything after it.
    if (pace.fixed || elapsed > 0.6 || (this.from && this.glide === ENTRANCE)) return;
    pace.frames++;
    if (pace.frames <= 0) return;
    pace.total += elapsed;
    if (pace.frames < 30) return;
    const average = pace.total / pace.frames;
    pace.frames = pace.total = 0;
    if (pace.before > 0 && average > pace.before * 0.92) {
      pace.fixed = true;
      this.sharpen(pace.ratio);
      return;
    }
    pace.before = 0;
    // A sharp screen makes a soft picture obvious, so it stops falling sooner there.
    const lowest = window.devicePixelRatio >= 1.5 ? 1.25 : 0.75;
    if (average < 1 / 52 || this.pixelRatio <= lowest) return;
    pace.before = average;
    pace.ratio = this.pixelRatio;
    pace.frames = -4;
    this.sharpen(Math.max(lowest, this.pixelRatio * 0.8));
  }

  /** Changing the resolution empties the canvas, so it is drawn again before the browser can show it blank. */
  private sharpen(ratio: number) {
    this.pixelRatio = ratio;
    this.resize();
    this.draw();
  }

  private choose() {
    const middle = window.innerHeight / 2;
    let next: Section | null = null;
    for (const section of this.sections) {
      const rect = section.el.getBoundingClientRect();
      if (rect.top <= middle && rect.bottom > middle) next = section;
    }
    if (!next || next === this.active) return;
    const first = this.active === null;
    this.active = next;
    // A level surface has nothing to show, so the page's own background takes its place.
    this.canvas.toggleAttribute("data-flat", Boolean(next.scene.flat));
    this.watched = next.scene.watch?.(field.get());
    // The first time, the camera starts low over the water and flies out to where the whole shape can be seen.
    this.from = first ? { distance: 190, yaw: -44, pitch: 32, x: 0, y: -0.1 } : { ...this.pose };
    this.glide = first ? ENTRANCE : GLIDE;
    this.since = 0;
    document.documentElement.style.cursor = "";
    if (first) {
      next.scene.pigments.forEach((hex, i) => setDisplay(this.pigments[i], hex));
    }
    this.repaint(
      first ? { u: 0, v: 0 } : { u: this.pointer.u * 0.5, v: this.pointer.v * 0.5 },
      first ? 95 : 125,
      next.scene.arrive,
    );
    const mood = moodOf(next.id);
    if (first) this.wear(mood, null);
    else this.wear(mood, { u: this.pointer.u * 0.5, v: this.pointer.v * 0.5 }, 26);
    if (first && !this.options.reduced) this.ring(0, 0, 130, 7);
    this.wake();
  }

  /**
   * Asks the current scene for its shape, and sends the changes out from a point at a speed in blocks a second.
   * A scene that arrives in its own order says how long each block should wait instead.
   */
  private repaint(origin: { u: number; v: number } | null, speed = 0, wait?: (u: number, v: number) => number) {
    if (!this.active) return;
    const { painter, cols, rows, pending, delay, tintPending } = this;
    painter.clear();
    this.active.scene.paint(painter, this.context());
    const cu = (origin?.u ?? 0) + cols / 2;
    const cv = (origin?.v ?? 0) + rows / 2;
    const still = this.options.reduced || !origin || speed === 0;
    for (let r = 0, i = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++, i++) {
        const t = i * 4;
        const same =
          painter.height[i] === pending[i] &&
          painter.tint[t] === tintPending[t] &&
          painter.tint[t + 1] === tintPending[t + 1] &&
          painter.tint[t + 2] === tintPending[t + 2] &&
          painter.tint[t + 3] === tintPending[t + 3];
        if (same) continue;
        pending[i] = painter.height[i];
        tintPending[t] = painter.tint[t];
        tintPending[t + 1] = painter.tint[t + 1];
        tintPending[t + 2] = painter.tint[t + 2];
        tintPending[t + 3] = painter.tint[t + 3];
        const turn = wait ? wait(c - cols / 2, r - rows / 2) : Math.hypot(c - cu, r - cv) / speed;
        delay[i] = still ? 1e-6 : Math.max(0, turn) + Math.random() * 0.09 + 1e-6;
      }
    }
    this.transition = 3.4;
    this.wake();
  }

  private moveCamera(dt: number): boolean {
    const { active, pose, pointer, camera } = this;
    if (!active) return false;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    const rect = (active.stage ?? active.el).getBoundingClientRect();
    const section = active.el.getBoundingClientRect();
    const progress = clamp((height / 2 - section.top) / section.height, 0, 1);

    const ease = 1 - Math.exp(-dt * 4.5);
    const leaning = pointer.over && !this.options.reduced;
    pointer.leanX += ((leaning ? (pointer.x / width) * 2 - 1 : 0) - pointer.leanX) * ease;
    pointer.leanY += ((leaning ? (pointer.y / height) * 2 - 1 : 0) - pointer.leanY) * ease;

    const scene = active.scene;
    const frame = scene.frame(this.context());
    const sweep = this.options.reduced ? 0 : (progress - 0.5) * (scene.sweep ?? 0);
    const yaw = clamp(frame.yaw + sweep + pointer.leanX * (scene.lean ?? 8), -48, 48);
    const pitch = clamp(frame.pitch - pointer.leanY * 3.5, 40, 78);

    const cos = Math.cos(frame.yaw * RAD);
    const sin = Math.abs(Math.sin(frame.yaw * RAD));
    const across = frame.width * cos + frame.depth * sin;
    const down = (frame.depth * cos + frame.width * sin) * Math.sin(frame.pitch * RAD) + 9 * Math.cos(frame.pitch * RAD);
    const scale = Math.min(rect.width / (across * 1.06), rect.height / (down * 1.08));
    const goal: Pose = {
      distance: height / 2 / (Math.max(scale, 0.5) * TAN),
      yaw,
      pitch,
      x: ((rect.left + rect.width / 2) / width) * 2 - 1,
      y: 1 - ((rect.top + rect.height / 2) / height) * 2,
    };

    // Between sections the camera glides from where it was; after that it stays locked to the page.
    this.since += dt;
    const k = this.from && !this.options.reduced ? easeInOut(clamp(this.since / this.glide, 0, 1)) : 1;
    if (this.from && k < 1) {
      pose.distance = Math.exp(mix(Math.log(this.from.distance), Math.log(goal.distance), k));
      pose.yaw = mix(this.from.yaw, goal.yaw, k);
      pose.pitch = mix(this.from.pitch, goal.pitch, k);
      pose.x = mix(this.from.x, goal.x, k);
      pose.y = mix(this.from.y, goal.y, k);
    } else {
      this.from = null;
      Object.assign(pose, goal);
    }

    const tone = this.options.reduced ? 1 : 1 - Math.exp(-dt * 3.4);
    scene.pigments.forEach((hex, i) => {
      setDisplay(scratch, hex);
      this.pigments[i].lerp(scratch, tone);
    });
    const own = this.blocks.uniforms.uOwn;
    own.value += ((scene.own ?? 0) - own.value) * tone;

    const [y, p] = [pose.yaw * RAD, pose.pitch * RAD];
    const lift = 3;
    camera.position.set(
      Math.sin(y) * Math.cos(p) * pose.distance,
      Math.sin(p) * pose.distance + lift,
      Math.cos(y) * Math.cos(p) * pose.distance,
    );
    camera.near = pose.distance * 0.25;
    camera.far = pose.distance * 8;
    camera.lookAt(0, lift, 0);
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -pose.x;
    camera.projectionMatrix.elements[9] = -pose.y;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();

    const key = `${pose.distance.toFixed(1)} ${pose.yaw.toFixed(2)} ${pose.pitch.toFixed(2)} ${pose.x.toFixed(4)} ${pose.y.toFixed(4)}`;
    const changed = key !== this.viewportKey;
    this.viewportKey = key;
    // Text can also change size while the camera is still, so it is checked now and then as a shape settles.
    if (changed || (this.transition > 0 && this.beat++ % 5 === 0)) this.hush();
    if (pointer.over) this.locatePointer();
    return changed;
  }

  /** The point on the surface under a point on the screen, at a given height. */
  private toGround(x: number, y: number, level: number): [number, number] {
    const { camera, canvas } = this;
    const p = camera.projectionMatrix.elements;
    const m = camera.matrixWorld.elements;
    const vx = ((x / canvas.clientWidth) * 2 - 1 + p[8]) / p[0];
    const vy = (1 - (y / canvas.clientHeight) * 2 + p[9]) / p[5];
    const dx = m[0] * vx + m[4] * vy - m[8];
    const dy = m[1] * vx + m[5] * vy - m[9];
    const dz = m[2] * vx + m[6] * vy - m[10];
    const t = (level - camera.position.y) / Math.min(dy, -0.04);
    return [camera.position.x + dx * t, camera.position.z + dz * t];
  }

  private locatePointer() {
    let level = 0;
    for (let i = 0; i < 4; i++) {
      const [u, v] = this.toGround(this.pointer.x, this.pointer.y, level);
      this.pointer.u = u;
      this.pointer.v = v;
      const at = this.painter.index(Math.floor(u), Math.floor(v));
      level = at === -1 ? 0 : this.base[at];
    }
  }

  /** Marks the blocks that sit behind text, so they can lie flat and stay out of its way. */
  private hush() {
    const { cols, rows, quiet, calm, drag, shore } = this;
    const reach = this.portrait ? CALM_SMALL : CALM;
    quiet.fill(0);
    calm.fill(0);
    const height = this.canvas.clientHeight;
    for (const section of this.sections) {
      const bounds = section.el.getBoundingClientRect();
      if (bounds.bottom < 0 || bounds.top > height) continue;
      for (const el of section.quiet) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.bottom < -20 || r.top > height + 20) continue;
        const pad = 10;
        const quad = [
          this.toGround(r.left - pad, r.top - pad, 0),
          this.toGround(r.right + pad, r.top - pad, 0),
          this.toGround(r.right + pad, r.bottom + pad, 0),
          this.toGround(r.left - pad, r.bottom + pad, 0),
        ].map(([u, v]) => [u + cols / 2, v + rows / 2]);
        const us = quad.map((q) => q[0]);
        const vs = quad.map((q) => q[1]);
        const c0 = Math.max(0, Math.floor(Math.min(...us) - reach));
        const c1 = Math.min(cols - 1, Math.ceil(Math.max(...us) + reach));
        const r0 = Math.max(0, Math.floor(Math.min(...vs) - reach));
        const r1 = Math.min(rows - 1, Math.ceil(Math.max(...vs) + reach));
        // Each side of the box is a line, so how far a block is inside it changes by the same amount every column.
        const [a, b, c, d] = quad.map((from, i) => {
          const to = quad[(i + 1) % 4];
          const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
          const dx = (to[0] - from[0]) / length;
          const dy = (to[1] - from[1]) / length;
          return { col: -dy, row: dx, from: dy * (from[0] - 0.5) - dx * (from[1] - 0.5) };
        });
        for (let row = r0; row <= r1; row++) {
          let ka = a.from + a.row * row + a.col * c0;
          let kb = b.from + b.row * row + b.col * c0;
          let kc = c.from + c.row * row + c.col * c0;
          let kd = d.from + d.row * row + d.col * c0;
          for (let i = row * cols + c0, end = row * cols + c1; i <= end; i++) {
            const ab = ka < kb ? ka : kb;
            const cd = kc < kd ? kc : kd;
            const inside = ab < cd ? ab : cd;
            ka += a.col;
            kb += b.col;
            kc += c.col;
            kd += d.col;
            if (inside <= -reach) continue;
            const wide = smooth(-reach, 1, inside);
            if (wide > calm[i]) calm[i] = wide;
            if (inside <= -3) continue;
            const q = smooth(-3, 0.5, inside);
            if (q > quiet[i]) quiet[i] = q;
          }
        }
      }
    }
    // Ripples die out under text and before they reach the edge.
    for (let i = 0; i < quiet.length; i++) drag[i] = WAVE_DRAG + quiet[i] * 16 + (1 - shore[i]) * 14;
  }

  /** How high the water runs. Phones keep it for the sections that are mostly water, and rest during the others. */
  private swell(): number {
    const ambient = this.active?.scene.ambient ?? 0;
    return this.portrait && ambient < 2 ? 0 : ambient;
  }

  private simulate(dt: number, wait: number) {
    const { cols, rows, base, baseSpeed, target, pending, delay, wave, waveSpeed, drag, quiet, calm, shore } = this;
    const { tint, tintTarget, tintPending, fading, pointer } = this;
    const count = cols * rows;
    const still = this.options.reduced;

    // Changes that have been waiting for their turn.
    if (this.transition > 0) {
      this.transition -= wait;
      for (let i = 0; i < count; i++) {
        if (delay[i] <= 0) continue;
        delay[i] -= wait;
        if (delay[i] > 0) continue;
        delay[i] = 0;
        if (!still) waveSpeed[i] += (pending[i] - target[i]) * 0.55 * shore[i] * (1 - quiet[i]);
        target[i] = pending[i];
        fading[i] = 1;
        const t = i * 4;
        if (tintPending[t + 3] === 0) {
          tintTarget[t + 3] = 0;
        } else {
          if (tint[t + 3] < 4) tint.set(tintPending.subarray(t, t + 3), t);
          tintTarget.set(tintPending.subarray(t, t + 4), t);
        }
      }
      this.waving = !still;
      const blend = still ? 1 : 1 - Math.exp(-wait * 9);
      const bytes = this.tintTexture.image.data as Uint8Array;
      for (let i = 0; i < count; i++) {
        if (fading[i] === 0) continue;
        let left = 0;
        for (let t = i * 4; t < i * 4 + 4; t++) {
          const gap = tintTarget[t] - tint[t];
          const value = tint[t] + gap * blend;
          tint[t] = value;
          bytes[t] = value + 0.5;
          left += gap < 0 ? -gap : gap;
        }
        if (left < 0.5) fading[i] = 0;
      }
      this.tintTexture.needsUpdate = true;
    }

    const heights = this.heightTexture.image.data as Float32Array;
    if (!still) {
      this.stir(dt);
      if (this.turn.radius < RING_END) this.sweepRing(dt);
    }

    // Where each block wants to be: the shape, the swell, and a lift under the pointer.
    const swell = this.swell();
    const terrace = this.active?.scene.terrace ?? 0;
    const tu = this.phase * 0.62;
    const tv = this.phase * 0.5;
    pointer.presence += ((pointer.over ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt * 5));
    const pu = pointer.u + cols / 2;
    const pv = pointer.v + rows / 2;
    const lift = still || this.active?.scene.flat ? 0 : pointer.presence * 2.1;
    // The swell needs a sine for every block. Splitting it into a row part and a column part leaves one per row.
    const { swellSin, swellCos } = this;
    for (let c = 0; c < cols && swell !== 0; c++) {
      swellSin[c] = Math.sin(c * 0.082 + tu);
      swellCos[c] = Math.cos(c * 0.082 + tu);
    }

    for (let r = 0, i = 0; r < rows; r++) {
      const sv = swell === 0 ? 0 : Math.sin(r * 0.115 - tv) + 0.5 * Math.sin(r * 0.043 + tu * 0.6);
      const [sinRow, cosRow] = [Math.sin(sv), Math.cos(sv)];
      const dv = (r + 0.5 - pv) * (r + 0.5 - pv);
      const near = lift > 0.01 && dv < 170;
      for (let c = 0; c < cols; c++, i++) {
        let extra = 0;
        if (swell !== 0 && calm[i] < 1) {
          const wave = swellSin[c] * cosRow + swellCos[c] * sinRow;
          extra = swell * shore[i] * (1 + 0.5 * (wave + sv * 0.6)) * (1 - calm[i]);
          // Shapes ride the water without being bent by it.
          if (target[i] > 1) extra *= 0.35;
        }
        if (terrace !== 0) extra = Math.round(extra / terrace) * terrace;
        if (near) {
          const d = dv + (c + 0.5 - pu) * (c + 0.5 - pu);
          if (d < 170) extra += lift * shore[i] * Math.exp(-d / 34);
        }
        const goal = (target[i] + extra) * (1 - quiet[i]);
        if (still) {
          base[i] = goal;
          continue;
        }
        const speed = baseSpeed[i] + ((goal - base[i]) * SPRING - baseSpeed[i] * SPRING_DRAG) * dt;
        baseSpeed[i] = speed;
        base[i] += speed * dt;
      }
    }

    if (this.waving) {
      const steps = Math.max(1, Math.ceil(dt / STEP));
      const h = dt / steps;
      const spread = WAVE_SPEED * h;
      const pull = WAVE_PULL * h;
      let energy = 0;
      for (let s = 0; s < steps; s++) {
        for (let r = 1; r < rows - 1; r++) {
          for (let c = 1, i = r * cols + 1; c < cols - 1; c++, i++) {
            const at = wave[i];
            const bend = wave[i - 1] + wave[i + 1] + wave[i - cols] + wave[i + cols] - 4 * at;
            waveSpeed[i] += spread * bend - pull * at - drag[i] * h * waveSpeed[i];
          }
        }
        energy = 0;
        for (let i = 0; i < count; i++) {
          const at = wave[i] + waveSpeed[i] * h;
          wave[i] = at;
          const size = at < 0 ? -at : at;
          if (size > energy) energy = size;
        }
      }
      if (energy < 0.004) {
        this.waving = false;
        wave.fill(0);
        waveSpeed.fill(0);
      }
    }

    for (let i = 0; i < count; i++) {
      // Text presses the surface flat at once, however tall the blocks under it were.
      heights[i * 2] = (base[i] + wave[i]) * (1 - quiet[i]);
      heights[i * 2 + 1] = quiet[i];
    }
    this.heightTexture.needsUpdate = true;
  }

  /** Keeps each label on the block it names, turned to run along the surface. */
  private label() {
    const { active, camera, painter, base, canvas } = this;
    if (!active?.stage || active.labels.length === 0) return;
    const stage = active.stage.getBoundingClientRect();
    const [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const heights = this.heightTexture.image.data as Float32Array;
    for (const el of active.labels as HTMLCollectionOf<HTMLElement>) {
      const [u, v, lift] = (el.dataset.at ?? "0 0 0").split(" ").map(Number);
      const i = painter.index(Math.floor(u), Math.floor(v));
      const y = lift + (i === -1 ? 0 : heights[i * 2]);
      from.set(u - 2, y, v).project(camera);
      to.set(u + 2, y, v).project(camera);
      const turn = Math.atan2((from.y - to.y) * height, (to.x - from.x) * width);
      const x = ((from.x + to.x) / 4 + 0.5) * width - stage.left;
      const down = (0.5 - (from.y + to.y) / 4) * height - stage.top;
      el.style.transform = `translate(${x.toFixed(1)}px, ${down.toFixed(1)}px) translate(-50%, -50%) rotate(${turn.toFixed(4)}rad)`;
    }
  }

  /** The wake a moving pointer leaves behind it. */
  private stir(dt: number) {
    const { pointer } = this;
    if (!pointer.over) return;
    const du = pointer.u - pointer.lastU;
    const dv = pointer.v - pointer.lastV;
    const length = Math.hypot(du, dv);
    if (length > 0.05 && length < 60) {
      const speed = Math.min(length / Math.max(dt, 1 / 240), 160);
      const steps = Math.max(1, Math.ceil(length / 3));
      for (let s = 1; s <= steps; s++) {
        this.ring(pointer.lastU + (du * s) / steps, pointer.lastV + (dv * s) / steps, (speed * 0.085) / Math.sqrt(steps), 2.2);
      }
    }
    pointer.lastU = pointer.u;
    pointer.lastV = pointer.v;
  }

  /** Moves the edge of the new mood outward, kicking up the blocks it passes. */
  private sweepRing(dt: number) {
    const { turn, shared, cols, rows, waveSpeed, shore, quiet } = this;
    const before = turn.radius;
    turn.radius += dt * (150 + before * 1.5);
    shared.uRingRadius.value = turn.radius;
    this.colour(1, this.mood, 1 - Math.exp(-dt * 7));
    const { x, y } = shared.uRingOrigin.value;
    // Up as the edge arrives and down again just behind it, so the ring passes and the surface doesn't lift.
    const square = (n: number) => (n > 0 ? n * n : 0);
    const [in0, in1, out0, out1] = [before - 16, turn.radius - 16, before, turn.radius].map(square);
    const past = before - 16 > cols + rows;
    for (let r = 0, i = 0; r < rows && !past; r++) {
      const dv = square(Math.abs(r - rows / 2 - y));
      for (let c = 0; c < cols; c++, i++) {
        const du = c - cols / 2 - x;
        const d = du * du + dv;
        if (d <= in0 || d > out1) continue;
        if (d > out0) waveSpeed[i] += turn.kick * shore[i] * (1 - quiet[i]);
        else if (d <= in1) waveSpeed[i] -= turn.kick * shore[i] * (1 - quiet[i]);
      }
    }
    if (turn.radius >= RING_END) this.colour(1, this.mood, 1);
    this.waving = true;
    this.wake();
  }
}

/* Helpers ------------------------------------------------------------------------------------------------------- */

const scratch = new Color();
const from = new Vector3();
const to = new Vector3();

/** Sets a colour as written, without converting it to linear light. */
function setDisplay(color: Color, hex: string) {
  const n = parseInt(hex.slice(1), 16);
  color.setRGB(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255, "srgb-linear");
}

/** Asks for WebGL twice: some phones refuse the smoother version but allow the basic one. Null if both fail. */
function createRenderer(canvas: HTMLCanvasElement): WebGLRenderer | null {
  const basic: WebGLContextAttributes = { alpha: false, depth: true, stencil: false };
  for (const extra of [{ antialias: true, powerPreference: "high-performance" as const }, { antialias: false }]) {
    try {
      const context = canvas.getContext("webgl2", { ...basic, ...extra });
      if (context) return new WebGLRenderer({ canvas, context });
    } catch (error) {
      console.warn("WebGL couldn’t start.", error);
    }
  }
  return null;
}

/** A block's top and the three sides the camera can ever see. */
function blockGeometry(count: number) {
  const geometry = new InstancedBufferGeometry();
  const h = 0.5;
  const faces = [
    [-h, 1, h, h, 1, h, h, 1, -h, -h, 1, -h],
    [h, 0, h, h, 0, -h, h, 1, -h, h, 1, h],
    [-h, 0, -h, -h, 0, h, -h, 1, h, -h, 1, -h],
    [-h, 0, h, h, 0, h, h, 1, h, -h, 1, h],
  ];
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(faces.flat()), 3));
  geometry.setAttribute("aFace", new BufferAttribute(new Float32Array([0, 1, 2, 3].flatMap((f) => [f, f, f, f])), 1));
  geometry.setIndex([0, 1, 2, 3].flatMap((f) => [0, 1, 2, 0, 2, 3].map((i) => f * 4 + i)));
  geometry.instanceCount = count;
  return geometry;
}

/** Plain ground from the edge of the blocks out past the edge of the screen. */
function groundGeometry(cols: number, rows: number) {
  const [x, z, far] = [cols / 2, rows / 2, 4000];
  const quad = (x0: number, z0: number, x1: number, z1: number) => [
    x0, 0, z1, x1, 0, z1, x1, 0, z0,
    x0, 0, z1, x1, 0, z0, x0, 0, z0,
  ];
  const geometry = new BufferGeometry();
  const points = [
    ...quad(-far, -far, far, -z),
    ...quad(-far, z, far, far),
    ...quad(-far, -z, -x, z),
    ...quad(x, -z, far, z),
  ];
  geometry.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  return geometry;
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
function smooth(from: number, to: number, value: number) {
  const k = clamp((value - from) / (to - from), 0, 1);
  return k * k * (3 - 2 * k);
}
