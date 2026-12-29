"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { answer, suggestions, tips } from "@/content/guide";
import { field, useField } from "@/field/store";
import { Capsule, SkydiveFlower, SkydivePointer } from "./Skydive";

/**
 * Skydive, once you scroll past the opening. In each section it says one line and circles the thing to try.
 * Pressing its flower opens a box to ask it something, and it takes you there.
 */

type Said = { line: string; target?: string; key: number };

/** How long a line stays, and how long someone has to be in a section before the first word, in milliseconds. */
const STAY = 7000;
const DWELL = 500;

/** On screen, and clear of Skydive itself: it sits along the top, or along the bottom of a narrow screen. */
const seen = (el: Element | null): el is HTMLElement => {
  if (!el) return false;
  const { top, bottom, height } = el.getBoundingClientRect();
  return height > 0 && top > 70 && bottom < window.innerHeight - (window.innerWidth <= 960 ? 84 : 8);
};

export function Guide() {
  const asking = useField((s) => s.asking);
  const [section, setSection] = useState("top");
  const [said, setSaid] = useState<Said | null>(null);
  const [quiet, setQuiet] = useState(false);
  const [question, setQuestion] = useState("");
  /** The section it has already spoken in, until they leave it, and the one an answer is on its way to. */
  const told = useRef<string | null>(null);
  const goal = useRef<string | null>(null);
  const flower = useRef<HTMLButtonElement>(null);
  const box = useRef<HTMLInputElement>(null);
  const key = useRef(0);

  const say = useCallback((line: string, target?: string) => setSaid({ line, target, key: ++key.current }), []);

  useEffect(() => {
    const watcher = new IntersectionObserver(
      (entries) => entries.forEach((entry) => entry.isIntersecting && setSection(entry.target.id)),
      { rootMargin: "-50% 0px -50% 0px" },
    );
    document.querySelectorAll("[data-scene]").forEach((el) => watcher.observe(el));
    return () => watcher.disconnect();
  }, []);

  // Its line for each section, every time someone arrives there. An answer that is taking them somewhere goes first.
  useEffect(() => {
    if (goal.current) {
      if (section === goal.current) {
        goal.current = null;
        told.current = section;
      }
      return;
    }
    if (asking || told.current === section) return;
    told.current = null;
    setSaid(null);
    const tip = tips[section];
    if (!tip || quiet) return;
    const timer = setTimeout(() => {
      told.current = section;
      say(tip.line, tip.target);
    }, DWELL);
    return () => clearTimeout(timer);
  }, [section, quiet, asking, say]);

  // A line goes once what it points at has been on screen for a while, or as soon as someone does what it says.
  useEffect(() => {
    if (!said) return;
    const clear = () => setSaid((now) => (now?.key === said.key ? null : now));
    let age = 0;
    let shown = 0;
    const timer = setInterval(() => {
      age += 250;
      if (!said.target || seen(document.querySelector(said.target))) shown += 250;
      if (shown >= STAY || age >= STAY * 2) clear();
    }, 250);
    const pressed = (event: Event) => {
      const target = said.target && document.querySelector(said.target);
      if (target && event.target instanceof Node && target.contains(event.target)) clear();
    };
    document.addEventListener("click", pressed);
    return () => {
      clearInterval(timer);
      document.removeEventListener("click", pressed);
    };
  }, [said]);

  useEffect(() => {
    if (!asking) return;
    // On a phone this would bring up the keyboard over the suggestions.
    if (window.matchMedia("(pointer: fine)").matches) box.current?.focus({ preventScroll: true });
    const key = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      field.set({ asking: false });
      flower.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [asking]);

  const ask = (words: string) => {
    if (!words.trim()) return;
    const { line, section: to, target, skill } = answer(words);
    if (skill) field.set({ skill });
    if (to) {
      const place = to === "work" ? "hostelrr" : to;
      told.current = place;
      if (place !== section) {
        goal.current = place;
        // If they stop the page on the way, the sections go back to speaking for themselves.
        setTimeout(() => (goal.current = null), 4000);
      }
      // A real link, so the page's own scrolling takes it there.
      const link = document.createElement("a");
      link.href = `#${to}`;
      document.body.append(link);
      link.click();
      link.remove();
      field.set({ asking: false });
    }
    setQuestion("");
    say(line, target);
  };

  const state = asking ? "open" : said ? "tip" : "rest";
  return (
    <>
      <aside className="guide" data-state={state} data-section={section} data-away={(section === "top" && state === "rest") || undefined} aria-label="Skydive, a guide to this page">
        <button
          ref={flower}
          type="button"
          className="guide-flower"
          aria-label={asking ? "Close Skydive" : "Ask Skydive"}
          aria-expanded={asking}
          onClick={() => {
            setSaid(null);
            field.set({ asking: !asking });
          }}
        >
          <SkydiveFlower />
        </button>
        <div role="status" className="guide-line">
          {said && !asking && (
            <Capsule
              key={said.key}
              listening={false}
              stop="Close this message"
              onStop={() => setSaid(null)}
            >
              <Words>{said.line}</Words>
            </Capsule>
          )}
        </div>
        {asking && (
          <form
            className="guide-ask"
            onSubmit={(event) => {
              event.preventDefault();
              ask(question);
            }}
          >
            {said && <p role="status">{said.line}</p>}
            <div className="guide-field">
              <input
                ref={box}
                type="text"
                aria-label="Ask about Anudeep"
                placeholder="Ask about Anudeep"
                maxLength={120}
                autoComplete="off"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
              />
              <button type="submit" className="capsule-stop" aria-label="Ask">
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M10 16V4M4.5 9.5 10 4l5.5 5.5" />
                </svg>
              </button>
            </div>
            <div className="guide-ideas">
              {suggestions.map((idea) => (
                <button key={idea} type="button" onClick={() => ask(idea)}>
                  {idea}
                </button>
              ))}
            </div>
            <div className="guide-foot">
              <small>Not the real Skydive.</small>
              <button type="button" aria-pressed={quiet} onClick={() => setQuiet(!quiet)}>
                {quiet ? "Turn messages on" : "Turn messages off"}
              </button>
            </div>
          </form>
        )}
      </aside>
      {said?.target && !asking && <Pointing key={said.key} target={said.target} from={flower} />}
    </>
  );
}

/** Words that arrive one after another, the way a live reply does. */
export function Words({ children }: { children: string }) {
  return children.split(" ").map((word, i) => (
    <span key={i} className="word" style={{ animationDelay: `${i * 55}ms` }}>
      {word}{" "}
    </span>
  ));
}

/** Its pointer flies from the flower to the target, and draws a loop round it. Both stay with the target as the page scrolls. */
function Pointing({ target, from }: { target: string; from: React.RefObject<HTMLButtonElement | null> }) {
  const pointer = useRef<HTMLDivElement>(null);
  const loop = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = from.current!.getBoundingClientRect();
    const at = { x: start.left + start.width / 2, y: start.top + start.height / 2 };
    let raf = 0;
    let last = performance.now();
    let size = "";
    let arrived = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const el = document.querySelector(target);
      const hand = pointer.current;
      const svg = loop.current;
      if (!el || !hand || !svg) return;
      const box = el.getBoundingClientRect();
      const visible = seen(el);
      hand.toggleAttribute("data-shown", visible);
      svg.toggleAttribute("data-shown", visible && arrived);
      if (!visible) return;
      const goal = { x: Math.min(box.right - Math.min(18, box.width / 4), window.innerWidth - 34), y: box.bottom - 6 };
      const ease = still ? 1 : 1 - Math.exp((-Math.min(50, now - last) / 1000) * 7);
      last = now;
      at.x += (goal.x - at.x) * ease;
      at.y += (goal.y - at.y) * ease;
      if (Math.hypot(goal.x - at.x, goal.y - at.y) < 14) arrived = true;
      hand.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      svg.style.transform = `translate(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px)`;
      const next = `${Math.round(box.width)} ${Math.round(box.height)}`;
      if (next !== size) {
        size = next;
        svg.firstElementChild!.setAttribute("d", around(box.width, box.height));
      }
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [target, from]);

  return (
    <div className="pointing" aria-hidden="true">
      <svg ref={loop} className="guide-loop">
        <path pathLength={1} />
      </svg>
      <div ref={pointer} className="guide-pointer">
        <SkydivePointer />
      </div>
    </div>
  );
}

/** A loose loop drawn by hand round a box: it starts and ends past itself. */
function around(w: number, h: number) {
  const x = 13;
  const y = 11;
  return `M${w * 0.62} ${-y - 3}C${w * 0.2} ${-y - 6} ${-x} ${-y * 0.6} ${-x} ${h * 0.5}C${-x} ${h + y} ${w * 0.25} ${h + y} ${w * 0.55} ${h + y}C${w * 0.9} ${h + y - 1} ${w + x} ${h + y * 0.6} ${w + x} ${h * 0.45}C${w + x} ${-y * 0.7} ${w * 0.8} ${-y} ${w * 0.44} ${-y + 2}`;
}
