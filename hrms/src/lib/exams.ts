// Applicant exams. Pure scoring lives here so the portal, the HR view and the tests use one definition.
// A question is { text, trait?, options: [{ text, points }] }. Knowledge exams give 1 point to the right option;
// psychological exams give every option its own points. Score = sum of the points of the chosen options.
import { z } from "zod";

export const OptionsSchema = z.array(z.object({ text: z.string().min(1), textTl: z.string().optional(), points: z.number().int().min(0).max(10) })).min(2);
export type ExamOption = z.infer<typeof OptionsSchema>[number];
export type Question = { id: string; trait: string | null; options: ExamOption[] };
export type Answers = Record<string, number>;
export type Breakdown = Record<string, { score: number; max: number }>;

export type Lang = "en" | "tl";
export const LANGS: { key: Lang; label: string }[] = [{ key: "en", label: "English" }, { key: "tl", label: "Tagalog" }];
export const asLang = (v: unknown): Lang => (v === "tl" ? "tl" : "en");
// Text for the chosen language; falls back to English when no Tagalog was written.
export const pick = (en: string, tl: string | null | undefined, lang: Lang) => (lang === "tl" && tl?.trim() ? tl : en);

// The few words around the questions. Questions themselves are written by HR.
export const UI = {
  en: { questions: "Question", answered: "answered", submit: "Submit exam" },
  tl: { questions: "Tanong", answered: "nasagot", submit: "Isumite ang exam" },
} as const;

// Same seed, same order: an applicant's shuffle stays the same when the page reloads, but differs between applicants.
export function shuffleSeeded<T>(items: readonly T[], seed: string): T[] {
  let h = 1779033703 ^ seed.length; // xmur3 string hash -> mulberry32 generator
  for (let i = 0; i < seed.length; i++) { h = Math.imul(h ^ seed.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  let a = h >>> 0;
  const rand = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

export const KIND_LABEL = {
  KNOWLEDGE: "Position knowledge",
  PSYCHOLOGICAL: "Psychological",
  COMMITMENT: "Commitment to the corporation",
  CRITICAL_DECISION: "Critical Mindset & Decision Under Pressure",
} as const;
export type ExamKindKey = keyof typeof KIND_LABEL;
// The order an applicant takes the exams: corporate commitment first, then critical mindset under pressure, then psychological, then position knowledge.
export const EXAM_ORDER: Record<ExamKindKey, number> = {
  COMMITMENT: 0,
  CRITICAL_DECISION: 1,
  PSYCHOLOGICAL: 2,
  KNOWLEDGE: 3,
};

// Shown before the commitment exam. The applicant must tick the box; the time of the tick is saved with the attempt.
export const OATH = {
  en: {
    title: "My Recorded Commitment & Binding Oath to the Corporation",
    text: "I solemnly declare that every answer I select in this questionnaire is not merely an examination response, but my true, binding commitment and covenant to the corporation. I pledge to govern my conduct, decisions, and loyalties by these answers throughout my employment: to protect corporate assets, intellectual property, confidential records, and institutional well-being, and to prioritize enterprise integrity over personal convenience, panic, or compromise. I acknowledge that these answers are permanently recorded in my employee personnel file and will be referenced as my stated commitments throughout my tenure.",
    check: "I understand and swear that every answer I submit is my binding, recorded commitment and covenant to the corporation.",
    need: "Tick the box to take the oath and record your corporate commitment before starting.",
  },
  tl: {
    title: "Aking Nakatalang Pangako at Panunumpa sa Korporasyon",
    text: "Taimtim kong ipinapahayag na ang bawat sagot na aking pipiliin sa talatanungang ito ay hindi lamang basta sagot sa pagsusulit, kundi aking totoo at umiiral na pangako at tipan sa korporasyon. Nangangako akong pamahalaan ang aking pagkilos, desisyon, at katapatan ayon sa mga sagot na ito sa buong panahon ng aking pagtatrabaho: upang pangalagaan ang mga ari-arian ng kumpanya, kumpidensyal na impormasyon, at kapakanan ng institusyon, at unahin ang integridad ng korporasyon kaysa sa sariling kaginhawahan o takot. Kinikilala ko na ang mga sagot na ito ay permanenteng nakatala sa aking 201 file at susuriin bilang aking mga opisyal na pangako.",
    check: "Nauunawaan ko at sumusumpa ako na ang bawat sagot ko ay aking opisyal na nakatalang pangako at tipan sa korporasyon.",
    need: "Lagyan ng tsek ang kahon upang manumpa bago magsimula.",
  },
} as const;

export const parseOptions = (raw: unknown): ExamOption[] => {
  const r = OptionsSchema.safeParse(raw);
  return r.success ? r.data : [];
};

export function scoreExam(questions: Question[], answers: Answers) {
  let score = 0;
  let max = 0;
  const breakdown: Breakdown = {};
  for (const q of questions) {
    const top = Math.max(0, ...q.options.map((o) => o.points));
    const picked = q.options[answers[q.id]]?.points ?? 0; // unanswered or out-of-range counts as 0
    score += picked;
    max += top;
    if (q.trait) {
      const b = (breakdown[q.trait] ??= { score: 0, max: 0 });
      b.score += picked;
      b.max += top;
    }
  }
  return { score, max, pct: max > 0 ? Math.round((score / max) * 100) : 0, breakdown };
}

export const passed = (pct: number, passingPct: number | null) => passingPct == null || pct >= passingPct;

// Seconds left on a started attempt; <= 0 means time is up. Small grace for network lag.
export const GRACE_SECONDS = 30;
export const secondsLeft = (startedAt: Date, limitMin: number, now = new Date()) =>
  Math.round((startedAt.getTime() + limitMin * 60_000 - now.getTime()) / 1000);
export const timeIsUp = (startedAt: Date, limitMin: number, now = new Date()) => secondsLeft(startedAt, limitMin, now) < -GRACE_SECONDS;

// The positions HR starts with. "Add starter positions" skips any title that already exists.
export const STARTER_POSITIONS = [
  "Software Engineer: Front End",
  "Software Engineer: Back End",
  "Software Engineer: Full Stack",
  "Software Engineer: DevOps",
  "Safety Officer",
  "Office Staff",
  "Marketing Staff",
  "Human Resources Staff",
  "Field Helper",
  "Field Network Engineer",
  "Field Line Man",
  "Quality Officer",
  "Admin Staff",
  // Information technology company
  "Mobile App Developer",
  "QA Engineer (Software Tester)",
  "UI/UX Designer",
  "Data Analyst",
  "Database Administrator",
  "Cybersecurity Analyst",
  "IT Support Specialist",
  "Systems Administrator",
  "Cloud Engineer",
  "Business Analyst (IT)",
  "IT Project Manager",
  "Network Administrator",
] as const;
