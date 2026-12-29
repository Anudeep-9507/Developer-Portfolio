"use client";

import type { ReactNode } from "react";
import type { Strength } from "@/content/site";
import { useSeen } from "./Mark";

/** A small drawing for each strength, in the same blocks as the surface. Each plays once, as it comes into view. */

type BlockProps = { x: number; y: number; w: number; h: number; tone?: string; delay?: number; grow?: boolean };

/** A block seen from the front, with its lower wall showing. */
function Block({ x, y, w, h, tone = "sky", delay = 0, grow = false }: BlockProps) {
  return (
    <g className={`d-block${grow ? " is-growing" : ""}`} data-tone-of={tone} style={{ transitionDelay: `${delay}s` }}>
      <rect className="d-wall" x={x} y={y + 4} width={w} height={h} rx={2} />
      <rect className="d-face" x={x} y={y} width={w} height={h} rx={2} />
    </g>
  );
}

const Live = () => (
  <>
    {["Hostelrr", "StudyBuddy", "PitchIt"].map((name, i) => (
      <g key={name}>
        <Block x={2 + i * 126} y={14} w={112} h={82} tone="bright" delay={i * 0.16} />
        <g className="d-block" style={{ transitionDelay: `${0.3 + i * 0.16}s` }}>
          <circle className="d-lamp" cx={16 + i * 126} cy={29} r={5} />
          <text x={28 + i * 126} y={34}>{name}</text>
          <rect className="d-line" x={12 + i * 126} y={48} width={90} height={16} rx={2} />
          <rect className="d-line" x={12 + i * 126} y={71} width={54} height={8} rx={2} />
          <rect className="d-gold" x={78 + i * 126} y={71} width={24} height={12} rx={2} />
        </g>
      </g>
    ))}
  </>
);

const Teams = () => (
  <>
    {Array.from({ length: 24 }, (_, i) => (
      <Block key={i} x={2 + (i % 8) * 19} y={10 + Math.floor(i / 8) * 25} w={15} h={17} tone={i === 11 ? "gold" : "sky"} delay={i * 0.02} />
    ))}
    <text x={2} y={108}>One of a big team</text>
    <rect className="d-page" x={214} y={8} width={154} height={74} rx={3} />
    <Block x={230} y={56} w={30} h={16} tone="sky" delay={0.6} />
    <Block x={266} y={42} w={30} h={30} tone="sky" delay={0.75} />
    <Block x={302} y={26} w={30} h={46} tone="gold" delay={0.9} />
    <text x={214} y={108}>Starting from a blank page</text>
  </>
);

/** Both bars are to scale. */
const Fast = () => (
  <>
    <text x={2} y={18}>MassMutual queries, before</text>
    <Block x={2} y={26} w={252} h={14} tone="sky" grow />
    <text x={2} y={68}>After, 45% more efficient</text>
    <Block x={2} y={76} w={252 * 1.45} h={14} tone="gold" delay={0.45} grow />
  </>
);

const Tested = () => (
  <>
    {Array.from({ length: 43 }, (_, i) => {
      const second = i >= 30;
      const n = second ? i - 30 : i;
      return (
        <Block
          key={i}
          x={(second ? 232 : 2) + (n % (second ? 7 : 10)) * 19}
          y={8 + Math.floor(n / (second ? 7 : 10)) * 24}
          w={15}
          h={15}
          tone="green"
          delay={i * 0.022}
        />
      );
    })}
    <text x={2} y={100}>StudyBuddy, 300+</text>
    <text x={232} y={100}>PassportSahayak, 130+</text>
  </>
);

const DRAWINGS: Record<Strength["id"], { draw: () => ReactNode; label: string }> = {
  live: { draw: Live, label: "Three live products: Hostelrr, StudyBuddy and PitchIt" },
  teams: { draw: Teams, label: "One block among many in a big team, and a few blocks rising on a blank page" },
  fast: { draw: Fast, label: "Two bars. The one for queries afterwards is 45% longer" },
  tested: { draw: Tested, label: "A grid of passing tests, one square for every ten" },
};

export function StrengthDiagram({ id }: { id: Strength["id"] }) {
  const [ref, seen] = useSeen<SVGSVGElement>();
  const { draw: Draw, label } = DRAWINGS[id];
  return (
    <svg ref={ref} className="diagram" viewBox="0 0 384 114" role="img" aria-label={label} data-seen={seen || undefined}>
      <Draw />
    </svg>
  );
}
