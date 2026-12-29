import { useId, type ReactNode } from "react";

/** Skydive's look, drawn here from scratch: the glass flower, its pointer, and the dark capsule that shows what it hears. */

const LOBES = 6;
const REACH = 26;
const ROUND = 21;

/** Six circles joined into one outline. Neighbouring circles meet halfway between them. */
const flower = (() => {
  const half = Math.PI / LOBES;
  const meet = REACH * Math.cos(half) + Math.sqrt(ROUND ** 2 - (REACH * Math.sin(half)) ** 2);
  const at = (i: number) => {
    const angle = (i * 2 - 1) * half - Math.PI / 2 - 0.13;
    return `${(Math.cos(angle) * meet).toFixed(2)} ${(Math.sin(angle) * meet).toFixed(2)}`;
  };
  return `M${at(0)}${Array.from({ length: LOBES }, (_, i) => `A${ROUND} ${ROUND} 0 0 1 ${at(i + 1)}`).join("")}Z`;
})();

const POINTER = "M-8.5-9.5 12.5-1.5 4 3.5-1.5 12.5Z";

export function SkydiveFlower({ className = "" }: { className?: string }) {
  const id = useId();
  return (
    <svg className={`flower ${className}`} viewBox="-50 -50 100 100" aria-hidden="true">
      <defs>
        <radialGradient id={`${id}sky`} cx="0.62" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#4fe6ff" />
          <stop offset="0.5" stopColor="#45b4ff" />
          <stop offset="1" stopColor="#2f6bff" />
        </radialGradient>
        <linearGradient id={`${id}tip`} x2="0" y2="1">
          <stop stopColor="#045e74" />
          <stop offset="1" stopColor="#08087c" />
        </linearGradient>
        <filter id={`${id}soft`} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="2.8" />
        </filter>
        <clipPath id={`${id}edge`}>
          <path d={flower} />
        </clipPath>
      </defs>
      <path d={flower} fill={`url(#${id}sky)`} />
      <g clipPath={`url(#${id}edge)`}>
        <path d={flower} fill="none" stroke="#f0ffff" strokeWidth="10" filter={`url(#${id}soft)`} />
      </g>
      <path d={flower} fill="none" stroke="#79aefc" strokeWidth="0.9" />
      <path className="flower-tip" d={POINTER} fill={`url(#${id}tip)`} stroke={`url(#${id}tip)`} strokeWidth="10" strokeLinejoin="round" />
    </svg>
  );
}

export function SkydivePointer() {
  return (
    <svg viewBox="-16 -17 38 40" aria-hidden="true">
      <path d={POINTER} fill="#ffffff" stroke="#ffffff" strokeWidth="14" strokeLinejoin="round" />
      <path d={POINTER} fill="#0b0b0c" stroke="#0b0b0c" strokeWidth="9" strokeLinejoin="round" />
    </svg>
  );
}

/** The four bars that move while it listens. */
export function Bars({ on }: { on: boolean }) {
  return (
    <span className="bars" data-on={on || undefined} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

export function Capsule({ children, listening, stop, onStop }: { children: ReactNode; listening: boolean; stop: string; onStop: () => void }) {
  return (
    <div className="capsule" data-busy={!listening || undefined}>
      <div className="capsule-words">{children}</div>
      <Bars on={listening} />
      <button type="button" className="capsule-stop" aria-label={stop} title={stop} onClick={onStop}>
        <i />
      </button>
    </div>
  );
}
