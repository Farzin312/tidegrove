import { fitFocus, type EquippedFocus } from "@/contracts/focus-sets";
import { reviewPlan, reviewQueue } from "@/contracts/review-plan";
import { brassTile, clearPassage, enterRoom, passageQuestion, pickFruit, planPassage } from "./passages";
import { hasInstrument } from "./instrument-question";
import { assess, correction } from "./grade-turn";
import { prepareSet, setProblem, checkSet, type SetMemory } from "./practice-set";
export { assess } from "./grade-turn";
import { slipNote } from "./instrument-kit";
import { advanceWorks, recordWorks, worksQuestion } from "./ferry-works";
import { skiffChest, turnChest } from "./skiff-chest";
import { crownMap, treeGrowth } from "@/contracts/remembering-tree";
import { towardGoal } from "@/contracts/study-links";
import { ferryRoute, storyProgress } from "@/contracts/ferry-ledger";
import { hasTicket } from "@/contracts/lantern-pier";
import { randomInt } from "node:crypto";
import { storyFor } from "@/contracts/shore-tales";
import { realmMission } from "@/contracts/realm-mission";
import { shoreFor } from "@/contracts/far-shores";
import { beaconFor, traceDesign } from "@/contracts/workshop";
import {
  CHAPTERS, loadout, relicRequirement, starCommand, starsLit, turnSkill, weave,
  type Lesson, type Pace, type SetSize, type StarProfile, type StarView, type Trial,
} from "@/contracts/starfall";
import type { DbClient } from "@/storage/db";
import { DomainError } from "./base";
import { challengeLevel, learningTurn, recordAttempt, type TurnMemory, type Progress } from "./learning-turn";
import { atlasLessons } from "./atlas-library";
import type { StarQuestion } from "./star-questions";
import { buildFailure } from "./workshop";

interface SavedTrial extends Trial, TurnMemory {
  training?: SetMemory;
  solution: StarQuestion | null;
  independent: number;
  misses: number;
}

// Question history is private to the game. Only the prompt for the current turn reaches a player.
type Save = { profile: StarProfile; battle: SavedTrial | null; paused?: SavedTrial; recent?: TurnMemory["used"]; training?: Record<string, Progress> };
type Snapshot = { save: Save; revision: number };

export const library: Lesson[] = atlasLessons.map(item => ({
  ...item, id: "atlas:" + item.id,
}));
const lessons = new Map(library.map(item => [item.id, item]));
const story = CHAPTERS.map(chapter => String(chapter.id));
const path = [...story, ...library.filter(item => item.count > 0).map(item => item.id)];
const playable = new Set(path);
const day = 86_400_000;

function reject(message: string): never {
  throw new DomainError("INVALID_TURN", 409, message);
}

async function read(db: DbClient, userId: string): Promise<Snapshot> {
  const row = await db.queryOne<{ revision: number; save_json: string }>(
    "SELECT revision, save_json FROM starfall_profiles WHERE user_id = ?", [userId],
  );
  if (row) {
    const save = JSON.parse(row.save_json) as Save;
    const { profile } = save;
    profile.syllabus = (profile.syllabus ?? []).filter(id => playable.has(id));
    for (const skill of Object.values(profile.skills)) {
      if (skill.wins && skill.interval > 0) skill.bestInterval = Math.max(skill.bestInterval ?? 0, skill.interval);
    }
    // Older expeditions recorded the passage but did not retain its mechanism.
    if (!profile.chest && (profile.ferryWorks?.gears || profile.ferryWorks?.program)) {
      profile.chest = skiffChest({ route: profile.ferryWorks.gears ? "gears" : "program" });
    }
    return { revision: row.revision, save };
  }
  return { revision: 0, save: { profile: { xp: 0, relic: "reed", skills: {}, syllabus: [] }, battle: null } };
}

function present({ save, revision }: Snapshot, now: number): StarView {
  const { profile, battle } = save;
  const itinerary = profile.syllabus.length ? profile.syllabus : path;
  const delivery = !profile.syllabus.length ? ferryRoute(profile, library)?.goal : undefined;
  const destination = delivery?.id ?? itinerary.find(id => !profile.skills[id]?.wins) ?? null;
  const goal = !profile.syllabus.length && destination && lessons.get(destination);
  const next = goal ? towardGoal(goal, library, profile.skills).id : destination;
  const buildingToward = goal && goal.id !== next ? goal.id : undefined;
  const due = reviewQueue(profile, itinerary, now);
  if (!battle) return { revision, profile, battle, next, buildingToward, due, now };
  const publicBattle: Trial = {
    works: battle.works, passage: battle.passage, ticket: battle.ticket,
    pace: battle.pace, drill: battle.drill,
    guardian: battle.guardian,
    practice: battle.practice,
    thread: battle.thread,
    equipped: battle.equipped, familiar: battle.familiar ?? "sproutling",
    topic: battle.topic, title: battle.title, foe: battle.foe, enemy: battle.enemy,
    hp: battle.hp, vitality: battle.vitality, enemyHp: battle.enemyHp, maxEnemyHp: battle.maxEnemyHp,
    focus: battle.focus, intent: battle.intent, turn: battle.turn, timed: battle.timed,
    deadline: battle.deadline, question: battle.question, result: battle.result,
    status: battle.status, reward: battle.reward,
  };
  return { revision, profile, battle: publicBattle, next, buildingToward, due, now };
}

function pose(battle: SavedTrial, profile: StarProfile, now: number) {
  const recall = battle.guardian?.solved === 1 ? battle.guardian.recall : undefined;
  const lesson = lessons.get(recall?.topic ?? battle.topic);
  if (!playable.has(battle.topic)) reject("This edition has retired. Return to the codex.");
  const eclipse = battle.foe === "stag" && battle.enemyHp <= battle.maxEnemyHp / 2;
  const seed = randomInt(1, 2 ** 30);
  const id = turnSkill(battle);
  const skill = ((battle.works || battle.passage) && profile.worksSkills?.[id]) || profile.skills[id];
  const pace = challengeLevel(skill, battle.pace);
  // Returning to basics should keep rotating the foundation bank, even on a fixed pace.
  if (!battle.drill) battle.stayAtLevel = pace === "foundation";
  const question = battle.drill ? setProblem(battle, lesson, seed) : battle.passage ? passageQuestion(battle, lesson, pace, seed) : battle.works
    ? worksQuestion(battle.works, battle.solvedTurns ?? 0, pace, seed)
    : learningTurn(battle, lesson, battle.topic, battle.turn, pace, seed, !!recall);
  const choices = [...question.choices];
  for (let index = choices.length - 1; index > 0; index--) {
    const other = randomInt(index + 1);
    [choices[index], choices[other]] = [choices[other], choices[index]];
  }
  battle.solution = question;
  battle.question = { level: question.level, recall: recall?.title, prompt: question.prompt, choices, interaction: question.interaction };
  battle.intent = battle.foe === "wisp" ? 1 : battle.turn % 3 === 0 ? 5 : eclipse ? 3 : 2;
  battle.deadline = battle.timed ? now + (lesson ? 90_000 : 45_000) : null;
  battle.result = null;
}

function begin(save: Save, topic: string, timed: boolean, now: number, familiar: Trial["familiar"], equipped: Trial["equipped"], practice = false, pace: Pace = "adaptive", works = false, passage?: Trial["passage"], size?: SetSize): SavedTrial {
  const { profile } = save;
  if (!playable.has(topic)) reject("Choose a playable lesson.");
  const chapter = CHAPTERS.find(item => item.id === topic);
  const lesson = lessons.get(topic);
  const mission = lesson && realmMission(lesson, library, profile);
  const foe = chapter?.foe ?? mission!.foe;
  const recall = mission?.recall;
  const stats = loadout(profile, familiar, topic, 1, equipped);
  const vitality = stats.health;
  const enemyHp = foe === "stag" ? 18 : foe === "keeper" ? 12 : foe === "moth" ? 12 : 8;
  const revisitPier = topic === "keeper" && profile.skills.pier?.wins &&
    (!profile.syllabus.length || ["keeper", "pier"].every(id => profile.syllabus.includes(id)));
  const battle: SavedTrial = {
    // A direct Atlas visit before the related chapter should not reveal its side story.
    applied: !!lesson && !shoreFor(topic, profile.skills) && !storyFor(topic, profile),
    ticket: !practice && hasTicket(profile),
    guardian: topic === "keeper" ? {
      solved: 0, recall: revisitPier ? { topic: "pier", title: "The lantern count" } : undefined,
    } : mission?.foe === "stag" ? {
      solved: 0, recall: recall && { topic: recall.id, title: recall.title },
    } : undefined,
    practice: practice ? { solved: 0, target: 3 } : undefined,
    topic, title: chapter?.title ?? lesson!.title, foe,
    enemy: chapter?.enemy ?? mission!.enemy,
    hp: vitality, vitality, enemyHp, maxEnemyHp: enemyHp,
    familiar, equipped, focus: stats.focus,
    intent: 0, timed: !practice && timed, deadline: null, turn: 1, status: "playing",
    solution: null, question: null, result: null, reward: 0, independent: 0, misses: 0,
    pace,
  };
  if (size) prepareSet(battle, size, save.training?.[topic] ?? profile.skills[topic], save.paused);
  if (works) {
    battle.works = { room: 1, attempts: 0, assisted: false };
    battle.title = "The sunken ferry works";
    battle.enemy = "Gauge Wisp";
    battle.enemyHp = battle.maxEnemyHp = 2;
    if (battle.practice) battle.practice.target = 5;
  }
  if (passage) enterRoom(battle, passage);
  for (const id of [...(passage?.skills ?? [topic]), battle.guardian?.recall?.topic]) {
    if (id && save.recent?.[id]) (battle.used ??= {})[id] = save.recent[id];
  }
  pose(battle, profile, now);
  return battle;
}

function cast(profile: StarProfile, battle: SavedTrial, answer: string, spell: "bolt" | "ward" | "nova", now: number) {
  const solution = battle.solution;
  if (!solution || !battle.question) reject("This turn has already resolved.");
  const late = battle.deadline !== null && now >= battle.deadline;
  if (late) spell = "bolt";
  if (spell === "nova" && battle.focus < 2) reject("Nova needs two focus.");
  const value = answer.trim();
  const correct = !late && assess(solution, value);
  const guided = battle.question.hint !== undefined;
  const { interaction } = solution;
  const build = interaction?.kind === "gears" || interaction?.kind === "program";
  const advice = late || correct ? undefined : build ? buildFailure(interaction, solution.answer, value) ?? undefined
    : slipNote(solution, value) || undefined;
  const review = {
    prompt: solution.prompt, advice, answer: !correct && !build ? correction(solution) : undefined,
    explanation: solution.explanation,
  };
  if (battle.drill) {
    checkSet(battle, solution, correct, guided);
    battle.result = { review, correct, effect: correct ? "bolt" : "hurt", level: solution.level, damage: 0, taken: 0,
      trace: build ? traceDesign(interaction, value) : undefined, note: solution.explanation };
    battle.solution = battle.question = null;
    return;
  }
  const recall = battle.question.recall && battle.guardian?.recall;
  const skills = battle.works || battle.passage ? (profile.worksSkills ??= {}) : profile.skills;
  const skill = skills[turnSkill(battle)] ??= { attempts: 0, solved: 0, wins: 0, interval: 0, due: now };
  skill.attempts++;
  recordAttempt(skill, solution.level, correct, guided);
  if (battle.passage) {
    const run = battle.passage;
    run.attempts++;
    if (guided) run.assisted = true;
    if (correct && run.step < 3) run.readings.push(brassTile(solution));
    if (correct && run.step === 3) run.readings.push(Number(solution.answer));
  }
  if (battle.works) {
    battle.works.attempts++;
    if (guided) battle.works.assisted = true;
    if (correct && battle.works.room === 1) battle.works.lamps = Number(solution.answer);
    if (correct && battle.works.room === 2) battle.works.design = value;
  }
  if (correct) {
    battle.solvedTurns = (battle.solvedTurns ?? 0) + 1;
    if (!recall) battle.applied = true;
    skill.solved++;
    if (!guided && !recall) battle.independent++;
    if (battle.guardian) battle.guardian.solved = Math.min(3, battle.guardian.solved + 1);
    if (battle.practice) battle.practice.solved++;
    else battle.focus = spell === "nova" ? battle.focus - 2 : Math.min(3, battle.focus + 1);
  } else {
    if (!recall) battle.misses++;
    skill.due = now;
    skill.interval = 0;
  }
  const stats = loadout(profile, battle.familiar ?? "sproutling", battle.topic, battle.intent, battle.equipped);
  const link = correct && !battle.practice ? weave(battle.thread, spell) : null;
  battle.thread = correct && !battle.practice ? spell : undefined;
  const rescue = correct && !battle.practice && profile.relic === "compass" && spell === "ward" && battle.intent >= 5;
  const restored = Math.min(battle.vitality - battle.hp, (link?.heal ?? 0) + (rescue ? 2 : 0));
  battle.hp += restored;
  const power = stats[spell] + (link?.extra ?? 0);
  // Even a mastered relic needs two successful casts to break the circle.
  // Guardians keep one point for each outstanding solution, including the recall turn.
  const earlyRoom = (battle.works && battle.works.room < 3) || (battle.passage && battle.passage.step < 2);
  const stages = battle.guardian?.solved ?? (hasInstrument(battle.topic) ? battle.solvedTurns ?? 0 : undefined);
  const floor = earlyRoom ? 0 : stages !== undefined ? Math.max(0, 3 - stages) : battle.enemyHp === battle.maxEnemyHp ? 1 : 0;
  // The third seal releases the Bellkeeper even when all three casts were protective.
  const released = (battle.foe === "keeper" || !!battle.passage) && battle.guardian?.solved === 3;
  const damage = correct && !battle.practice ? released ? battle.enemyHp : Math.min(power, battle.enemyHp - floor) : 0;
  battle.enemyHp -= damage;
  const protectedTurn = !correct && !!battle.ticket;
  if (protectedTurn) battle.ticket = false;
  const incoming = Math.max(0, battle.intent - stats.armor) + (correct || protectedTurn ? 0 : 2);
  const taken = battle.practice || battle.enemyHp === 0 || (spell === "ward" && correct) ? 0 : Math.min(battle.hp, incoming);
  battle.hp -= taken;
  const lead = late ? "Time ran out." : build ? correct ? "Design validated." : "Test failed."
    : battle.practice ? "" : correct ? "True cast." : "The spell slipped.";
  const event = [late ? lead : link?.name, protectedTurn ? "Nell’s ticket absorbed the extra 2 damage." : "",
    rescue ? "Nell’s compass glows." : "", restored ? "Restored " + restored + " HP." : ""].filter(Boolean).join(" ");
  battle.result = {
    protected: protectedTurn,
    level: solution.level,
    recalledTopic: recall ? recall.topic : undefined,
    correct, damage, taken, effect: correct ? spell : "hurt",
    trace: build && !late ? traceDesign(interaction, value) : undefined,
    weave: link?.name,
    review: { ...review, event },
    note: [event || lead, advice, review.answer && "Answer: " + review.answer + ".", solution.explanation].filter(Boolean).join(" "),
  };
  battle.deadline = null;
  battle.solution = null;
  battle.question = null;
  if (battle.hp === 0) { battle.status = "lost"; return; }
  if (battle.works && battle.works.room < 3) return;
  if (battle.passage && (battle.passage.step < 4 || !correct)) return;
  if (battle.practice ? battle.practice.solved < battle.practice.target : battle.enemyHp > 0) return;
  battle.status = "won";
  if (battle.works) {
    recordWorks(profile, battle.works, now);
    profile.chest ??= skiffChest(battle.works);
    return;
  }
  if (battle.passage) return clearPassage(profile, battle.passage, now);
  if (build) profile.designs = { ...profile.designs, [interaction.kind]: value };
  const independentWin = battle.independent >= 2 && battle.misses === 0;
  const { bonus, scheduled, nextInterval } = reviewPlan(profile, battle.topic, now);
  battle.reward = !skill.wins || independentWin ? bonus : 0;
  profile.xp += battle.reward;
  if (!skill.wins) skill.firstWinAt = now;
  skill.lastWinAt = now;
  skill.wins++;
  if (independentWin && skill.due <= now) {
    const firstOrReview = !skill.bestInterval || scheduled;
    skill.interval = nextInterval;
    if (scheduled) skill.lastReviewAt = now;
    if (skill.interval >= 2 && (skill.bestInterval ?? 0) < 2) skill.firstBloomAt = now;
    skill.bestInterval = Math.max(skill.bestInterval ?? 0, skill.interval);
    if (firstOrReview) {
      const pet = battle.familiar ?? "sproutling";
      const bonds = profile.bonds ??= {};
      bonds[pet] = (bonds[pet] ?? 0) + 1;
    }
    skill.due = now + day * skill.interval;
  }
  // A miss already brought the review forward. Taking a clue alone never erases a clean interval.
}

export async function starfall(db: DbClient, userId: string, raw?: unknown, now = Date.now(), familiar: Trial["familiar"] = "sproutling", tool?: EquippedFocus["tool"]): Promise<StarView> {
  const snapshot = await read(db, userId);
  if (raw === undefined) return present(snapshot, now);
  const command = starCommand.parse(raw);
  const { save, revision } = snapshot;
  const { battle, profile } = save;
  if (revision !== command.revision) reject("The expedition has moved on. Reload the journal.");
  if (save.paused && !["leave", "next", "hint", "check", "start", "harvest", "share", "review"].includes(command.action)) {
    reject("Resume your saved quest before changing the adventure.");
  }
  const equipped = tool ? fitFocus(tool, profile, library) : undefined;
  switch (command.action) {
    case "review": {
      if (!playable.has(command.topic)) reject("Choose a playable lesson.");
      if (command.preference === "adaptive") {
        delete profile.reviewPreferences?.[command.topic];
        if (!Object.keys(profile.reviewPreferences ?? {}).length) delete profile.reviewPreferences;
      } else {
        (profile.reviewPreferences ??= {})[command.topic] = command.preference;
      }
      break;
    }
    case "harvest":
    case "share":
      pickFruit(profile, command, now);
      break;
    case "explore": {
      if (battle?.status === "playing") reject("Finish or leave the current encounter first.");
      const run = planPassage(profile, library, command);
      save.battle = begin(save, run.skills[0], false, now, familiar, equipped, command.practice, command.pace, false, run);
      break;
    }
    case "dial":
    case "chest":
      if (battle) reject("Return to Dungeons to examine the chest.");
      turnChest(profile, command);
      break;
    case "decide":
      if (command.topic === "crossing") {
        if (battle?.status === "playing" || storyProgress(profile) !== CHAPTERS.length) reject("Bring the first ferry home before choosing a delivery.");
        if (profile.choices?.crossing !== undefined) reject("The first delivery is already in the ledger.");
      } else if (command.topic === "keeper") {
        if (battle || !profile.skills.pier?.wins) reject("Read the ferry ledger before answering Barnaby.");
      } else if (battle?.status === "playing" || !shoreFor(command.topic, profile.skills) || !profile.skills[command.topic]?.wins) {
        reject("Finish this shore’s trial before choosing.");
      }
      profile.choices = { ...profile.choices, [command.topic]: command.choice };
      break;
    case "plan":
      if (battle?.status === "playing") reject("Finish or leave this encounter before changing paths.");
      if (command.topics.some(id => !playable.has(id))) reject("This path contains an unknown trial.");
      profile.syllabus = [...new Set(command.topics)];
      break;
    case "leave":
      save.battle = save.paused ?? null;
      // Remember the examples seen during a break when the original trial resumes.
      if (save.battle && battle?.drill && save.recent?.[battle.topic]) {
        (save.battle.used ??= {})[battle.topic] = save.recent[battle.topic];
      }
      delete save.paused;
      break;
    case "equip":
      if (battle?.status === "playing" || relicRequirement(profile, command.relic)) reject("Relic not available.");
      profile.relic = command.relic;
      break;
    case "descend":
      if (!hasTicket(profile)) reject("Earn Nell’s ticket at Lantern Pier first.");
      if (battle?.status === "playing") reject("Finish or leave the current encounter first.");
      save.battle = begin(save, "pier", false, now, familiar, equipped, command.practice, command.pace, true);
      break;
    case "start": {
      if (command.pause) {
        if (!battle || battle.status !== "playing" || battle.drill || !command.setSize || battle.timed || save.paused) {
          reject("You can pause one untimed quest for extra practice.");
        }
        save.paused = battle;
      } else if (battle?.status === "playing" || (save.paused && !command.setSize)) reject("Finish or leave the current encounter first.");
      if (command.setSize && (!command.practice || command.timed)) reject("Extra practice needs a quiet, untimed session.");
      const pace = command.pace ?? reviewPlan(profile, command.topic, now).pace;
      save.battle = begin(save, command.topic, command.timed, now, familiar, equipped, command.practice, pace, false, undefined, command.setSize);
      break;
    }
    default:
      if (!battle || battle.status !== "playing") reject("No active encounter.");
      if (command.action === "cast" || command.action === "check") {
        if (!!battle.practice !== (command.action === "check")) reject("This action belongs to a different mode.");
        cast(profile, battle, command.answer, command.action === "check" ? "bolt" : command.spell, now);
      }
      if (command.action === "hint") {
        if (!battle.question || !battle.solution || battle.question.hint !== undefined) reject("No further clues.");
        battle.question.hint = battle.solution.hint;
      }
      if (command.action === "next") {
        if (!battle.result) reject(battle.practice ? "Check your answer first." : "Cast a spell first.");
        advanceWorks(battle, command.route);
        if (battle.passage && battle.result.correct) {
          battle.passage.step++;
          enterRoom(battle, battle.passage);
        }
        if (command.pace) battle.pace = command.pace;
        battle.turn++;
        pose(battle, profile, now);
      }
  }
  if (save.battle?.training) (save.training ??= {})[save.battle.topic] = save.battle.training.progress;
  if (save.battle?.used && save.battle.question) {
    for (const [id, indices] of Object.entries(save.battle.used)) {
      if (indices?.length) (save.recent ??= {})[id] = indices.slice(-Math.max(3, (lessons.get(id)?.count ?? 1) - 1));
    }
  }
  const json = JSON.stringify(save);
  const write = revision === 0
    ? await db.execute("INSERT INTO starfall_profiles (user_id, revision, save_json) VALUES (?, 1, ?) ON CONFLICT(user_id) DO NOTHING", [userId, json])
    : await db.execute("UPDATE starfall_profiles SET revision = revision + 1, save_json = ? WHERE user_id = ? AND revision = ?", [json, userId, revision]);
  if (write.changes !== 1) reject("Another tab changed this encounter. Reload the journal.");
  return present({ save, revision: revision + 1 }, now);
}

/** Only lesson identifiers leave this boundary. A spoken set never receives live trial data. */
export async function studyPath(db: DbClient, userId: string) {
  return (await read(db, userId)).save.profile.syllabus;
}

export async function studyBrief(db: DbClient, userId: string, includeScene = false) {
  const { profile, due, next, battle } = await starfall(db, userId);
  const title = (id: string) => CHAPTERS.find(item => item.id === id)?.skill ?? lessons.get(id)?.title;
  const target = due[0] ?? next;
  const recent = target ? profile.skills[target]?.recent ?? [] : [];
  const missed = recent.filter(result => result === "miss").length;
  const quest = next && lessons.get(next);
  const objectivePage = battle || next ? "story" : profile.syllabus.length ? "atlas" : "tree";
  const scaffold = target ? CHAPTERS.find(item => item.id === target)?.lesson : null;
  return {
    ...(includeScene ? {
      beacon: {
        ...beaconFor(profile.designs),
        tree: treeGrowth(profile), crown: crownMap(profile),
        skiff: { wheel: !!profile.ferryWorks?.gears, relay: !!profile.ferryWorks?.program },
      },
      objectivePage,
      objective: battle?.title ?? (next === "pier" ? "Lantern Pier" : CHAPTERS.find(item => item.id === next)?.title)
        ?? (quest ? quest.title : profile.syllabus.length ? "Path complete" : "Remembering Tree"),
      resume: !battle ? "" : battle.status !== "playing" ? "View results" : battle.practice ? "Resume practice" : "Resume battle",
    } : {}),
    victories: starsLit(profile), storyLights: CHAPTERS.filter(item => profile.skills[item.id]?.wins).length,
    reviewsDue: due.length, practiceTopic: target ?? null, nextSkill: target ? title(target) : null,
    recent: { attempts: recent.length, misses: missed, guided: recent.filter(result => result === "guided").length },
    guide: next ? shoreFor(next, profile.skills)?.npc ?? storyFor(next, profile)?.npc ??
      (quest ? realmMission(quest, library, profile).arc.npc : null) : null,
    suggestion: recent.at(-1) === "miss" ? scaffold ?? "Revisit the lesson, predict one outcome and explain why before trying the trial again."
      : recent.at(-1) === "guided" ? "Cover the hint. What was the first step you needed it for? Try that step from memory."
      : due.length ? "Try a fresh example from memory before revisiting the trial."
      : next ? "Open Learn first and predict the next step. Then close it and try the quest in your own way." : "Where could you use this outside the island?",
    destination: objectivePage === "story" ? "/world#starfall" : "/world#starfall/" + objectivePage,
  };
}
