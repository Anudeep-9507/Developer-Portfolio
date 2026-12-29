import type { Metadata, Viewport } from "next";
import { Hubot_Sans, Mona_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { intro, person } from "@/content/site";
import "./globals.css";

// Hubot sets the headings and the letters on the surface. Mona, its plainer sibling, sets everything you read.
const hubot = Hubot_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-hubot", display: "swap" });
const mona = Mona_Sans({ subsets: ["latin"], axes: ["wdth"], variable: "--font-mona", display: "swap" });

const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;

const title = `${person.name}, full-stack developer`;

const description = `I’m ${person.name}, a ${intro}`;

export const metadata: Metadata = {
  // Shared links need the full address of their picture. Vercel gives the site's own, unless NEXT_PUBLIC_SITE_URL is set.
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? (vercel ? `https://${vercel}` : "http://localhost:3000")),
  title,
  description,
  authors: [{ name: person.name, url: person.github }],
  openGraph: { title, description, type: "profile" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = {
  themeColor: "#8fd2ff",
};

const structuredData = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: person.name,
  jobTitle: "Full Stack Developer",
  worksFor: { "@type": "Organization", name: "Infosys" },
  alumniOf: { "@type": "CollegeOrUniversity", name: "Vardhaman College of Engineering" },
  address: { "@type": "PostalAddress", addressLocality: "Hyderabad", addressCountry: "IN" },
  sameAs: [person.linkedin, person.github],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${hubot.variable} ${mona.variable}`} suppressHydrationWarning>
      <body>
        <noscript>
          <style>{".on-surface, .hero-try, .pick, .call, .helper, .guide, .status, .hand { display: none !important } .piece i { opacity: 1 !important; transform: none !important }"}</style>
        </noscript>
        {children}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      </body>
    </html>
  );
}
