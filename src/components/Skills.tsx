"use client";

import { alsoSkilled, skillGroups } from "@/content/site";
import { field, useField } from "@/field/store";
import { Out } from "./Out";

const ALL = skillGroups.flatMap(({ skills }) => skills);

export function Skills() {
  const chosen = useField((s) => s.skill);
  const skill = ALL.find(({ name }) => name === chosen) ?? ALL[0];
  const choose = (name: string) => {
    if (name !== field.get().skill) field.set({ skill: name });
  };
  return (
    <section id="skills" className="scene pinned skills" data-scene="skills">
      <div className="pin">
        <div className="skills-text" data-quiet>
          <h2>Skills, and where I’ve used them</h2>
          <dl className="skill-groups">
            {skillGroups.map(({ group, skills }) => (
              <div key={group}>
                <dt>{group}</dt>
                <dd>
                  {skills.map(({ name }) => (
                    <button
                      key={name}
                      type="button"
                      className="chip"
                      aria-pressed={name === skill.name}
                      onPointerEnter={(event) => event.pointerType === "mouse" && choose(name)}
                      onFocus={() => choose(name)}
                      onClick={() => choose(name)}
                    >
                      {name}
                    </button>
                  ))}
                </dd>
              </div>
            ))}
          </dl>
          <p className="proof" aria-live="polite">
            <strong>{skill.name}.</strong> {skill.proof}{" "}
            {skill.link && <Out href={skill.link.href}>See {skill.link.label}</Out>}
          </p>
          <p className="hint">{alsoSkilled}</p>
        </div>
        <div className="stage" data-stage />
      </div>
    </section>
  );
}
