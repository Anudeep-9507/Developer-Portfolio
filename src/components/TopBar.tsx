import { person } from "@/content/site";

const LINKS = [
  { href: "#work", label: "Work" },
  { href: "#skills", label: "Skills" },
  { href: "#experience", label: "Experience" },
  { href: "#contact", label: "Contact" },
];

export function TopBar() {
  return (
    <header className="bar">
      <a href="#top" className="bar-name">
        {person.name}
      </a>
      <nav className="bar-links" aria-label="Page">
        {LINKS.map(({ href, label }) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </nav>
    </header>
  );
}
