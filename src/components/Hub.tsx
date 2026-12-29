"use client";

import type { CSSProperties } from "react";
import { hub } from "@/content/site";
import { hubLabels } from "@/field/scenes";
import { field, useField } from "@/field/store";
import { Rich } from "./Mark";

export function Hub() {
  const chosen = useField((s) => s.hub);
  return (
    <section id="founders-hub" className="scene pinned project hub" data-scene="hub">
      <div className="pin">
        <div className="panel" data-quiet>
          <h2 className="project-name" style={{ "--fit": hub.name.length * 0.68 } as CSSProperties}>
            {hub.name}
          </h2>
          <p className="live-note has-count">
            <span className="lamp" aria-hidden="true" />
            <strong>{hub.count}</strong> {hub.members}
          </p>
          <p className="lead">
            <Rich>{hub.line}</Rich>
          </p>
          <div className="demo">
            <div className="choices" role="group" aria-label="What happens in the community">
              {hub.circles.map(({ name }, i) => (
                <button key={name} type="button" className="chip" aria-pressed={i === chosen} onClick={() => field.set({ hub: i })}>
                  {name}
                </button>
              ))}
            </div>
            <p className="demo-text" aria-live="polite">
              {hub.circles[chosen].text}
            </p>
          </div>
        </div>
        <div className="stage" data-stage aria-hidden="true">
          {hub.circles.map(({ name }, i) => (
            <span key={name} className="at is-tag" data-at={hubLabels[i]}>
              {name}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
