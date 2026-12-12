import { atlasQuest } from "@/contracts/atlas-quests";
import { REALM_ARCS } from "@/contracts/realm-arcs";
import { CHAPTERS, type Lesson, type StarView } from "@/contracts/starfall";

export const foundations = "Foundations";
const basics: Lesson[] = CHAPTERS.map(item => ({
  id: item.id, title: item.skill, realm: foundations, url: "", count: 1, needs: [], teaches: [],
}));

export type AtlasBrowser = {
  subject: string;
  query: string;
  scope: "browse" | "lessons" | "due" | "path" | "vaults";
  editing: boolean;
  draft?: string[];
  limit: number;
};
export const initialBrowser: AtlasBrowser = { subject: "", query: "", scope: "browse", editing: false, limit: 24 };

export function atlasIndex(library: Lesson[], view: StarView) {
  const all = [...basics, ...library];
  const byId = new Map(all.map(item => [item.id, item]));
  const groups = new Map<string, Lesson[]>();
  const text = new Map<string, string>();
  const due = new Set(view.due);
  for (const item of all) {
    const group = groups.get(item.realm) ?? [];
    group.push(item);
    groups.set(item.realm, group);
    const story = CHAPTERS.find(chapter => chapter.id === item.id);
    const arc = REALM_ARCS[item.realm];
    text.set(item.id, [
      item.realm, item.title, ...item.needs, ...item.teaches, story?.title, story?.npc,
      arc?.title, arc?.guardian, arc?.npc, atlasQuest(item.id)?.task,
    ].join(" ").toLowerCase());
  }
  const won = (item: Lesson) => !!view.profile.skills[item.id]?.wins;
  const realms = Array.from(groups, ([name, items]) => {
    const arc = REALM_ARCS[name];
    const playable = items.filter(item => item.count > 0);
    const done = playable.filter(won).length;
    const completed = !!done && done === playable.length;
    const vault = arc && completed ? "realm:" + name : undefined;
    const allowed = view.profile.syllabus.map(id => byId.get(id)).find(item => item?.realm === name && !won(item));
    const next = allowed ?? playable.find(item => item.id === view.next) ?? playable.find(item => !won(item)) ?? playable.find(item => due.has(item.id)) ?? items[0];
    return {
      name, items, next, title: arc?.title ?? "The first crossing", art: arc?.art ?? "pier",
      done, total: playable.length, vault, cleared: !!vault && !!view.profile.passages?.[vault]?.clears,
      due: playable.filter(item => due.has(item.id)).length,
    };
  });
  return { all, byId, realms, due, text, done: all.filter(won).length, total: all.filter(item => item.count).length };
}
export type AtlasIndex = ReturnType<typeof atlasIndex>;

export function matchingLessons(index: AtlasIndex, state: AtlasBrowser, selected: string[]) {
  const ids = state.scope === "path" ? selected : state.scope === "due" ? [...index.due] : null;
  const ordered = ids ? ids.flatMap(id => index.byId.get(id) ?? []) : index.all;
  const query = state.query.toLowerCase().trim().split(/\s+/);
  return ordered.filter(item => (!state.subject || item.realm === state.subject)
    && query.every(word => index.text.get(item.id)?.includes(word)));
}

/** Class codes contain only public topic ids. Reject the whole import if any lesson has retired. */
export function readPath(code: string, index: AtlasIndex) {
  const [header, ...ids] = code.trim().split(/\s+/);
  if (header !== "starfall-v1" || !ids.length || ids.length > 500 || ids.some(id => !index.byId.get(id)?.count)) return;
  return [...new Set(ids)];
}

export function movePick(ids: string[], from: number, to: number) {
  if (from < 0 || to < 0 || from >= ids.length || to >= ids.length || from === to) return ids;
  const updated = ids.slice();
  updated.splice(to, 0, ...updated.splice(from, 1));
  return updated;
}
