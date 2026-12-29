import type { AnchorHTMLAttributes } from "react";

/** A link that leaves the site, in a new tab, so the visitor doesn't lose their place. */
export function Out({ children, ...props }: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a target="_blank" rel="noreferrer" {...props}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}
