"use client";

import { useEffect, useRef, useState } from "react";
import { questions, stages } from "@/content/site";
import { citedSpots, stageLabels } from "@/field/scenes";
import { field, pressBed, ROOMS, useField, type Bed } from "@/field/store";

/** The controls beside each project. The surface is the other half: pressing it does the same things. */

const BED_NAMES = ROOMS.flat().flatMap(({ room, beds }) => beds.map((_, i) => `${room} ${"ABC"[i]}`));

export function HostelDemo() {
  const beds = useField((s) => s.beds);
  const count = (kind: Bed) => beds.filter((bed) => bed === kind).length;
  const free = beds.indexOf("free");
  return (
    <div className="demo">
      <p className="legend" aria-live="polite">
        <span data-bed="paid">{count("paid")} paid</span>
        <span data-bed="due">{count("due")} with rent due</span>
        <span data-bed="free">{count("free")} free</span>
      </p>
      <div className="actions">
        <button type="button" className="block-button" disabled={free === -1} onClick={() => pressBed(free)}>
          {free === -1 ? "No free beds" : `Fill bed ${BED_NAMES[free]}`}
        </button>
        <span className="hint on-surface">or press any bed in this sample</span>
      </div>
    </div>
  );
}

const SESSION_MS = 10_000;

export function FocusDemo() {
  const focus = useField((s) => s.focus);
  const frame = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const running = focus !== null && focus < 1;
  const start = () => {
    cancelAnimationFrame(frame.current);
    const began = performance.now();
    const tick = () => {
      const done = Math.min(1, (performance.now() - began) / SESSION_MS);
      field.set({ focus: done });
      if (done < 1) frame.current = requestAnimationFrame(tick);
    };
    tick();
  };
  const stop = () => {
    cancelAnimationFrame(frame.current);
    field.set({ focus: null });
  };

  return (
    <div className="demo on-surface">
      <p className="demo-line" role="status">
        {focus === null && <strong>Buddy is ready when you are.</strong>}
        {running && <strong>Buddy is focusing. Watch the ring fill.</strong>}
        {focus === 1 && <strong>Session done. Buddy is proud of you.</strong>}
      </p>
      <div className="actions">
        <button type="button" className="block-button" onClick={running ? stop : start}>
          {running ? "Stop the session" : focus === 1 ? "Focus again" : "Focus for 10 seconds"}
        </button>
      </div>
    </div>
  );
}

/** Quick enough to feel instant, with a beat to see each step land. The words stay on the page to read after. */
const STEP_MS = [0, 650, 600, 650];

export function PassportDemo() {
  const question = useField((s) => s.question);
  const step = useField((s) => s.step);
  const { ask, clean } = questions[question];
  const demo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // It starts by itself as the section arrives, so there is something to watch straight away.
    const section = demo.current!.closest("section")!;
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watcher.disconnect();
        if (field.get().step === 0) field.set({ step: 1 });
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    watcher.observe(section);
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    if (step === 0 || step === 4) return;
    const timer = setTimeout(() => field.set({ step: step + 1 }), STEP_MS[step]);
    return () => clearTimeout(timer);
  }, [question, step]);

  const stages = [
    <>Personal details come out: “{step >= 1 ? clean : ask}”</>,
    "The question is rewritten and translated.",
    "The five closest passages stand up.",
    "The answer cites each one.",
  ];
  return (
    <div className="demo" ref={demo}>
      <div className="choices" role="group" aria-label="Ask a sample question">
        {questions.map(({ short }, i) => (
          <button
            key={short}
            type="button"
            className="chip"
            aria-pressed={question === i && step > 0}
            onClick={() => field.set({ question: i, step: 1 })}
          >
            {short}
          </button>
        ))}
      </div>
      <ol className="pipeline" data-step={step}>
        {stages.map((stage, i) => (
          <li key={i} data-state={step > i + 1 || step === 4 ? "done" : step === i + 1 ? "now" : "next"}>
            {stage}
          </li>
        ))}
      </ol>
      <p className="hint">Sample questions, not a live model.</p>
    </div>
  );
}

/** The numbers on the passages an answer cites. */
export function Citations() {
  const question = useField((s) => s.question);
  const cited = useField((s) => s.step === 4);
  return (
    <>
      {citedSpots(question).map(({ u, v }, i) => (
        <span key={`${question}-${i}`} className="at citation" data-shown={cited || undefined} data-at={`${u} ${v} 0.5`}>
          {i + 1}
        </span>
      ))}
    </>
  );
}

/** The names on the four steps an idea climbs. */
export function StageNames() {
  const stage = useField((s) => s.stage);
  return stages.map(({ name }, i) => (
    <span key={name} className="at stage-name" data-here={i === stage || undefined} data-at={stageLabels[i]}>
      {name}
    </span>
  ));
}

export function PitchDemo() {
  const stage = useField((s) => s.stage);
  return (
    <div className="demo">
      <div className="choices" role="group" aria-label="Move the sample idea to a stage">
        {stages.map(({ name }, i) => (
          <button
            key={name}
            type="button"
            className="chip"
            aria-pressed={i === stage}
            onClick={() => field.set({ stage: i })}
          >
            {name}
          </button>
        ))}
      </div>
      <p className="demo-text" aria-live="polite">
        {stages[stage].text}
      </p>
    </div>
  );
}

export function CopyEmail({ email }: { email: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <button
      type="button"
      className="block-button"
      onClick={() =>
        navigator.clipboard.writeText(email).then(
          () => setCopied(true),
          () => setCopied(false),
        )
      }
    >
      <span aria-live="polite">{copied ? "Address copied" : "Copy address"}</span>
    </button>
  );
}
