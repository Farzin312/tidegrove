import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { atlasLessons } from "@/domain/atlas-library";
import { CHAPTERS } from "@/contracts/starfall";
import { LETTERS } from "@/contracts/shore-tales";
import { SHORES } from "@/contracts/far-shores";
import { REALM_ARCS, type RealmArc } from "@/contracts/realm-arcs";

const NPCS = ["barnaby", "pip", "bramble", "sproutling"] as const;
const DIALOGUE = ["opening", "middle", "finale"] as const;
const PROSE = ["title", "opening", "middle", "finale", "outcome", "guardian", "question"] as const;

const realms = [...new Set(atlasLessons.map(lesson => lesson.realm))];
const arcs = Object.entries(REALM_ARCS) as Array<[string, RealmArc]>;
const sentences = (text: string) => text.trim().split(/(?<=[.!?][’”]?)\s+(?=[A-Z‘“])/);

describe("Asterweave realm arcs (src/contracts/realm-arcs.ts)", () => {
  it("covers exactly the 31 realms in the shipped atlas, keyed by their exact names", () => {
    expect(realms).toHaveLength(31);
    expect(Object.keys(REALM_ARCS).sort()).toEqual([...realms].sort());
    for (const realm of realms) expect(realm).toBe(realm.trim());
  });

  it("uses only known guides and art, and casts every guide", () => {
    for (const [, arc] of arcs) {
      expect(NPCS).toContain(arc.npc);
      expect(arc.art).toMatch(/^realms\/[a-z-]+$/);
      for (const path of [arc.art, arc.art.replace("realms/", "realms/index/")]) {
        const data = readFileSync("public/art/starfall/" + path + ".webp");
        expect(data.toString("ascii", 8, 12)).toBe("WEBP");
        if (path.includes("index/")) expect(data.length).toBeLessThan(45000);
      }
    }
    expect(new Set(arcs.map(([, arc]) => arc.art)).size).toBe(arcs.length);
    expect(new Set(arcs.map(([, arc]) => arc.npc))).toEqual(new Set(NPCS));
  });

  it("gives every realm a unique title, guardian, question and scene", () => {
    for (const field of PROSE) {
      const values = arcs.map(([, arc]) => arc[field].trim().toLowerCase());
      expect(new Set(values).size, field).toBe(arcs.length);
    }
    const existing = [
      ...CHAPTERS.map(item => item.title), ...LETTERS.map(item => item.title), ...SHORES.map(item => item.title),
    ].map(title => title.toLowerCase());
    const enemies = CHAPTERS.map(item => item.enemy.toLowerCase());
    for (const [realm, arc] of arcs) {
      expect(existing, realm).not.toContain(arc.title.toLowerCase());
      expect(enemies, realm).not.toContain(arc.guardian.toLowerCase());
    }
  });

  it("speaks each beat as one to three sentences of first-person guide dialogue", () => {
    for (const [realm, arc] of arcs) {
      for (const field of DIALOGUE) {
        const count = sentences(arc[field]).length;
        expect(count, `${realm} ${field}`).toBeGreaterThanOrEqual(1);
        expect(count, `${realm} ${field}`).toBeLessThanOrEqual(3);
        expect(arc[field], `${realm} ${field}`).toMatch(/\b(I|me|my|we|us|our|let’s)\b/i);
        expect(arc[field].length, `${realm} ${field}`).toBeLessThanOrEqual(360);
      }
    }
  });

  it("closes with a tiny outcome scene, a stag guardian and a journal question", () => {
    for (const [realm, arc] of arcs) {
      const count = sentences(arc.outcome).length;
      expect(count, realm).toBeGreaterThanOrEqual(2);
      expect(count, realm).toBeLessThanOrEqual(5);
      expect(arc.guardian, realm).toMatch(/^[A-Z][a-z]+ Stag$/);
      expect(arc.question.trim(), realm).toMatch(/\?$/);
      expect(arc.title.length, realm).toBeLessThanOrEqual(40);
    }
  });

  it("keeps the prose free of banned punctuation, framing and interface commands", () => {
    for (const [realm, arc] of arcs) {
      for (const field of PROSE) {
        const text = arc[field];
        expect(text, `${realm} ${field}`).not.toMatch(/[;:\u2013\u2014]/);
        expect(text, `${realm} ${field}`).not.toMatch(/(\bnot\b|n’t\b|\bnever\b)[^.!?]*\bbut\b/i);
        expect(text, `${realm} ${field}`).not.toMatch(/\b(click|tap|scroll|swipe|select|menu|hover)\b/i);
        expect(text, `${realm} ${field}`).not.toMatch(/\b(journey|unlock|little did|at the end of the day|stardust)\b/i);
        expect(text, `${realm} ${field}`).not.toMatch(/['"]/);
        expect(text, `${realm} ${field}`).toBe(text.trim());
      }
    }
  });
});
