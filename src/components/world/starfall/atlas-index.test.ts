import { describe, expect, it } from "vitest";
import type { Lesson, StarView } from "@/contracts/starfall";
import { atlasIndex, initialBrowser, matchingLessons, movePick, readPath } from "./atlas-index";

const a: Lesson = { id: "atlas:oxygen", realm: "Matter & light", title: "Atom", teaches: ["electrons"], needs: [], count: 4, url: "" };
const b = { ...a, id: "atlas:heat", title: "Energy" };
const c = { ...a, id: "atlas:read-only", title: "Appendix", count: 0 };
const progress = { wins: 1, solved: 2, attempts: 2, due: 0, interval: 1 };
const view: StarView = {
  profile: { skills: { keeper: progress, pier: progress }, syllabus: [b.id, a.id], xp: 200, relic: "reed" },
  revision: 4, due: ["keeper", "pier"], next: b.id, battle: null, now: 4,
};
const index = atlasIndex([a, b, c], view);
const scope = (scope: typeof initialBrowser.scope) => matchingLessons(index, { ...initialBrowser, scope }, [b.id, "pier", a.id]).map(item => item.id);

describe("The illustrated Atlas", () => {
  it("follows the chosen order and preserves due order independently of library order", () => {
    expect(index.realms[1].next).toBe(b);
    expect(scope("path")).toEqual([b.id, "pier", a.id]);
    expect(scope("due")).toEqual(["keeper", "pier"]);
    expect(index.realms[0].due).toBe(2);
  });
  it("matches story names, guides and underlying concepts, and respects subject filters", () => {
    const search = (query: string, subject = "") => matchingLessons(index, { ...initialBrowser, subject, query }, []);
    expect(search("kiln  ELECTRONS  atom")).toEqual([a]);
    expect(search("Barnaby window")).toContainEqual(expect.objectContaining({ id: "keeper" }));
    expect(search("atom", "Foundations")).toEqual([]);
  });
  it("opens a vault only after every playable lesson in the realm", () => {
    expect(index.realms[1].vault).toBeUndefined();
    const profile = { ...view.profile, skills: { [a.id]: progress, [b.id]: progress } };
    const opened = atlasIndex([a, b, c], { ...view, profile });
    expect(opened.realms[1]).toMatchObject({ vault: "realm:Matter & light", done: 2, total: 2, cleared: false });
    expect(opened.realms[0].vault).toBeUndefined();
  });
  it("imports only complete, current class codes and orders picks without mutating the stored syllabus", () => {
    const ids = readPath("starfall-v1\n" + a.id + "\nkeeper\npier  keeper", index)!;
    expect(ids).toEqual([a.id, "keeper", "pier"]);
    expect(movePick(ids, 2, 0)).toEqual(["pier", a.id, "keeper"]);
    expect(movePick(ids, 0, 1)).toEqual(["keeper", a.id, "pier"]);
    expect(ids).toEqual([a.id, "keeper", "pier"]);
    expect(movePick(ids, 0, -1)).toBe(ids);
    for (const code of ["starfall-v1", "unknown pier", "starfall-v1 pier __proto__", "starfall-v1 " + c.id,
      "starfall-v1 keeper atlas:retired", "starfall-v1" + " pier".repeat(501)]) expect(readPath(code, index)).toBeUndefined();
  });
});
