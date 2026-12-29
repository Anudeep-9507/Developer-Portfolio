"use client";

import { useEffect, useRef } from "react";
import { dates, roles } from "@/content/site";
import { STORY, eraLabels, yearLabels } from "@/field/scenes";
import { field, useField } from "@/field/store";
import { Rich } from "./Mark";

/** How long the line of years has to itself, and then how long each job gets, in milliseconds. */
const OPENING = 1000;
const TURN = 1300;

const SHORT = Object.fromEntries(roles.map(({ id, short }) => [id, short]));

export function Timeline() {
  const role = useField((s) => s.role);
  const told = useField((s) => s.told);
  const section = useRef<HTMLElement>(null);
  const playing = useRef(false);
  const hovered = useRef<string | null>(null);

  // When someone arrives, the jobs are told one by one, oldest first: the block rises and its heading lifts.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let timer = 0;
    const finish = (role: string | null) => {
      clearTimeout(timer);
      if (playing.current) field.set({ told: STORY.length, role });
      playing.current = false;
    };
    const tell = (count: number) => {
      // Pressing a block or a heading shows everything at once, so there is nothing left to tell.
      if (field.get().told !== count) playing.current = false;
      if (!playing.current) return;
      if (count === STORY.length) return finish(hovered.current);
      field.set({ told: count + 1, role: STORY[count] });
      timer = window.setTimeout(() => tell(count + 1), TURN);
    };
    field.set({ told: 0, role: null });

    // It starts as the section reaches the middle of the screen, and is ready to be told again once out of sight.
    const middle = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return finish(null);
        if (field.get().told > 0) return;
        playing.current = true;
        timer = window.setTimeout(() => tell(0), OPENING);
      },
      { rootMargin: "-50% 0px -50% 0px" },
    );
    const sight = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) field.set({ told: 0, role: null });
    });
    middle.observe(section.current!);
    sight.observe(section.current!);
    return () => {
      middle.disconnect();
      sight.disconnect();
      clearTimeout(timer);
      playing.current = false;
      field.set({ told: STORY.length, role: null });
    };
  }, []);

  // Pointing at a heading lifts its block, once the story is over. Pressing one ends the story there.
  const point = (id: string | null) => {
    hovered.current = id;
    if (!playing.current) field.set({ role: id });
  };
  const press = (id: string) => {
    playing.current = false;
    field.set({ told: STORY.length, role: id });
  };
  const isTold = (id: string) => STORY.indexOf(id) < told || undefined;

  return (
    <section id="experience" ref={section} className="scene pinned timeline" data-scene="timeline">
      <div className="pin">
        <h2 data-quiet>Experience, drawn to scale</h2>
        <div className="stage" data-stage aria-hidden="true">
          {eraLabels.map(({ id, at }) => (
            <span key={id} className="at is-tag era" data-era={id} data-at={at} data-told={isTold(id)}>
              {SHORT[id]}
            </span>
          ))}
          {yearLabels.map(({ year, at }) => (
            <span key={year} className="at" data-at={at}>
              {year}
            </span>
          ))}
        </div>
        <ol className="roles" data-quiet>
          {roles.map((entry) => (
            <li
              key={entry.id}
              data-era={entry.id}
              data-on={role === entry.id || undefined}
              data-told={isTold(entry.id)}
              onPointerEnter={() => point(entry.id)}
              onPointerLeave={() => point(null)}
              onClick={() => press(entry.id)}
            >
              <h3>{entry.place}</h3>
              <p className="role-title">{entry.title}</p>
              <p className="role-dates">{dates(entry)}</p>
              <p>
                <Rich>{entry.text}</Rich>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
