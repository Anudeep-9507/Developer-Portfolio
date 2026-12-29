"use client";

import { useEffect, useRef, useState } from "react";

/** True from the first time an element is properly in view. */
export function useSeen<T extends Element>(margin = "-8% 0px -2% 0px") {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setSeen(true);
        watcher.disconnect();
      },
      { rootMargin: margin },
    );
    watcher.observe(ref.current!);
    return () => watcher.disconnect();
  }, [margin]);
  return [ref, seen] as const;
}

function Mark({ children }: { children: string }) {
  const [ref, seen] = useSeen<HTMLElement>();
  return (
    <mark ref={ref} data-seen={seen || undefined}>
      {children}
    </mark>
  );
}

/** Text in which ==these words== get a highlighter pulled across them as they come into view. */
export function Rich({ children }: { children: string }) {
  return children.split("==").map((part, i) => (i % 2 ? <Mark key={i}>{part}</Mark> : part));
}
