"use client";

import Portrait from "next/image";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { preload } from "react-dom";
import face from "@/app/icon.png";
import { invitation, request } from "@/content/guide";
import { builtPages, type BuiltPage, type Piece } from "@/content/pages";
import { person, projects } from "@/content/site";
import { field, useField } from "@/field/store";
import { Words } from "./Guide";
import { Out } from "./Out";
import { Capsule, SkydiveFlower, SkydivePointer } from "./Skydive";

/**
 * The hero's page. It starts blank, gets sketched, is built from the real pieces of a live product, and goes live.
 * Then it clears, and the next product begins. Typing a company's or an idea's name writes it on a blank page instead.
 *
 * Before the first one, Anudeep asks Skydive to show the work. Its one pointer then does everything: it presses the page,
 * sketches and builds each product, points at the link to the real site, and works the buttons. Its line says that
 * Anudeep built them, so nobody thinks Skydive did.
 */

/** Skydive listens, then takes over with its pointer, then the page runs. */
type Act = "call" | "take" | "run";

const HEARD = request.split(" ");

/** The gap before each word of the request, like someone speaking. */
const PAUSE = HEARD.map((_, i) => (!i ? 1100 : HEARD[i - 1].endsWith(".") ? 520 : HEARD[i - 1].endsWith(",") ? 400 : 205));

type Phase = "blank" | "sketch" | "build" | "live" | "clear";

/** How long each phase takes, in milliseconds. Sketching and building take this long for every piece. */
const PACE: Record<Phase, number> = { blank: 550, sketch: 130, build: 185, live: 7000, clear: 620 };

const STATUS: Record<Phase, string | null> = {
  blank: "A blank page",
  sketch: "Sketching",
  build: "Building",
  live: null,
  clear: null,
};

export function Maker() {
  const word = useField((s) => s.word).trim();
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>("blank");
  const [count, setCount] = useState(0);
  const [running, setRunning] = useState(false);
  const [near, setNear] = useState(false);
  const [chosen, setChosen] = useState<number | null>(null);
  const [act, setAct] = useState<Act>("call");
  const [heard, setHeard] = useState(0);
  /** Where the pointer is while a page is live: first on its link, then on each button, as steps from the one just pressed. */
  const [tour, setTour] = useState(0);
  const [yielded, setYielded] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);

  const page = builtPages[index];
  const total = page.pieces.length;
  preload(picture(builtPages[0]), { as: "image" });

  // Nothing plays while the page is out of sight. For anyone who prefers less motion, the product is simply there.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setAct("run");
      setPhase("live");
      return;
    }
    const watcher = new IntersectionObserver(([entry]) => setRunning(entry.isIntersecting), { threshold: 0.25 });
    watcher.observe(stage.current!);
    return () => watcher.disconnect();
  }, []);

  // Skydive hears the request word by word, then goes and does it.
  useEffect(() => {
    if (!running || act === "run") return;
    const timer = setTimeout(
      () => {
        if (act === "take") setAct("run");
        else if (heard < HEARD.length) setHeard(heard + 1);
        else setAct("take");
      },
      act === "take" ? 950 : (PAUSE[heard] ?? 650),
    );
    return () => clearTimeout(timer);
  }, [running, act, heard]);

  // Typing a name doesn't wait for the opening to finish.
  useEffect(() => {
    if (word) setAct("run");
  }, [word]);

  // One step of the story at a time.
  useEffect(() => {
    if (!running || word || act !== "run") return;
    // A finished page stays while someone is looking into it, or if they picked it themselves.
    if (phase === "live" && (near || chosen === index)) return;
    const timer = setTimeout(() => {
      if (phase === "blank") setPhase("sketch");
      else if (phase === "sketch") {
        if (count < total) setCount(count + 1);
        else {
          setCount(0);
          setPhase("build");
        }
      } else if (phase === "build") {
        if (count < total) {
          setCount(count + 1);
        } else setPhase("live");
      } else if (phase === "live") setPhase("clear");
      else {
        setCount(0);
        setIndex(chosen ?? (index + 1) % builtPages.length);
        setPhase("blank");
      }
    }, phase === "build" && count === total ? 620 : PACE[phase]);
    return () => clearTimeout(timer);
  }, [running, word, act, phase, count, total, near, chosen, index]);

  // The next product's picture arrives while this one is still on show.
  useEffect(() => {
    if (phase !== "live") return;
    new Image().src = picture(builtPages[(index + 1) % builtPages.length]);
  }, [phase, index]);

  // While a page is live, the pointer rests on its link, then visits each button, and ends on the one it will press next.
  useEffect(() => {
    if (phase !== "live") {
      setTour(0);
      return;
    }
    if (!running || tour === builtPages.length + 1) return;
    const timer = setTimeout(() => setTour(tour + 1), tour ? 620 : 3000);
    return () => clearTimeout(timer);
  }, [running, phase, tour]);

  useLean(stage, sheet, running, near && phase === "live" ? 1 : phase === "build" ? 0.85 : 0.2);

  const choose = (i: number) => {
    setChosen(i);
    setAct("run");
    if (word) field.set({ word: "" });
    if (!running) {
      setIndex(i);
      return;
    }
    if (i === index && phase !== "clear") return;
    setPhase("clear");
  };

  const drawn = phase === "sketch" ? count : phase === "blank" ? 0 : total;
  const placed = phase === "build" ? count : phase === "live" ? total : 0;
  const hand = handAt(page, phase, count);
  const selected = phase === "clear" && chosen !== null ? chosen : index;
  const first = person.name.split(" ")[0];
  const pressing = phase === "clear" ? (chosen ?? (index + 1) % builtPages.length) : null;
  const drawing = !word && act === "run" && (phase === "blank" || phase === "sketch" || phase === "build");
  const linking = !word && phase === "live" && (tour === 0 || near);
  const helper = useHelper(stage, act, drawing ? ".hand" : linking ? ".open" : (pressing ?? (index + tour) % builtPages.length), `${phase} ${count}`);

  let line = invitation;
  if (word) line = `A blank page for ${word}.`;
  else if (yielded) line = "Your turn. Pick one.";
  else if (pressing !== null) line = `Next up, ${builtPages[pressing].name}.`;
  else if (phase !== "live") line = `Here’s how ${first} built ${page.name}`;
  else if (linking) line = `${page.name} is live. You can open it here.`;

  return (
    <div className="maker" ref={stage}>
      <div
        ref={sheet}
        className="sheet"
        data-phase={word ? "yours" : phase}
        style={{ "--page": word ? "#ffffff" : page.paper } as CSSProperties}
        onPointerEnter={(event) => event.pointerType === "mouse" && setNear(true)}
        onPointerLeave={() => setNear(false)}
      >
        <span className="address">
          <span className="lamp" />
          <span className="status">{word ? "Your idea" : (STATUS[phase] ?? page.address)}</span>
          <noscript>{page.address}</noscript>
        </span>
        <a className="sheet-link" href={word ? "#contact" : `#${page.id}`} aria-label={word ? `Write to me about ${word}` : `See ${page.name}`} />
        <Out className="open" href={projects.find(({ id }) => id === page.id)?.live?.href} aria-label={`Open ${page.name}, opens in a new tab`} title={`Open ${page.address}`}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d="M8 4H4.5v11.5H16V12M11.5 3.5h5v5M16 4l-7 7" />
          </svg>
          <span>Open</span>
        </Out>
        <span className="paper">
          {word ? (
            <Yours word={word} />
          ) : (
            <>
              <svg key={page.id} className="sketch" viewBox={`0 0 ${page.size.join(" ")}`} aria-hidden="true">
                {page.pieces.map((piece, i) => (
                  <path key={i} d={outline(piece, i)} pathLength={1} data-drawn={i < drawn || undefined} data-covered={i < placed || undefined} />
                ))}
              </svg>
              {page.pieces.map((piece, i) => (
                <span
                  key={`${page.id}-${i}`}
                  className="piece"
                  data-kind={piece.kind}
                  data-placed={i < placed || undefined}
                  style={place(piece, page, i)}
                >
                  <i />
                </span>
              ))}
              <span className="hand" style={{ left: `${hand.x}%`, top: `${hand.y}%` }} />
            </>
          )}
        </span>
      </div>
      {act !== "run" && (
        <div className="call" data-act={act}>
          <SkydiveFlower className={heard > 0 && act === "call" ? "is-hearing" : ""} />
          <div className="call-line">
            <span className="caller" data-speaking={(heard > 0 && heard < HEARD.length) || undefined}>
              <Portrait src={face} alt="Anudeep, speaking" width={52} height={52} priority />
            </span>
            <Capsule listening={act === "call"} stop="Skip to the work" onStop={() => setAct("run")}>
              <span className="sr-only">{request}</span>
              <span aria-hidden="true">
                {HEARD.map((part, i) => (
                  <span key={i} className="heard" data-on={i < heard || undefined}>
                    {part}{" "}
                  </span>
                ))}
              </span>
            </Capsule>
          </div>
        </div>
      )}
      <div
        className="pick"
        data-ready={act === "run" || undefined}
        onPointerEnter={(event) => event.pointerType === "mouse" && setYielded(true)}
        onPointerLeave={() => setYielded(false)}
      >
        <div className="says">
          <button type="button" className="says-flower" aria-label="Ask Skydive" title="Ask Skydive" onClick={() => field.set({ asking: true })}>
            <SkydiveFlower />
          </button>
          <p>
            <span className="sr-only">{invitation}</span>
            <span key={line} aria-hidden="true">
              <Words>{line}</Words>
            </span>
          </p>
        </div>
        <div className="choices" role="group" aria-label="Choose a product to see">
          {builtPages.map(({ id, name }, i) => (
            <button key={id} type="button" className="chip" aria-pressed={!word && i === selected} onClick={() => choose(i)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <span
        className="helper"
        aria-hidden="true"
        data-shown={(act !== "call" && !word && (drawing || !yielded) && !(near && phase === "live")) || undefined}
        data-drawing={(drawing && phase !== "blank") || undefined}
        style={{ transform: `translate(${helper.x}px, ${helper.y}px)` }}
      >
        <span key={act === "take" ? "page" : String(pressing)} data-press={act === "take" || pressing !== null || undefined}>
          <SkydivePointer />
        </span>
      </span>
    </div>
  );
}

/**
 * Where Skydive's pointer goes: out of its flower to the middle of the page, then to a button by its number, or to
 * anything else by its selector. `step` changes whenever the thing it follows has moved.
 */
function useHelper(stage: React.RefObject<HTMLDivElement | null>, act: Act, to: number | string, step: string) {
  const [spot, setSpot] = useState({ x: 0, y: 0 });
  useLayoutEffect(() => {
    const el = stage.current!;
    const measure = () => {
      const base = el.getBoundingClientRect();
      const target = act !== "run" ? el.querySelector(".call .flower") : typeof to === "string" ? el.querySelector(to) : el.querySelectorAll(".maker .chip")[to];
      if (!target) return;
      const box = target.getBoundingClientRect();
      // Low on the link's corner, so its word can still be read.
      const [across, down] = act !== "run" ? [0.5, 0.5] : to === ".open" ? [0.93, 0.82] : [0.72, 0.72];
      setSpot({ x: Math.round(box.left - base.left + box.width * across), y: Math.round(box.top - base.top + box.height * down) });
    };
    // The flower shrinks as its pointer leaves, so its place is only measured before that.
    if (act !== "take") measure();
    const watcher = new ResizeObserver(() => act !== "take" && measure());
    watcher.observe(el);
    return () => watcher.disconnect();
  }, [stage, act, to, step]);
  return spot;
}

function Yours({ word }: { word: string }) {
  const name = useRef<HTMLElement>(null);

  // Wide letters can still run over the edge at the size the count of letters gives them, so measure and shrink.
  useLayoutEffect(() => {
    const el = name.current!;
    el.style.setProperty("--fit", "1");
    el.style.setProperty("--fit", String(Math.min(1, (el.parentElement!.clientWidth * 0.86) / el.offsetWidth)));
  }, [word]);

  return (
    <span className="yours">
      <strong ref={name} style={{ "--letters": Math.max(5, word.length) } as CSSProperties}>
        {[...word].map((letter, i) => (
          <i key={i}>{letter === " " ? "\u00a0" : letter}</i>
        ))}
      </strong>
      <span>could start on a blank page like this one.</span>
      <b>Let’s talk about it</b>
    </span>
  );
}

const picture = ({ id }: BuiltPage) => `/pages/${id}.webp`;

/** Room around a piece for the shadow it was cut out with. */
const EDGE = 7;

/** Puts a piece where it belongs on its page, and shows only its own part of the picture. */
function place({ kind, x, y, w, h, r }: Piece, page: BuiltPage, i: number): CSSProperties {
  const [width, height] = page.size;
  const left = Math.max(0, x - EDGE);
  const top = Math.max(0, y - EDGE);
  const across = Math.min(width, x + w + EDGE) - left;
  const down = Math.min(height, y + h + EDGE) - top;
  const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;
  return {
    left: percent(left, width),
    top: percent(top, height),
    width: percent(across, width),
    height: percent(down, height),
    "--picture": `url(${picture(page)})`,
    "--zoom": `${percent(width, across)} ${percent(height, down)}`,
    "--shift": `${percent(left, width - across)} ${percent(top, height - down)}`,
    "--round": `${(r / width) * 100}em`,
    // Neighbours rise to different heights, so the layers read apart from the side. The top one stays below the address.
    "--rise": !i ? 2 : kind === "text" ? 4 : 7 + ((i * 5) % 9),
    "--turn": `${((i * 47) % 30) - 15}deg`,
    "--i": i,
  } as CSSProperties;
}

/** A pencil outline: strokes that run a little past each corner, the way a quick sketch does. */
function outline({ kind, x, y, w, h }: Piece, i: number): string {
  const over = 9 + ((i * 7) % 8);
  const slip = ((i * 5) % 5) - 2;
  if (kind === "text") {
    const middle = y + h / 2;
    return `M${x} ${middle + slip}q${w / 4} ${-h * 0.35} ${w / 2} 0t${w / 2} 0`;
  }
  if (kind === "list") {
    return [0.15, 0.5, 0.85].map((k) => `M${x} ${y + h * k}h${w * (0.62 + ((i + k * 10) % 3) * 0.12)}`).join("");
  }
  const box = `M${x - over} ${y + slip}H${x + w + over}M${x + w + slip} ${y - over}V${y + h + over}M${x + w + over} ${y + h - slip}H${x - over}M${x - slip} ${y + h + over}V${y - over}`;
  return h > 150 && w > 200 ? `${box}M${x} ${y}L${x + w} ${y + h}M${x + w} ${y}L${x} ${y + h}` : box;
}

/** Where on the page the pointer works: at the piece being drawn or placed. */
function handAt(page: BuiltPage, phase: Phase, count: number) {
  const [width, height] = page.size;
  if (phase === "blank") return { x: 46, y: 52 };
  const { x, y, w, h } = page.pieces[Math.min(count, page.pieces.length - 1)];
  // It draws to the far corner, and carries by the middle.
  const reach = phase === "sketch" ? 0.96 : 0.6;
  return { x: ((x + w * reach) / width) * 100, y: ((y + h * reach) / height) * 100 };
}

/** Tilts the page after the pointer, lets it bob a little, and opens its layers by `open`, from 0 to 1. */
function useLean(
  stage: React.RefObject<HTMLDivElement | null>,
  sheet: React.RefObject<HTMLDivElement | null>,
  running: boolean,
  open: number,
) {
  const target = useRef(open);
  useEffect(() => {
    target.current = open;
  }, [open]);

  useEffect(() => {
    if (!running) return;
    const pointer = { x: 0, y: 0 };
    const now = { x: 0, y: 0, open: 0.2, speed: 0 };
    let raf = 0;
    let last = performance.now();
    let shown = "";
    const move = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const box = stage.current!.getBoundingClientRect();
      pointer.x = Math.max(-1, Math.min(1, (event.clientX - box.left - box.width / 2) / box.width));
      pointer.y = Math.max(-1, Math.min(1, (event.clientY - box.top - box.height / 2) / box.height));
    };
    const frame = (time: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.04, (time - last) / 1000);
      last = time;
      const ease = 1 - Math.exp(-dt * 5);
      now.x += (pointer.x - now.x) * ease;
      now.y += (pointer.y - now.y) * ease;
      // The layers move on a spring, so they snap together with a small bounce.
      now.speed += ((target.current - now.open) * 90 - now.speed * 13) * dt;
      now.open += now.speed * dt;
      const style = sheet.current?.style;
      if (!style) return;
      const bob = time / 1000;
      style.setProperty("--rx", `${(-now.y * 9 + Math.sin(bob * 0.9) * 0.9).toFixed(2)}deg`);
      style.setProperty("--ry", `${(now.x * 13 + Math.sin(bob * 0.6) * 1.2).toFixed(2)}deg`);
      style.setProperty("--bob", `${(Math.sin(bob * 1.1) * 0.7).toFixed(3)}em`);
      // Every piece depends on this one, so it only changes when the layers really move.
      const open = now.open.toFixed(2);
      if (open !== shown) style.setProperty("--open", (shown = open));
    };
    window.addEventListener("pointermove", move, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", move);
    };
  }, [running, stage, sheet]);
}
