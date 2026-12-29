import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { Citations, CopyEmail, FocusDemo, HostelDemo, PassportDemo, PitchDemo, StageNames } from "@/components/Demos";
import { StrengthDiagram } from "@/components/Diagrams";
import { Guide } from "@/components/Guide";
import { Hero } from "@/components/Hero";
import { Hub } from "@/components/Hub";
import { Rich } from "@/components/Mark";
import { Outcomes } from "@/components/Outcomes";
import { Out } from "@/components/Out";
import { Playground } from "@/components/Playground";
import { Skills } from "@/components/Skills";
import { Surface } from "@/components/Surface";
import { Timeline } from "@/components/Timeline";
import { TopBar } from "@/components/TopBar";
import { aim, facts, moreBuilds, person, projects, recognition, strengths, type Extra, type Project } from "@/content/site";

const DEMOS: Record<Project["id"], ReactNode> = {
  hostelrr: <HostelDemo />,
  studybuddy: <FocusDemo />,
  passport: <PassportDemo />,
  pitchit: <PitchDemo />,
};

/** Words that sit on the surface itself. The three numbers place each one: across, forward, and up. */
const LABELS: Partial<Record<Project["id"], ReactNode>> = {
  passport: <Citations />,
  pitchit: <StageNames />,
};

export default function Page() {
  return (
    <>
      <Surface />
      <TopBar />
      <Guide />
      <main>
        <Hero />

        <section id="about" className="scene pinned about is-flipped" data-scene="portrait">
          <div className="pin">
            <div className="stage" data-stage role="img" aria-label="Portrait of Anudeep, built from blocks" />
            <div className="panel" data-quiet>
              <h2>The short version</h2>
              <dl className="facts">
                {facts.map(({ label, value, links }) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>
                      <Rich>{value}</Rich>
                      {links && (
                        <span className="links">
                          {links.map((link) => (
                            <Out key={link.href} href={link.href}>{link.label}</Out>
                          ))}
                        </span>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="actions">
                {person.resume && (
                  <a className="block-button is-solid" href={person.resume} download="Anudeep-Sai-Raj-resume.pdf">
                    Download my résumé
                  </a>
                )}
                <Out className="block-button" href={person.linkedin}>LinkedIn</Out>
                <Out className="block-button" href={person.github}>GitHub</Out>
              </div>
            </div>
          </div>
        </section>

        <Outcomes />

        <div id="work">
          {projects.map((project, i) => (
            <ProjectScene key={project.id} project={project} flipped={i % 2 === 1} />
          ))}
        </div>

        <Hub />
        <Playground />
        <Skills />
        <Timeline />

        <section id="more" className="scene approach more" data-scene="range">
          <div data-stage className="approach-stage" />
          <div className="approach-text more-text">
            <ExtraList title="More things I’ve built" items={moreBuilds} />
            <ExtraList title="Prizes and recognition" items={recognition} />
          </div>
        </section>

        <section id="approach" className="scene approach" data-scene="calm">
          <div data-stage className="approach-stage" />
          <div className="approach-text" data-quiet>
            <h2>What you get when we work together</h2>
            <ul className="strengths">
              {strengths.map(({ id, title, text }) => (
                <li key={id}>
                  <StrengthDiagram id={id} />
                  <h3>{title}</h3>
                  <p>{text}</p>
                </li>
              ))}
            </ul>
            <div className="aim">
              <h2>What I’m looking for</h2>
              <p className="lead">
                <Rich>{aim}</Rich>
              </p>
            </div>
          </div>
        </section>

        <section id="contact" className="scene contact" data-scene="contact">
          <div className="contact-stage" data-stage />
          <div className="contact-text" data-quiet>
            <h2>Hiring, or building a startup?</h2>
            <p className="lead">
              Write to me at <a href={`mailto:${person.email}`}>{person.email}</a>.
            </p>
            <div className="actions">
              <a className="block-button is-solid" href={`mailto:${person.email}`}>
                Email me
              </a>
              <CopyEmail email={person.email} />
              <Out className="block-button" href={person.linkedin}>LinkedIn</Out>
              <Out className="block-button" href={person.github}>GitHub</Out>
            </div>
          </div>
        </section>
      </main>
    </>
  );
}

function ExtraList({ title, items }: { title: string; items: Extra[] }) {
  return (
    <div className="extras" data-quiet>
      <h2>{title}</h2>
      <ul>
        {items.map(({ name, text, href }) => (
          <li key={name}>
            <h3>{href ? <Out href={href}>{name}</Out> : name}</h3>
            <p>
              <Rich>{text}</Rich>
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProjectScene({ project, flipped }: { project: Project; flipped: boolean }) {
  const { id, name, line, points, stack, inUse, live, source } = project;
  const stage = (
    <div className="stage" data-stage aria-hidden="true">
      {LABELS[id]}
    </div>
  );
  return (
    <section id={id} className={`scene pinned project${flipped ? " is-flipped" : ""}`} data-scene={id}>
      <div className="pin">
        {flipped && stage}
        <div className="panel" data-quiet>
          <h2 className="project-name" style={{ "--fit": name.length * 0.68 } as CSSProperties}>
            {name}
          </h2>
          {inUse && (
            <p className={`live-note${inUse.count ? " has-count" : ""}`}>
              <span className="lamp" aria-hidden="true" />
              {inUse.count && <strong>{inUse.count}</strong>} {inUse.text}
            </p>
          )}
          <p className="lead">
            <Rich>{line}</Rich>
          </p>
          <ul className="points">
            {points.map((point) => (
              <li key={point}>{point}</li>
            ))}
          </ul>
          <p className="stack">
            <span className="sr-only">Built with </span>
            {stack.join(", ")}
          </p>
          {DEMOS[id]}
          {(live || source) && (
            <div className="project-links">
              {live && (
                <Out className="live" href={live.href}>
                  <Image src={live.shot} alt={live.alt} width={960} height={600} sizes="160px" />
                  <span>{live.label}</span>
                </Out>
              )}
              {source && <Out href={source}>Read the code</Out>}
            </div>
          )}
        </div>
        {!flipped && stage}
      </div>
    </section>
  );
}
