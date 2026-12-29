"use client";

import { headline, intro, person } from "@/content/site";
import { field, useField } from "@/field/store";
import { Maker } from "./Maker";
import { Rich } from "./Mark";

const LIMIT = 16;

export function Hero() {
  const word = useField((s) => s.word);
  return (
    <section id="top" className="scene hero" data-scene="name">
      <div className="hero-stage" data-stage>
        <Maker />
      </div>
      <div className="hero-foot">
        <div className="hero-intro" data-quiet>
          <h1 className="headline">
            <Rich>{headline}</Rich>
          </h1>
          <p className="lead">
            I’m <strong>{person.name}</strong>, a {intro}
          </p>
          <div className="actions">
            <a className="block-button is-solid" href="#work">
              See my work
            </a>
            {person.resume && (
              <a className="block-button" href={person.resume} download="Anudeep-Sai-Raj-resume.pdf">
                Download my résumé
              </a>
            )}
          </div>
        </div>
        <div className="hero-try" data-quiet>
          <label htmlFor="word">Type your company or idea’s name</label>
          <input
            id="word"
            type="text"
            maxLength={LIMIT}
            autoComplete="off"
            spellCheck={false}
            placeholder="and it gets a blank page"
            value={word}
            onChange={(event) => field.set({ word: event.target.value.replace(/^\s+/, "") })}
            aria-describedby="word-note"
          />
          <p id="word-note" className="hint on-surface">
            {word ? "It comes back at the end of the page." : "\u00a0"}
          </p>
        </div>
      </div>
    </section>
  );
}
