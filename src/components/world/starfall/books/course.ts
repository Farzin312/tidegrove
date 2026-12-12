import { z } from "zod";
import { bookSchema, type Book } from "@/contracts/storybook";
import type { TeachingSection } from "./textbook";

export type Course = {
  source: string;
  sections: TeachingSection[];
  index: number;
  reviewed: Map<number, Book>;
  skipped: Set<number>;
  excerpts: Map<number, string>;
  restored: boolean;
  dirty: boolean;
};

export async function startCourse(sections: TeachingSection[]): Promise<Course> {
  if (!sections.length) throw new Error("No readable sections found.");
  const encoded = new TextEncoder().encode(JSON.stringify(sections));
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  const source = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  return { source, sections, index: 0, reviewed: new Map(), skipped: new Set(), excerpts: new Map(), restored: false, dirty: false };
}

export function selectedText(course: Course) {
  return course.excerpts.get(course.index) ?? (course.restored ? "" : course.sections[course.index].text);
}

export function priorLesson(course: Course) {
  for (let i = course.index - 1; i >= 0; i--) {
    const item = course.reviewed.get(i);
    if (item) return item;
  }
}

function advance(course: Course): Course {
  const total = course.sections.length;
  for (let offset = 1; offset < total; offset++) {
    const index = (course.index + offset) % total;
    if (!course.reviewed.has(index) && !course.skipped.has(index)) return { ...course, index };
  }
  return course;
}

export function keepLesson(course: Course, book: Book): Course {
  const reviewed = new Map(course.reviewed).set(course.index, bookSchema.parse(book));
  const skipped = new Set(course.skipped);
  skipped.delete(course.index);
  return advance({ ...course, reviewed, skipped, dirty: true });
}

export function toggleSkip(course: Course) {
  if (course.reviewed.has(course.index)) return course;
  const skipped = new Set(course.skipped);
  if (skipped.delete(course.index)) return { ...course, skipped, dirty: true };
  return advance({ ...course, skipped: skipped.add(course.index), dirty: true });
}

// The teacher reopens the original separately. Never serialize excerpts, prompts or class codes.
export function courseFile({ source, index, reviewed, skipped }: Course) {
  return JSON.stringify({ version: 1, source, index, skipped: Array.from(skipped), reviewed: Array.from(reviewed).sort(([a], [b]) => a - b) });
}

export function resumeCourse(course: Course, json: string): Course {
  const position = z.number().int().nonnegative().max(course.sections.length - 1);
  const data = z.object({
    version: z.literal(1), source: z.literal(course.source), index: position,
    skipped: z.array(position).max(course.sections.length),
    reviewed: z.array(z.tuple([position, bookSchema])).max(course.sections.length),
  }).strict().parse(JSON.parse(json));
  const reviewed = new Map(data.reviewed);
  const skipped = new Set(data.skipped);
  if (reviewed.size !== data.reviewed.length || skipped.size !== data.skipped.length ||
      data.skipped.some(index => reviewed.has(index))) throw new Error("Duplicate section.");
  return { ...course, reviewed, skipped, index: data.index, restored: true, dirty: false };
}
