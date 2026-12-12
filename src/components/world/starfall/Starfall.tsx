"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHAPTERS, starsLit, type Lesson, type Pace, type StarAction, type StarView } from "@/contracts/starfall";
import type { WayfarerProfile } from "@/contracts/avatar";
import type { IdeaSummaryView } from "@/contracts/types";
import { ORIGINS } from "@/contracts/origins";
import { SHORES, shoreFor } from "@/contracts/far-shores";
import { NightSchool, FirstClue, ShoreChoice } from "./NightSchool";
import { FerryLedger } from "./FerryLedger";
import { LETTERS, storyFor } from "@/contracts/shore-tales";
import { GARDEN_REFRESH_EVENT, useGardenShell } from "@/components/shell/GardenShell";
import { sanctuaryApi } from "../SanctuaryModals";
import { atlasQuest } from "@/contracts/atlas-quests";
import { completeCanopy } from "@/contracts/remembering-tree";
import { realmMission } from "@/contracts/realm-mission";
import { Foundations } from "./Foundations";
import { studyLinks, towardGoal } from "@/contracts/study-links";
import { StoryPlate, StorySignature } from "./StoryPlate";
import type { GearActions } from "./FocusShelf";
import { Reliquary } from "./Reliquary";
import { Connections } from "./Connections";
import { pierEnding, type SpokenSummary } from "@/contracts/lantern-pier";
import { AwayPractice, LedgerChoice, PierRoute } from "./PierStory";
import { PierMusic } from "./PierMusic";
import { PierBadges } from "./PierBadges";
import { reviewPlan } from "@/contracts/review-plan";
import { ReviewPlan } from "./ReviewPlan";
import { Passages } from "./Passages";
import { RootCottage } from "./RootCottage";
import { AdventureMenu, pages, type Page } from "./AdventureMenu";
import { RememberingTree } from "./RememberingTree";
import { deskFromHash, DeskLink, useDesk } from "./desk/DeskLink";
import { ExtraPractice } from "./PracticeSet";
import { ChapterNotes, FieldNotes } from "./FieldNotes";
import type { WalkOptions } from "./LessonWalk";
import { rememberLesson } from "./teaching";
import { Discoveries } from "./Discoveries";
import { Codex } from "./Codex";
import { initialBrowser } from "./atlas-index";
import { Familiar, Portrait } from "./Familiar";
import { TrialPanel } from "./TrialPanel";

const StoryStudio = dynamic(() => import("./books/StoryStudio").then(module => module.StoryStudio), {
  ssr: false, loading: () => <p role="status">Opening the studio…</p>,
});

const StudyDesk = dynamic(() => import("./desk/StudyDesk").then(module => module.StudyDesk), {
  ssr: false, loading: () => <p className="sf-loading" role="status">Opening the study desk…</p>,
});

const DuelHall = dynamic(() => import("../duel/DuelHall").then(module => module.DuelHall), {
  ssr: false, loading: () => <p role="status">Lighting the arena…</p>,
});

const Together = dynamic(() => import("../expedition/Together").then(module => module.Together), {
  ssr: false, loading: () => <p role="status">Setting the table…</p>,
});
function pageFromHash(hash = window.location.hash): Page {
  if (deskFromHash(hash)) return "Atlas";
  return pages.find(item => hash === "#starfall/" + item.toLowerCase()) ?? "Story";
}

interface StarProps {
  wayfarer: WayfarerProfile;
  carry: GearActions["carry"];
  canUseAstrolabe: boolean;
  questGiver?: string;
  treeFocus?: import("@/contracts/remembering-tree").TreeFocus;
  ideas: IdeaSummaryView[];
  onChime: (won: boolean) => void;
  onClose: () => void;
  onPier?: () => void;
  onStudio: (tab: "origin" | "gear") => void;
}

export function Starfall({ wayfarer, canUseAstrolabe, carry, questGiver, treeFocus, ideas, onClose, onChime, onStudio, onPier }: StarProps) {
  const { openGardener } = useGardenShell();
  const talk = (prompt: string) => {
    onClose();
    openGardener({ prompt, autoSend: true, focusedIdeaId: null });
  };
  const dialog = useRef<HTMLDialogElement>(null);
  const canLeaveStudio = useCallback(() => !dialog.current?.querySelector('.book-studio[data-unsaved="true"]') ||
    window.confirm("Leave Story studio? Unfinished edits and course changes you haven’t downloaded will be lost."), []);
  const leaveAdventure = () => { if (canLeaveStudio()) onClose(); };
  const begin = useRef<HTMLButtonElement>(null);
  const [view, setView] = useState<StarView>();
  const [spoken, setSpoken] = useState<SpokenSummary>();
  const [library, setLibrary] = useState<Lesson[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [page, setPage] = useState<Page>(pageFromHash);
  const [branch, setBranch] = useState(treeFocus);
  useEffect(() => {
    let ticket = 0;
    const refresh = () => {
      if (document.hidden) return;
      const version = ++ticket;
      void sanctuaryApi<SpokenSummary>("/api/starfall?spoken=1").then(next => {
        if (version === ticket) setSpoken(next);
      }).catch(() => { /* Keep the saved summary until the next refresh. */ });
    };
    window.addEventListener(GARDEN_REFRESH_EVENT, refresh);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      ticket++;
      window.removeEventListener(GARDEN_REFRESH_EVENT, refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  const [duelMood, setDuelMood] = useState<"calm" | "battle" | "return">("calm");
  const [teamMood, setTeamMood] = useState<"calm" | "study" | "battle" | "return">("calm");
  const [atlas, setAtlas] = useState(initialBrowser);
  const [entrance, setEntrance] = useState<string>();
  const [topic, setTopic] = useState("");
  const [override, setOverride] = useState<{ topic: string; pace: Pace }>();
  const [stretch, setStretch] = useState("");
  const [timed, setTimed] = useState(false);
  const [offset, setOffset] = useState(0);
  const load = useCallback(async () => {
    setError("");
    setBusy(true);
    try {
      const data = await sanctuaryApi<{ view: StarView; library: Lesson[]; spoken: SpokenSummary }>("/api/starfall");
      setSpoken(data.spoken);
      setLibrary(data.library);
      setOverride(undefined);
      setView(data.view);
      setOffset(data.view.now - Date.now());
      const local = CHAPTERS.filter(chapter => chapter.npc === questGiver);
      const destination = data.library.find(item => item.id === data.view.next);
      const guided = destination && questGiver && (shoreFor(destination.id, data.view.profile.skills)?.npc ??
        storyFor(destination.id, data.view.profile)?.npc ?? realmMission(destination, data.library, data.view.profile).arc.npc) === questGiver;
      const first = guided ? destination : local.find(chapter => chapter.id === data.view.next) ??
        local.find(chapter => !data.view.profile.skills[chapter.id]?.wins) ?? local[0];

      setTopic(data.view.battle?.topic ?? first?.id ?? data.view.next ?? data.view.due[0] ?? data.view.profile.syllabus.at(-1) ?? "pier");
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Journal unavailable.");
      return false;
    } finally {
      setBusy(false);
    }
  }, [questGiver]);

  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    void load();
    return () => node.close();
  }, [load]);

  const act = async (action: StarAction) => {
    if (busy || !view) return false;
    setBusy(true);
    setError("");
    try {
      const updated = await sanctuaryApi<StarView>("/api/starfall", { ...action, revision: view.revision });
      setOffset(updated.now - Date.now());
      setView(updated);
      if ((action.action === "chest" && updated.profile.chest?.opened) || action.action === "harvest" || action.action === "share") onChime(true);
      if (action.action === "start" || action.action === "explore" || action.action === "descend") setPage("Story");
      if (updated.battle && updated.battle.topic !== view.battle?.topic) setTopic(updated.battle.topic);
      if (["start", "leave", "plan", "review"].includes(action.action)) setOverride(undefined);
      if ((action.action === "cast" || action.action === "check") && updated.battle?.result?.correct) onChime(updated.battle.status === "won");
      if (action.action === "plan" || action.action === "leave") {
        if (updated.battle) { setTopic(updated.battle.topic); setPage("Story"); return true; }
        const inDungeon = !!(view.battle?.works || view.battle?.passage);
        if (inDungeon) setEntrance(view.battle?.passage?.id);
        if (action.action === "plan") setAtlas(initialBrowser);
        const finishedPath = action.action === "plan" && !updated.next;
        setPage(inDungeon ? "Dungeons" : finishedPath ? updated.profile.syllabus.length ? "Atlas" : "Tree" : "Story");
        setTopic(action.action === "leave" && !inDungeon && (view.battle?.drill || view.battle?.status !== "won" || shoreFor(view.battle.topic, updated.profile.skills))
          ? view.battle?.topic ?? topic : updated.next ?? updated.due[0] ?? updated.profile.syllabus.at(-1) ?? topic);
      }
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The journal could not save this turn.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const profile = view?.profile;
  const desk = useDesk(page === "Atlas" || page === "Tree" || (page === "Story" && topic.startsWith("atlas:")));
  // Resolve the page and desk from the same event before either can rewrite the URL.
  const syncDesk = desk.sync;
  useEffect(() => {
    const sync = (event: HashChangeEvent) => {
      const hash = new URL(event.newURL).hash;
      if (!/^#starfall(?:\/|$)/.test(hash)) return;
      if (pageFromHash(hash) !== "Books" && !canLeaveStudio()) {
        window.history.replaceState(window.history.state, "", "#starfall/books");
        return;
      }
      syncDesk(hash);
      setBranch(undefined);
      setPage(pageFromHash(hash));
    };
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, [syncDesk, canLeaveStudio]);
  useEffect(() => { if (!desk.id) setStretch(""); }, [desk.id]);
  const exercise = library.find(item => item.id === desk.id);
  const battle = page === "Story" && !desk.id ? view?.battle : null;
  const links = useMemo(() => studyLinks(topic, library), [topic, library]);
  const chapter = CHAPTERS.find(item => item.id === topic);
  const lesson = library.find(item => item.id === topic);
  const quest = atlasQuest(topic);
  const mission = lesson && profile && realmMission(lesson, library, profile);
  const skill = profile?.skills[topic];
  const plan = view && reviewPlan(view.profile, topic, view.now);
  const pace = override?.topic === topic ? override.pace : plan?.pace ?? "adaptive";
  const setPace = (value: Pace) => setOverride({ topic, pace: value });
  const choose = (id: string) => {
    const current = view?.battle;
    setBranch(undefined);
    setOverride(undefined);
    if (current) {
      if (current.status !== "playing" && !current.drill?.resume) {
        void act({ action: "leave" }).then(ok => { if (ok) { setTopic(id); setPage("Story"); } });
        return;
      }
      setTopic(current.topic);
    } else setTopic(id);
    dialog.current?.scrollTo(0, 0);
    setPage("Story");
  };
  async function findPear() {
    const fruit = battle?.passage?.id ?? (battle?.works?.route && "works:" + battle.works.route);
    const lesson = battle?.passage?.skills[0] ?? "pier";
    if (!fruit || !await act({ action: "leave" })) return;
    setBranch({ fruit, lesson });
    setPage("Tree");
  }
  function navigate(next: Page) {
    if (next !== "Books" && !canLeaveStudio()) return;
    desk.dismiss();
    if (view?.battle && view.battle.status !== "playing" && !view.battle.drill?.resume && next !== "Story") {
      void act({ action: "leave" }).then(ok => { if (ok) setPage(next); });
    } else setPage(next);
  }
  const count = profile ? starsLit(profile) : 0;
  const custom = profile?.syllabus.length ? profile.syllabus : null;
  const atPier = !custom && (topic === "pier" || topic === "keeper");
  const storyTopics = custom ?? CHAPTERS.map(item => item.id);
  const firstShown = custom?.length && custom.length > 9 ? Math.max(0, Math.min(custom.indexOf(topic) - 2, custom.length - 6)) : 0;
  const shown = custom && custom.length > 9 ? custom.slice(firstShown, firstShown + 6) : storyTopics;
  const won = storyTopics.filter(id => profile?.skills[id]?.wins).length;
  const story = profile && storyFor(topic, profile);
  const shore = profile && shoreFor(topic, profile.skills);
  const entry = shore ?? story;
  const speaker = entry?.npc ?? mission?.arc.npc ?? "bramble";
  const mood = topic === "keeper" && !skill?.wins ? "care" : shore ? "think" : skill?.wins ? "joy" : story && "keepsake" in story ? "care" : "listen";
  const scene = topic === "keeper" && skill?.wins ? "answer" : shore ? shore.art : story?.art ?? mission?.arc.art;
  const origin = ORIGINS[wayfarer.origin ?? "wonder"];
  const complete = CHAPTERS.every(item => profile?.skills[item.id]?.wins);
  function milestone() {
    if (!profile || !view || battle?.status !== "won" || battle.drill || battle.works || battle.passage) return;
    if (shore && profile.choices?.[shore.id] === undefined) return;
    if (!view.next && completeCanopy(profile, library)) {
      return { text: "Read Nell’s letter", open: () => { setBranch({ lesson: topic, letter: true }); navigate("Tree"); } };
    }
    if (!view.next && custom) return { text: "Choose a new path", open: () => { setAtlas(initialBrowser); navigate("Atlas"); } };
    if (mission?.complete && lesson) {
      return { text: "Open realm vault", open: () => { setEntrance("realm:" + lesson.realm); navigate("Dungeons"); } };
    }
    if (!custom && mission?.next && view.next !== mission.next.id) {
      const next = towardGoal(mission.next, library, profile.skills);
      if (next.id === view.next || view.buildingToward) return;
      return { text: (next.id === mission.next.id ? "Continue · " : "Learn first · ") + next.title, open: () => choose(next.id) };
    }
    if (!custom && chapter && complete && profile.choices?.crossing === undefined) return { text: "Explore the Atlas", open: () => { setAtlas(initialBrowser); navigate("Atlas"); } };
  }
  const previous = CHAPTERS.slice(0, CHAPTERS.findIndex(item => item.id === topic)).find(item => !profile?.skills[item.id]?.wins);
  const preview = chapter && previous;
  const title = (id: string) => (profile && (shoreFor(id, profile.skills)?.title ?? storyFor(id, profile)?.title)) ?? library.find(item => item.id === id)?.title ?? id;
  const locked = busy || !!view?.battle;
  const practice = locked ? undefined : (topic: string) => void act({ action: "start", topic, timed: false, practice: true, setSize: 3, pace: "foundation" });
  // A first visit opens with the lesson. Every quest and practice button stays in place beneath it.
  const lessonWalk: WalkOptions = {
    fresh: !skill?.attempts, start: "explore", speaker,
    onReady: () => begin.current?.focus(),
    practice: practice && (() => practice(topic)),
  };
  const accept = (quiet: boolean) => {
    rememberLesson(topic);
    void act(quiet ? { action: "start", topic, pace, timed: false, practice: true } : { action: "start", topic, pace, timed });
  };
  const active = desk.id || (battle?.drill ? "Practice" : battle ? "Trial" : page);
  useEffect(() => {
    const hash = desk.id ? "#starfall/desk/" + desk.id.slice(6) + (desk.lab ? "/experiment" : "") : "#starfall" + (page === "Story" ? "" : "/" + page.toLowerCase());
    if (window.location.hash !== hash) window.history.replaceState(window.history.state, "", hash);
  }, [page, desk.id, desk.lab]);
  const hasResult = !!battle?.result;
  useEffect(() => { dialog.current?.scrollTo(0, 0); }, [active, topic, battle?.turn, battle?.status, hasResult]);

  return (
    <dialog ref={dialog} className="starfall" aria-label="Starfall adventure" onCancel={event => { event.preventDefault(); if (desk.id) desk.close(); else leaveAdventure(); }}>
      <div className="sf-mast" data-combat={!!battle && !battle.practice}>
      {(!battle || battle.practice) && <AdventureMenu page={desk.id ? "Atlas" : page} onChange={navigate} onClose={leaveAdventure} busy={busy} profile={profile} saved={view?.battle} />}
      <PierMusic battle={battle} studying={!!desk.id || page === "Atlas" || page === "Tree"} topic={desk.id || topic} page={desk.id ? "atlas" : page.toLowerCase()} complete={complete} pairedMood={page === "Duels" ? duelMood : teamMood} />
      </div>
      {!battle && view?.battle && <div className="sf-parked">
        <span>{view.battle.title} · {view.battle.status === "playing" ? view.battle.timed ? "Timer continues" : "Solo turn saved" : "Results saved"}</span>
        <button type="button" className="sf-link" onClick={() => navigate("Story")}>{view.battle.status === "playing" ? "Resume trial" : "View results"}</button>
      </div>}
      {error && <div className="sf-error" role="alert">{error} <button className="sf-link" onClick={load}>Reload journal</button></div>}
      {!view || !profile ? (!error && <p className="sf-loading" role="status">Consulting the stars…</p>) : battle ? (
        <TrialPanel choose={choose} stretch={async () => {
          if (lesson && await act({ action: "leave" })) {
            setTopic(lesson.id);
            setStretch(lesson.id);
            desk.access.open(lesson.id);
          }
        }} onward={milestone()} refresh={load} onPear={findPear} battle={battle} library={library} links={links} mission={mission} profile={profile} wayfarer={wayfarer} ideas={ideas} act={act} offset={offset} busy={busy} onClose={onClose} onPier={onPier} />
      ) : desk.id ? <div className="sf-book">
        {exercise ? <StudyDesk stretch={stretch === exercise.id} key={exercise.id} lesson={exercise} lab={desk.lab} setLab={desk.setLab} close={desk.close} onRecord={desk.record}
          back={page === "Tree" ? "Tree" : page === "Atlas" ? "Atlas" : "Quest"} onSeal={() => onChime(true)}
          quest={page === "Story" || locked ? undefined : () => { desk.dismiss(); choose(exercise.id); }} />
          : <p>This lesson is no longer available. <button className="sf-link" onClick={desk.close}>Back to Atlas</button></p>}
      </div> : page === "Duels" ? <DuelHall onPractice={practice} onMood={setDuelMood} wayfarer={wayfarer} onBack={() => setPage("Story")} /> : (
        <div className="sf-book">
          {page === "Books" && <StoryStudio library={library} />}
          {page === "Together" && <Together onPractice={practice} onMood={setTeamMood} wayfarer={wayfarer} onChime={onChime} solo={view.battle?.status === "playing" ? undefined : choose} />}
          {page === "Cottage" && <RootCottage origin={wayfarer.origin} profile={profile} library={library} ideas={ideas} busy={busy} act={act} choose={choose}
            tree={() => setPage("Tree")} together={() => setPage("Together")} gear={() => setPage("Gear")} />}
          {page === "Story" && (
            <>
              {atPier && <PierRoute profile={profile} topic={topic} now={view.now} choose={choose} />}
              <div className="sf-spread sf-quest-letter" key={"spread-" + topic}>
                <StoryPlate scene={preview ? undefined : scene} alt={topic === "pier" ? "A single lantern lights the empty pier across a moonlit lake." : ""} won={!!skill?.wins}>
                  {atPier ? null : shore ? shore.task : mission ? mission.arc.title + " · " + mission.done + " / " + mission.total : (custom ? "Chosen path" : "The drowned observatory") + " · " + won + " / " + storyTopics.length}
                </StoryPlate>
                <section className="sf-letter">
                  <div className="sf-byline">
                    <StorySignature pet={speaker} mood={mood} />
                    <div><span className="sf-kicker">{speaker} · {atPier ? "Lantern Pier" : chapter?.enemy ?? lesson?.realm}</span>
                      <h2>{preview ? chapter?.skill : title(topic)}</h2></div>
                  </div>
                  {preview ? <p>Practise this skill now, or finish <button className="sf-link" onClick={() => choose(preview.id)}>{preview.title}</button> to follow the story in order.</p>
                    : <p className="sf-quote">“{entry?.story ?? mission?.stage}”</p>}
                  {topic === "pier" && <details open={!!wayfarer.origin && !skill?.attempts}><summary>{origin.title}</summary>
                    <p>{origin.opening}</p><p>{origin.reply}</p><button className="sf-link" onClick={() => onStudio("origin")}>Choose your origin</button></details>}
                  {topic === "keeper" && !!profile.skills.pier?.wins && <LedgerChoice profile={profile} busy={busy}
                    choose={choice => void act({ action: "decide", topic, choice })} />}
                  {shore && "clue" in shore && !skill?.wins && <FirstClue shore={shore} review={choose} />}
                  {mission && lesson && !shore && <>
                    {entry && <details><summary>{mission.arc.title} · {mission.done} / {mission.total}</summary><p>{mission.stage}</p></details>}
                    {quest && <p className="sf-task">{quest.task}</p>}
                    {quest && !!skill?.wins && <details><summary>What changed here</summary><p>{quest.outcome}</p></details>}
                    <div className="sf-objective">
                      <strong>{mission.enemy}</strong> · {lesson.teaches.join(" · ") || lesson.title}
                      {mission.foe === "stag" && <p>Three seals protect this realm.{mission.recall
                        ? " The second tests an earlier discovery — " + mission.recall.title
                        : " Solve three problems from this lesson."}</p>}
                    </div>
                  </>}
                  {shore && !!skill?.wins && <ShoreChoice shore={shore} profile={profile} busy={busy}
                    decide={choice => void act({ action: "decide", topic, choice })} />}
                  {!!skill?.wins && story && !preview && <details><summary>{"keepsake" in story ? story.keepsake : "What happened next"}</summary><p>{story.outcome}</p>{topic === "keeper" && <p>{pierEnding(profile, wayfarer.origin)}</p>}</details>}
                  <Foundations key={"prep-" + topic} topic={topic} library={library} view={view} busy={busy}
                    save={topics => act({ action: "plan", topics })} />
                  {chapter ? <ChapterNotes key={topic} topic={topic} label={chapter.skill} level={pace === "adaptive" ? skill?.lastLevel : pace} {...lessonWalk} />
                    : lesson && <FieldNotes key={lesson.id} lesson={lesson} {...lessonWalk} />}
                  {lesson && <div className="sf-row">
                    <DeskLink access={desk.access} topic={lesson.id} />
                    <button type="button" className="sf-link" disabled={busy}
                      onClick={() => talk(spoken?.active ? "Resume my lesson" : "Practise Atlas · " + lesson.title)}>
                      {spoken?.active ? "Resume with the Gardener" : "Practise with the Gardener"}
                    </button>
                  </div>}
                  {atPier && <small>{topic === "pier"
                    ? "Choose a spell, then set the lantern count to power it. Quiet practice earns the same light."
                    : "Break three seals. Count the seats, recall the lamps, then set the ticket machine."}</small>}
                  <div className="sf-row">
                    <button ref={begin} className="sf-primary" disabled={busy || (!chapter && !lesson?.count)} onClick={() => accept(false)}>
                      {skill?.wins ? plan?.scheduled ? "Review · Up to 25 XP" : "Replay quest" : preview ? "Enter battle" : "Accept quest"}
                    </button>
                    <button className="sf-btn" disabled={busy} onClick={() => accept(true)}>Practice without combat</button>
                  </div>
                  <ExtraPractice key={"set-" + topic + pace} topic={topic} pace={pace} busy={busy} act={act} />
                  <ReviewPlan topic={topic} view={view} busy={busy} act={act} pace={pace} setPace={setPace} timed={timed} setTimed={setTimed} />
                </section>
              </div>
              {!custom && <NightSchool profile={profile} choose={choose} />}
              <FerryLedger profile={profile} library={library} busy={busy} act={act} choose={choose} origin={wayfarer.origin} />
              <details className="sf-mentor"><summary>My study plan and recent attempts</summary>
                <Familiar key={topic} pet={wayfarer.familiar} skill={skill} now={plan?.preference === "rest" ? undefined : view.now} />
              </details>
              {chapter && spoken && <AwayPractice spoken={spoken} topic={chapter.id} busy={busy}
                talk={talk}
                practice={id => { choose(id); void act({ action: "start", topic: id, timed: false, practice: true, pace: reviewPlan(profile, id, view.now).pace }); }} />}
              {atPier && <PierBadges profile={profile} />}
              <Connections key={"links-" + topic} topic={topic} library={library} links={links} profile={profile} title={title}
                choose={choose} busy={busy} save={topics => act({ action: "plan", topics })} />
              <Discoveries key={"discovery-" + topic} links={links} topic={topic} reflection={mission?.arc.question} title={lesson?.title ?? title(topic)} ideas={ideas} />
              {atPier && !expanded && <div className="sf-row">
                {profile.skills.pier?.wins ? <button type="button" className="sf-btn" onClick={() => choose(LETTERS[0].id)}>The sound of Sunday</button> : null}
                <button type="button" className="sf-link" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                  Beyond Lantern Pier</button>
              </div>}
              {atPier && expanded && <button type="button" className="sf-link" aria-expanded onClick={() => setExpanded(false)}>Fold map</button>}
              {(!atPier || expanded) && <>
              <div className="sf-index-head">
                <h3>{custom ? "Your syllabus" : "Foundations"}</h3>
                {custom && <span>{won === custom.length ? "Path complete · " : ""}{won} / {custom.length}</span>}
                {mission?.next && mission.next.id !== topic && mission.next.id !== view.next &&
                  <button className="sf-link" onClick={() => choose(mission.next!.id)}>Continue {mission.arc.title}</button>}
                {custom && shown.length < custom.length && <button className="sf-link" onClick={() => {
                  setAtlas({ ...initialBrowser, scope: "path" }); setPage("Atlas");
                }}>View all {custom.length} lessons</button>}
                {view.next && view.next !== topic && <button className="sf-link" onClick={() => choose(view.next!)}>Next quest</button>}
                {!!view.due.length && <button className="sf-link" onClick={() => choose(view.due[0])}>Review ({view.due.length})</button>}
                <button className="sf-link" onClick={() => setPage("Atlas")}>Choose path</button>
              </div>
              <div className="sf-chapters">
                {shown.map((id, index) => (
                  <button key={id} aria-pressed={id === topic} onClick={() => choose(id)}>
                    <span>{profile.skills[id]?.wins ? <img src="/art/starfall/archive/gold.webp" width="27" height="27" alt="Completed" /> : String(firstShown + index + 1).padStart(2, "0")}</span>{title(id)}
                  </button>
                ))}
              </div>
              {!custom && <>
                <div className="sf-index-head"><h3>Letters from the shore</h3></div>
                <div className="sf-chapters">
                  {LETTERS.map(item => <button key={item.id} disabled={!profile.skills[item.after]?.wins} aria-pressed={item.id === topic} onClick={() => choose(item.id)}>
                    <Portrait pet={item.npc} size={54} mood={profile.skills[item.id]?.wins ? "joy" : "care"} />
                    {profile.skills[item.after]?.wins ? profile.skills[item.id]?.wins ? "✦ " + item.keepsake : item.title : "After “" + title(item.after) + "”"}
                  </button>)}
                </div>
                <div className="sf-index-head"><h3>Beyond the lake</h3></div>
                <div className="sf-shores">
                  {SHORES.filter(item => !("clue" in item)).map(item => <button key={item.id} className="sf-btn" disabled={!profile.skills[item.after]?.wins}
                    aria-pressed={item.id === topic} onClick={() => choose(item.id)}>
                    <img src={"/art/starfall/" + item.art + ".webp"} loading="lazy" alt="" />
                    <strong>{item.title}</strong>
                    <small>{!profile.skills[item.after]?.wins ? "After “" + title(item.after) + "”" :
                      profile.choices?.[item.id] !== undefined ? item.choices[profile.choices[item.id]].label : item.task}</small>
                  </button>)}
                </div>
                <p>{count} stars lit across the story and {library.length} Atlas lessons. Each first completion earns 100 XP.</p>
              </>}
              </>}
            </>
          )}
          {page === "Tree" && <RememberingTree view={view}
            desk={{ ...desk.access, open: lesson => { setBranch({ lesson }); desk.access.open(lesson); } }} topic={branch?.lesson ?? topic} fruitId={branch?.fruit}
            letter={branch?.letter} origin={wayfarer.origin} library={library} ideas={ideas} choose={choose} busy={busy}
            dungeon={id => { setEntrance(id); setPage("Dungeons"); }} cottage={() => setPage("Cottage")} act={act} />}
          {page === "Dungeons" && <Passages profile={profile} library={library} initial={entrance} busy={locked} act={act} pace={pace} setPace={setPace}
            visitTree={() => setPage("Tree")} choose={choose} />}
          {page === "Atlas" && <Codex desk={desk.access} spoken={spoken?.atlas} talk={talk} library={library} view={view} choose={choose} busy={locked}
            state={atlas} update={setAtlas} save={topics => act({ action: "plan", topics })}
            tree={(lesson, letter) => { setBranch({ lesson, letter }); setPage("Tree"); }}
            vault={id => { setEntrance(id); setPage("Dungeons"); }} />}
          {page === "Gear" && <Reliquary library={library} canUseAstrolabe={canUseAstrolabe} carry={carry} profile={profile} wayfarer={wayfarer} topic={topic} topicTitle={title(topic)}
            locked={locked} act={act} study={choose} onPier={onPier} studio={() => onStudio("gear")}
            dungeon={() => { setEntrance("works"); setPage("Dungeons"); }} />}
        </div>
      )}
    </dialog>
  );
}
