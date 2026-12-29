/**
 * Words between two pairs of equals signs, ==like these==, get a highlighter pulled across them on the page.
 *
 * Every fact on the site lives here. Each one comes from Anudeep's LinkedIn profile, résumé, public GitHub, or the
 * live products, so change it here when it changes there.
 */

export const person = {
  name: "Anudeep Sai Raj",
  email: "anudeepsairaj1@gmail.com",
  linkedin: "https://www.linkedin.com/in/anudeep-sai-raj/",
  github: "https://github.com/Anudeep-9507",
  place: "Hyderabad, India",
  /** Put a file in /public and its path here, such as "/resume.pdf", and a download button appears. */
  resume: "/resume.pdf" as string | null,
};

export const headline = "I take ideas from a blank page to a ==live product.==";

export const intro =
  "full-stack developer at Infosys who loves startups and building things people use. Solo founder of Founders Hub, with 1,000+ founders and builders.";

export type Fact = { label: string; value: string; links?: { label: string; href: string }[] };

export const facts: Fact[] = [
  { label: "Now", value: "Digital Specialist Engineer at Infosys, since May 2026" },
  { label: "Before", value: "Full-stack intern at MassMutual India, front-end intern at MetaSketch" },
  { label: "Works in", value: "Java, Spring Boot, Angular, React, Node.js and SQL" },
  {
    label: "Live products",
    value: "",
    links: [
      { label: "Hostelrr", href: "https://www.hostelrr.in" },
      { label: "StudyBuddy", href: "https://studybuddy-space.vercel.app" },
      { label: "PitchIt", href: "https://pitchit-waitlist.vercel.app" },
    ],
  },
  { label: "Community", value: "Solo founder of Founders Hub, with ==1,000+ members==" },
  { label: "Drawn to", value: "Startups, and building products from scratch" },
  { label: "Degree", value: "B.Tech in Computer Science, Vardhaman College of Engineering, 2026. CGPA 9.10" },
];

/** Results from the résumé. The surface spells out each `value`, so keep those short. */
export const outcomes = [
  { value: "5,000+", title: "policy records", text: "Managed by the insurance system I built REST APIs for at MassMutual India.", key: "Each card stands for 100 records." },
  { value: "45%", title: "more efficient queries", text: "At MassMutual India, through SQL optimisation, caching and asynchronous processing.", key: "Query efficiency before, in blue, and after, in gold." },
  { value: "25%", title: "fewer support queries", text: "At MetaSketch, after I connected its 360° product views to REST APIs.", key: "One support query in four is gone." },
  { value: "270+", title: "participants, first place", text: "At the Fibonacci Real-World Implementation, for solving problems with algorithms.", key: "One block for each of 270 participants." },
  { value: "50+", title: "students mentored", text: "In workshops on algorithms, Unity and real-time rendering.", key: "Fifty students, and me in gold." },
];

export type Project = {
  id: "hostelrr" | "studybuddy" | "passport" | "pitchit";
  name: string;
  line: string;
  points: string[];
  stack: string[];
  /** What a live product can say about the people using it. A `count` is shown large. */
  inUse?: { count?: string; text: string };
  live?: { href: string; label: string; shot: string; alt: string };
  source?: string;
};

export const projects: Project[] = [
  {
    id: "hostelrr",
    name: "Hostelrr",
    line: "Runs a whole hostel from one screen, ==without registers or spreadsheets==.",
    points: [
      "Residents join by link or QR code",
      "Rent cycles and dues update themselves",
      "Rent reminders ready to send on WhatsApp",
    ],
    stack: ["React", "Supabase", "PostgreSQL", "Tailwind CSS"],
    inUse: { text: "Live, with real people using it" },
    live: {
      href: "https://www.hostelrr.in",
      label: "Open hostelrr.in",
      shot: "/shots/hostelrr.webp",
      alt: "Hostelrr’s home page, with a building whose windows are beds",
    },
  },
  {
    id: "studybuddy",
    name: "StudyBuddy",
    line: "A calm study tracker that brings topics back ==before you forget them==.",
    points: [
      "Live study rooms with one shared timer",
      "Row-level security on every public table",
      "More than 300 automated tests",
    ],
    stack: ["Next.js", "TypeScript", "PostgreSQL", "Supabase Realtime", "Vitest"],
    inUse: { text: "Live, with real people using it" },
    live: {
      href: "https://studybuddy-space.vercel.app",
      label: "Open StudyBuddy",
      shot: "/shots/studybuddy.webp",
      alt: "StudyBuddy’s home page, with Buddy the book waving",
    },
    source: "https://github.com/Anudeep-9507/StudyBuddy",
  },
  {
    id: "passport",
    name: "PassportSahayak",
    line: "An AI assistant that answers passport questions and ==cites the official documents==.",
    points: [
      "Personal data removed before the model sees it",
      "Escalates when no document is a close match",
      "More than 130 JUnit tests",
    ],
    stack: ["Java 21", "Spring Boot", "Spring AI", "Azure OpenAI", "MariaDB", "Angular"],
  },
  {
    id: "pitchit",
    name: "PitchIt",
    line: "Where early founders test an idea and get ==honest feedback== from other founders.",
    points: [
      "One workspace for each idea",
      "Guided questions for the stage it’s at",
      "Every discussion ends in a decision",
    ],
    stack: ["React", "Tailwind CSS", "GSAP"],
    inUse: { count: "147+", text: "founders have already joined" },
    live: {
      href: "https://pitchit-waitlist.vercel.app",
      label: "Open PitchIt",
      shot: "/shots/pitchit-waitlist.webp",
      alt: "PitchIt’s home page, headed For founders who want clarity, not chaos",
    },
  },
];

/** The community. Each circle is one of the groups the surface draws around the middle. */
export const hub = {
  name: "Founders Hub",
  count: "1,000+",
  members: "founders, startups and builders",
  line: "A startup community I founded and built ==solo==, where members test ideas and help each other.",
  circles: [
    { name: "Networking", text: "Meet the people you’d want to build with." },
    { name: "Idea validation", text: "Hear what holds up in an idea, and what doesn’t." },
    { name: "Funding", text: "Founders and investors find each other." },
    { name: "Helping out", text: "Get unstuck by someone who’s been there." },
  ],
};

/** The stages an idea moves through on PitchIt, in the product's own terms. */
export const stages = [
  { name: "Idea", text: "Notes and open questions, all in one place." },
  { name: "Validation", text: "Other founders find the weak spots early." },
  { name: "MVP", text: "Every decision comes with a next step." },
  { name: "Live", text: "Out in the world, with every decision on record." },
];

/** Shown on the surface as PassportSahayak works through a question. Redaction labels match the real service. */
export const questions = [
  {
    ask: "My passport K1234567 expires in March. How do I renew it?",
    clean: "My passport [PASSPORT-REDACTED] expires in March. How do I renew it?",
    short: "Renew a passport",
  },
  {
    ask: "Can I move my Tatkal slot? Call me on 9876543210.",
    clean: "Can I move my Tatkal slot? Call me on [PHONE-REDACTED].",
    short: "Move my slot",
  },
  {
    ask: "Is my Aadhaar, 1234 5678 9012, enough to prove my address?",
    clean: "Is my Aadhaar, [AADHAAR-REDACTED], enough to prove my address?",
    short: "Prove my address",
  },
];

export const mazeLinks = {
  live: "https://path-finding-visualizer-dijkstra.vercel.app",
  source: "https://github.com/Anudeep-9507/Path-Finding-Visualizer---Dijkstra",
};

const PROTOLAB = { label: "ProtoLab", href: "https://github.com/Anudeep-9507/ProtoLab_FrontEnd_Final" };

export type Skill = { name: string; proof: string; link?: { label: string; href: string } };

export const skillGroups: { group: string; skills: Skill[] }[] = [
  {
    group: "Backend",
    skills: [
      { name: "Java", proof: "My daily language at Infosys, and what PassportSahayak runs on." },
      { name: "Spring Boot", proof: "The policy dashboard at MassMutual, and the PassportSahayak service." },
      { name: "REST APIs", proof: "The APIs behind MassMutual’s insurance policy system." },
      {
        name: "Node.js",
        proof: "With Express in ProtoLab, an AI sounding board for startup ideas, and in Voyager.",
        link: PROTOLAB,
      },
      {
        name: "Python",
        proof: "An expense tracker, in my Virtusa assignment projects.",
        link: { label: "the code", href: "https://github.com/Anudeep-9507/Virtusa-Assignment-Projects" },
      },
    ],
  },
  {
    group: "Frontend",
    skills: [
      { name: "Angular", proof: "At Infosys, and for PassportSahayak’s chat, bookings and dashboards." },
      { name: "React", proof: "At MetaSketch and MassMutual, and in Hostelrr, PitchIt and ProtoLab." },
      { name: "Next.js", proof: "StudyBuddy, on the App Router with Server Actions." },
      { name: "TypeScript", proof: "StudyBuddy is written in it, front to back." },
      { name: "Tailwind CSS", proof: "Hostelrr and PitchIt." },
    ],
  },
  {
    group: "Data",
    skills: [
      { name: "SQL", proof: "At Infosys, and at MassMutual, where I made queries 45% more efficient." },
      { name: "PostgreSQL", proof: "StudyBuddy, with row-level security, and Hostelrr." },
      { name: "Supabase", proof: "Sign-in and live study rooms in StudyBuddy, and the data behind Hostelrr." },
      { name: "MariaDB", proof: "Vector search over PassportSahayak’s documents." },
      { name: "MongoDB", proof: "Accounts and chat threads in ProtoLab.", link: PROTOLAB },
    ],
  },
  {
    group: "AI",
    skills: [
      { name: "RAG", proof: "PassportSahayak rewrites the question, retrieves passages and cites them." },
      { name: "Spring AI", proof: "Holds PassportSahayak’s pipeline together." },
      { name: "Azure OpenAI", proof: "Chat and embeddings for PassportSahayak." },
      { name: "Gemini", proof: "The assistant in ProtoLab.", link: PROTOLAB },
    ],
  },
  {
    group: "Delivery",
    skills: [
      { name: "AWS", proof: "Automated deployments at MassMutual, and Weathora on EC2." },
      { name: "GitHub Actions", proof: "CI/CD at MassMutual, and checks on every pull request in StudyBuddy." },
      { name: "JUnit", proof: "More than 130 tests in PassportSahayak." },
      { name: "Vitest", proof: "More than 300 tests in StudyBuddy." },
      { name: "Unity", proof: "Quantum Rush, an AR space game, and a talking avatar for a Microsoft hackathon." },
    ],
  },
];

/** The rest of the résumé's skills, which have no project here to point to. */
export const alsoSkilled = "I also work with Docker, MySQL, C and C++, microservices, test-driven development and agile teams.";

export type Extra = { name: string; text: string; href?: string };

export const moreBuilds: Extra[] = [
  { name: "Quantum Rush", text: "An AR space game in Unity, at more than 60 frames a second on mid-range phones." },
  { name: "Voyager", text: "A travel booking app on Node.js, Express and MongoDB.", href: "https://github.com/Anudeep-9507/Voyager" },
  { name: "Weathora", text: "Live weather for any city, in React on AWS EC2.", href: "https://github.com/Anudeep-9507/Weathora" },
  { name: "ProtoLab", text: "An AI sounding board for startup ideas, in React, Node.js and Gemini.", href: PROTOLAB.href },
];

export const recognition: Extra[] = [
  { name: "Microsoft Bhasha Bandu Hackathon, 2025", text: "Finalist, with an AI-driven humanoid avatar built in Unity." },
  { name: "Smart India Hackathon, 2024", text: "Qualified with Jal Abhiyan, an AR and VR game about saving water." },
  { name: "Fibonacci Real-World Implementation", text: "==Winner==, among more than 270 participants." },
  { name: "JNTUH Spark 1.0", text: "Selected as a ==Student Startup Innovator==." },
];

/** Year and month. The timeline is drawn from these. A new job also needs a look in ERA_LOOK, in src/field/scenes.ts. */
type Month = [year: number, month: number];
export type Role = { id: string; title: string; place: string; short: string; from: Month; to: Month | null; text: string };

export const roles: Role[] = [
  {
    id: "infosys",
    title: "Digital Specialist Engineer",
    place: "Infosys",
    short: "Infosys",
    from: [2026, 5],
    to: null,
    text: "Java full-stack work with Angular, SQL and backend systems, alongside agile, cross-functional teams, from development to deployment.",
  },
  {
    id: "massmutual",
    title: "Full Stack Web Developer Intern",
    place: "MassMutual India",
    short: "MassMutual",
    from: [2024, 6],
    to: [2024, 10],
    text: "Built REST APIs and a React dashboard for an insurance policy system. Made queries ==45% more efficient==, and set up CI/CD with GitHub Actions and AWS.",
  },
  {
    id: "metasketch",
    title: "Front-End Developer Intern",
    place: "MetaSketch",
    short: "MetaSketch",
    from: [2023, 11],
    to: [2024, 2],
    text: "Built AR and VR web interfaces in React, and connected 360° product views to REST APIs, which ==cut support queries by 25%==.",
  },
  {
    id: "degree",
    title: "B.Tech in Computer Science",
    place: "Vardhaman College of Engineering",
    short: "B.Tech in Computer Science",
    from: [2022, 10],
    to: [2026, 5],
    text: "Graduated with a CGPA of 9.10. I did both internships while studying.",
  },
];

const MONTHS = "January February March April May June July August September October November December".split(" ");

export function dates({ from, to }: Role): string {
  const start = MONTHS[from[1] - 1];
  if (!to) return `${start} ${from[0]} to now`;
  const end = `${MONTHS[to[1] - 1]} ${to[0]}`;
  return from[0] === to[0] ? `${start} to ${end}` : `${start} ${from[0]} to ${end}`;
}

export type Strength = { id: "live" | "teams" | "fast" | "tested"; title: string; text: string };

export const strengths: Strength[] = [
  {
    id: "live",
    title: "I get things live",
    text: "Hostelrr, StudyBuddy and PitchIt are all on the web today. You can open every one of them from this page.",
  },
  {
    id: "teams",
    title: "I know big teams and blank pages",
    text: "Java, Spring Boot and Angular inside large companies. React, Node.js and Postgres on products I started from nothing.",
  },
  {
    id: "fast",
    title: "I make slow things fast",
    text: "Queries at MassMutual became 45% more efficient. Quantum Rush holds 60 frames a second on mid-range phones.",
  },
  {
    id: "tested",
    title: "I test what I build",
    text: "More than 300 automated tests in StudyBuddy, more than 130 in PassportSahayak, and integration tests at MassMutual.",
  },
];

export const aim =
  "I’m looking for a high-growth team with an ambitious idea. ==Startups==, GenAI and SaaS pull me in most, and so does any work that takes an idea ==all the way to something people use==.";
