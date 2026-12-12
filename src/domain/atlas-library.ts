import rawAtlasData from "./atlas-data.json";
import { LEVELS, type Difficulty, type Interaction, type LessonGuide } from "@/contracts/starfall";

export interface AtlasLesson {
  id: string;
  teaches: string[];
  needs: string[];
  title: string;
  realm: string;
  url: string;
  count: number;
}

export interface AtlasQuestion {
  level: Difficulty;
  interaction?: Interaction;
  prompt: string;
  choices: string[];
  answer: string;
  explanation: string;
  hint: string;
}

export interface AtlasExclusions {
  primaryInteractiveChallenges: number;
  ungradableBankKinds: Record<string, number>;
  simulatorDependentBankItems: number;
  ambiguousNumericItems: Record<string, number>;
  malformedOrDuplicateChoiceItems: number;
  hazardousItems: number;
  hazardousLessons: number;
}

export interface AtlasProvenance {
  exporterVersion: string;
  sourceRepo: string;
  sourceCommit: string;
  releaseId: string;
  origin: string;
  reviewedDossiers: number;
  verifiedFoundational: number;
  totalSourceLessons: number;
  totalExportedLessons: number;
  totalExportedQuestions: number;
  countsByKind: Record<string, number>;
  exclusions: AtlasExclusions;
  contentSha256: string;
}

type QuestionTuple = [
  prompt: string,
  choices: string[],
  answer: string,
  explanation: string,
  hint: string,
  level: Difficulty,
  interaction?: Interaction,
];

interface RawAtlasBundle {
  guides: Record<string, LessonGuide>;
  provenance: AtlasProvenance;
  lessons: AtlasLesson[];
  questions: Record<string, QuestionTuple[]>;
}

const bundle = rawAtlasData as unknown as RawAtlasBundle;

export function atlasGuide(id: string) {
  return Object.hasOwn(bundle.guides, id) ? structuredClone(bundle.guides[id]) : null;
}

/** Provenance and exclusion summary for the shipped Learning Atlas snapshot. */
export const atlasProvenance: Readonly<AtlasProvenance> = Object.freeze({
  ...bundle.provenance,
  countsByKind: Object.freeze({ ...bundle.provenance.countsByKind }),
  exclusions: Object.freeze({
    ...bundle.provenance.exclusions,
    ungradableBankKinds: Object.freeze({ ...bundle.provenance.exclusions.ungradableBankKinds }),
    ambiguousNumericItems: Object.freeze({ ...bundle.provenance.exclusions.ambiguousNumericItems }),
  }),
});

/**
 * Shipped Learning Atlas lessons with canonical URLs and gradable question counts.
 * Generated offline via `scripts/export-atlas.mjs` with zero runtime dependency on
 * any sibling repository and zero private user state.
 */
export const atlasLessons: AtlasLesson[] = bundle.lessons.map((lesson) => ({
  id: lesson.id,
  needs: lesson.needs.slice(),
  teaches: lesson.teaches.slice(),
  title: lesson.title,
  realm: lesson.realm,
  url: lesson.url,
  count: lesson.count,
}));

const questionsByLessonId = new Map<string, readonly QuestionTuple[]>();
for (const lesson of bundle.lessons) {
  const list = bundle.questions[lesson.id];
  if (Array.isArray(list) && list.length > 0) {
    questionsByLessonId.set(lesson.id, list);
  }
}

/**
 * Deterministically returns one gradable question for a Learning Atlas lesson.
 * Wraps nonnegative indices modulo the lesson's question count, and returns a
 * fresh copy so caller mutations cannot affect shared module data.
 */
export function atlasQuestion(
  id: string,
  index: number,
): AtlasQuestion {
  const questions = questionsByLessonId.get(id);
  if (!questions || questions.length === 0) {
    throw new Error(`Unknown Learning Atlas lesson: ${id}`);
  }
  if (!Number.isFinite(index)) {
    throw new RangeError(`Atlas question index must be a finite number (received ${String(index)})`);
  }
  const count = questions.length;
  const intIndex = Math.trunc(index);
  const wrapped = ((intIndex % count) + count) % count;
  const [prompt, choices, answer, explanation, hint, level, interaction] = questions[wrapped];
  return {
    level,
    ...(interaction ? { interaction: structuredClone(interaction) } : {}),
    prompt,
    choices: [...choices],
    answer,
    explanation,
    hint,
  };
}

/** Prefer a fresh example at the requested difficulty, widening only when that band runs out. */
export function atlasChallenge(id: string, level: Difficulty, seed: number, recent: number[], stayAtLevel = false, skip: string[] = []) {
  const rows = questionsByLessonId.get(id);
  if (!rows?.length) throw new RangeError("Unknown lesson");
  const indices = rows.map((_, index) => index);
  const distance = (index: number) => Math.abs(LEVELS.indexOf(rows[index][5]) - LEVELS.indexOf(level));
  if (stayAtLevel) {
    // Even a band with just one example must leave room for another problem between repeats.
    const fresh = indices.filter(index => !skip.includes(rows[index][0]));
    const allowed = fresh.length ? fresh : indices;
    const eligible = allowed.length > 1 ? allowed.filter(index => index !== recent.at(-1)) : allowed;
    const nearest = Math.min(...eligible.map(distance));
    const pool = eligible.filter(index => distance(index) === nearest);
    // A small level can run out during a long practice set. Recycle least recently seen first.
    const oldest = Math.min(...pool.map(index => recent.lastIndexOf(index)));
    const available = pool.filter(index => recent.lastIndexOf(index) === oldest);
    const index = available[Math.abs(seed) % available.length];
    return { index, question: atlasQuestion(id, index) };
  }
  // A miss can extend a trial beyond an entire bank. Rotate the oldest item back in first.
  const excluded = new Set(recent.slice(-Math.max(1, rows.length - 1)));
  const fresh = indices.filter(index => !excluded.has(index));
  const nearest = Math.min(...fresh.map(distance));
  const candidates = fresh.filter(index => distance(index) === nearest);
  const index = candidates[Math.abs(seed) % candidates.length] ?? 0;
  return { index, question: atlasQuestion(id, index) };
}
