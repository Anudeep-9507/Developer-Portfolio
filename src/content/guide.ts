import { skillGroups } from "./site";

/**
 * Everything Skydive says. It is a scripted guide, not a live model: it matches words in a question to a place on the page.
 * `target` is what it points at, as a CSS selector.
 */

/** What Anudeep asks it for in the opening. */
export const request = "Hey Skydive, someone wants to know about me. Show them my live projects.";

export const invitation = "Click to see Anudeep’s work";

/** Said on arriving in each section, by the section's id. Every section needs one. */
export const tips: Record<string, { line: string; target: string }> = {
  about: { line: "That’s Anudeep, drawn in blocks. Here’s the short version.", target: "#about .facts > div" },
  outcomes: { line: "Pick a result to see it built in blocks.", target: "#outcomes .outcome-list li" },
  hostelrr: { line: "Hostelrr is live, with real people using it. Go and see the website.", target: "#hostelrr .live" },
  studybuddy: { line: "Click this and Buddy starts a focus session.", target: "#studybuddy .demo .block-button" },
  passport: { line: "Pick a question and watch it find the answer.", target: "#passport .choices" },
  pitchit: { line: "Walk an idea from Idea to Live.", target: "#pitchit .choices" },
  "founders-hub": { line: "Pick one to see what members do there.", target: "#founders-hub .choices" },
  playground: { line: "Draw some walls, then click this.", target: "#playground .is-solid" },
  skills: { line: "Pick a skill to see where Anudeep used it.", target: "#skills .skill-groups > div" },
  experience: { line: "Click any job to lift its block.", target: "#experience .roles li" },
  more: { line: "There’s more. These are smaller builds, and a few prizes.", target: "#more .extras h2" },
  approach: { line: "Building a startup? Anudeep would love to hear about it.", target: "#approach .aim h2" },
  contact: { line: "Like what you saw? Tell Anudeep.", target: "#contact .is-solid" },
};

export type Answer = { line: string; section?: string; target?: string; skill?: string };

export const suggestions = ["Show me live projects", "What are the skills?", "Where has Anudeep worked?", "Open the résumé", "How do I get in touch?"];

const ANSWERS: [RegExp, Answer][] = [
  [/hostel/, { line: "Hostelrr runs a whole hostel from one screen.", section: "hostelrr", target: "#hostelrr .project-name" }],
  [/study|buddy/, { line: "StudyBuddy brings topics back before you forget them.", section: "studybuddy", target: "#studybuddy .project-name" }],
  [/passport|sahayak/, { line: "PassportSahayak answers passport questions and cites its sources.", section: "passport", target: "#passport .project-name" }],
  [/pitch/, { line: "PitchIt is where early founders test an idea.", section: "pitchit", target: "#pitchit .project-name" }],
  [/founder|hub|community/, { line: "Founders Hub is Anudeep’s community of 1,000+ members.", section: "founders-hub", target: "#founders-hub .project-name" }],
  [/r[eé]sum[eé]|\bcv\b/, { line: "Here’s the résumé. Click to download it.", section: "about", target: "#about .actions .is-solid" }],
  [/contact|touch|e-?mail|hire|hiring|reach|talk|message/, { line: "Email is the quickest way to reach Anudeep.", section: "contact", target: "#contact .is-solid" }],
  [/degree|college|educat|cgpa|stud(ied|y)|graduat/, { line: "A B.Tech in Computer Science, with a CGPA of 9.10.", section: "about", target: "#about .facts > div:last-child" }],
  [/result|outcome|number|impact|achiev/, { line: "Numbers from Anudeep’s résumé. Pick one to see it built.", section: "outcomes", target: "#outcomes h2" }],
  [/looking|startup|\baim|next|goal|role/, { line: "Startups, GenAI and SaaS pull Anudeep in most.", section: "approach", target: "#approach .aim h2" }],
  [/maze|path|dijkstra|game|play|\bfun\b/, { line: "Draw some walls, then click this.", section: "playground", target: "#playground .is-solid" }],
  [/skill|stack|tech|language|tool/, { line: "Pick a skill to see where Anudeep used it.", section: "skills", target: "#skills .skill-groups > div" }],
  [/experience|worked|job|career|intern|infosys|massmutual|metasketch/, { line: "Infosys now. MassMutual India and MetaSketch before that.", section: "experience", target: "#experience .roles li" }],
  [/project|product|live|built|build|work|made/, { line: "Hostelrr is first. StudyBuddy and PitchIt are live too.", section: "work", target: "#hostelrr .project-name" }],
  [/who|about|anudeep/, { line: "Here’s the short version.", section: "about", target: "#about .facts > div" }],
  [/^(hi|hey|hello)\b/, { line: "Hi. Ask me about Anudeep’s projects, skills or experience." }],
];

// Longer names first, so PostgreSQL isn't taken for SQL.
const SKILLS = skillGroups.flatMap(({ skills }) => skills).sort((a, b) => b.name.length - a.name.length);

export function answer(question: string): Answer {
  const words = question.toLowerCase().trim();
  const skill = SKILLS.find(({ name }) => ` ${words.replace(/[?!,]|\.(?=\s|$)/g, " ")} `.includes(` ${name.toLowerCase()} `));
  if (skill) return { line: `Anudeep’s note on ${skill.name}: “${skill.proof}”`, section: "skills", target: "#skills .proof", skill: skill.name };
  return ANSWERS.find(([pattern]) => pattern.test(words))?.[1] ?? { line: "I only know this page. Try projects, skills, experience or contact." };
}
