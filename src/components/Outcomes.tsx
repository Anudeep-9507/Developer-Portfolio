"use client";

import { useEffect, useRef } from "react";
import { outcomes } from "@/content/site";
import { field, useField } from "@/field/store";

/** One result for each stretch of scrolling. Pointing at one, or moving to it with the keyboard, shows it too. */
export function Outcomes() {
  const chosen = useField((s) => s.outcome);
  const section = useRef<HTMLElement>(null);
  const choose = (outcome: number) => {
    if (outcome !== field.get().outcome) field.set({ outcome });
  };

  useEffect(() => {
    let last = -1;
    const follow = () => {
      const { top, height } = section.current!.getBoundingClientRect();
      const room = height - window.innerHeight;
      // On small screens the section isn't tall enough to scroll through, so only pressing changes it.
      if (room < window.innerHeight * 0.8 || top > 0 || -top > room) return;
      const next = Math.min(outcomes.length - 1, Math.floor((-top / room) * outcomes.length));
      if (next !== last) choose(next);
      last = next;
    };
    window.addEventListener("scroll", follow, { passive: true });
    return () => window.removeEventListener("scroll", follow);
  }, []);

  return (
    <section id="outcomes" ref={section} className="scene pinned outcomes is-flipped" data-scene="outcomes">
      <div className="pin">
        <div className="stage" data-stage aria-hidden="true">
          <p className="stage-key" data-quiet>
            {outcomes[chosen].key}
          </p>
        </div>
        <div className="panel" data-quiet>
          <h2>Results from my work</h2>
          <ul className="outcome-list">
            {outcomes.map(({ value, title, text }, i) => (
              <li key={value}>
                <button
                  type="button"
                  aria-pressed={i === chosen}
                  onPointerEnter={(event) => event.pointerType === "mouse" && choose(i)}
                  onFocus={() => choose(i)}
                  onClick={() => choose(i)}
                >
                  <strong>
                    {value} {title}
                  </strong>
                  <span>{text}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
