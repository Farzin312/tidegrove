"use client";

/** The guide stays modal while the island animates behind the illustrated tour. */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CORE_ARCHIPELAGO_ISLANDS } from "@/contracts/archipelago";
import type { RealLifeUnlockKey, RealLifeUnlockStatus } from "@/contracts/avatar";
import { WEATHER_CATALOG } from "@/contracts/weather";
import { JournalDrawer, StoryButton } from "@/components/ui/GardenPrimitives";
import {
  DRIFT_SPIRIT_GUIDE,
  KEYBOARD_CONTROLS,
  POINTER_CONTROLS,
  ROOM_DIRECTORY,
  TUTORIAL_TOUR_STEPS,
  type GuideTabId,
  type TutorialTourStep,
} from "./FieldGuideData";
import { SPELLS } from "./SanctuaryHudParts";
import "./field-guide.css";

export interface FieldGuideDrawerProps {
  open: boolean;
  initialTab: GuideTabId;
  tutorialCompleted: boolean;
  direct: boolean;
  unlocks: Record<RealLifeUnlockKey, RealLifeUnlockStatus> | null;
  onClose: () => void;
  onCompleteOrSkipTour: (skipped: boolean) => void;
  onTryAction: (action: NonNullable<TutorialTourStep["tryAction"]>["id"]) => void;
}

const ROMAN_NUMERALS = ["I", "II", "III", "IV", "V", "VI"] as const;

const WEATHER_ORDER = [
  "golden_sunbreak",
  "sunlit_breeze",
  "silver_sunshower",
  "amber_twilight",
  "morning_mist",
  "starlit_aurora",
] as const;

export function FieldGuideDrawer({
  open,
  initialTab,
  tutorialCompleted,
  direct,
  unlocks,
  onClose,
  onCompleteOrSkipTour,
  onTryAction,
}: FieldGuideDrawerProps) {
  const [tab, setTab] = useState<GuideTabId>(initialTab);
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      if (initialTab === "tour") setStepIdx(0);
    }
  }, [open, initialTab]);

  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (open) page.current?.parentElement?.scrollTo(0, 0);
  }, [open, tab, stepIdx]);

  const step = TUTORIAL_TOUR_STEPS[stepIdx] ?? TUTORIAL_TOUR_STEPS[0];
  const action = direct && step.tryAction?.id === "wave"
    ? { id: "quests" as const, label: "Open Paths & Aims" } : step.tryAction;
  const isFirst = stepIdx === 0;
  const isLast = stepIdx === TUTORIAL_TOUR_STEPS.length - 1;
  const unlockList = unlocks ? Object.values(unlocks) : [];

  const handleClose = () => {
    if (!tutorialCompleted) onCompleteOrSkipTour(true);
    onClose();
  };

  const handleSkip = () => {
    onCompleteOrSkipTour(true);
    onClose();
  };

  const handleFinish = () => {
    onCompleteOrSkipTour(false);
    onClose();
  };

  const renderStepVisual = (s: TutorialTourStep) => {
    if (s.artSrc) {
      return (
        <figure className="guide-visual guide-visual--art">
          <img src={s.artSrc} alt={s.artAlt ?? s.title} className="guide-visual__img" />
          <figcaption className="guide-plate-caption">
            Plate {ROMAN_NUMERALS[s.stepNumber - 1]} · {s.eyebrow}
          </figcaption>
        </figure>
      );
    }

    if (s.visualKind === "controls") {
      return (
        <figure className="guide-visual guide-visual--diagram" aria-label="Visual keyboard and camera controls">
          <figcaption className="guide-plate-caption">Plate II · Wayfarer Compass &amp; Keys</figcaption>
          <div className="guide-keycluster">
            <div className="guide-wasd">
              <span className="guide-wasd__row"><kbd className="guide-kbd">W</kbd></span>
              <span className="guide-wasd__row">
                <kbd className="guide-kbd">A</kbd>
                <kbd className="guide-kbd">S</kbd>
                <kbd className="guide-kbd">D</kbd>
              </span>
              <span className="guide-visual__caption">Walk or click meadow</span>
            </div>
            <div className="guide-keylist">
              <div className="guide-keypair"><kbd className="guide-kbd">Shift</kbd><span>Sprint</span></div>
              <div className="guide-keypair"><kbd className="guide-kbd">Space</kbd><span>Hop</span></div>
              <div className="guide-keypair"><kbd className="guide-kbd">E</kbd><span>Inspect</span></div>
              <div className="guide-keypair"><kbd className="guide-kbd">V</kbd><span>Wave</span></div>
              <div className="guide-keypair"><kbd className="guide-kbd">R</kbd><span>Recenter</span></div>
              <div className="guide-keypair"><kbd className="guide-kbd">Drag</kbd><span>Orbit 360°</span></div>
            </div>
          </div>
        </figure>
      );
    }

    if (s.visualKind === "wayfarer") {
      return (
        <figure className="guide-visual guide-visual--diagram" aria-label="Wayfarer progression diagram">
          <figcaption className="guide-plate-caption">Plate III · Your travelling companions</figcaption>
          <div className="guide-flow">
            <div className="guide-flow__node">
              <img src="/art/hud-wayfarer.webp" width={36} height={36} alt="" />
              <strong>Your Wayfarer</strong>
              <span>Choose your origin</span>
            </div>
            <span className="guide-flow__arrow" aria-hidden="true">→</span>
            <div className="guide-flow__node">
              <img src="/art/ai-gardener-sproutling.webp" width={36} height={36} alt="" />
              <strong>Your familiar</strong>
              <span>Solve together</span>
            </div>
            <span className="guide-flow__arrow" aria-hidden="true">→</span>
            <div className="guide-flow__node">
              <img src="/art/starfall/relics/reed.webp" width={36} height={36} alt="" />
              <strong>Your relic</strong>
              <span>Pair for extra focus</span>
            </div>
          </div>
        </figure>
      );
    }

    if (s.visualKind === "spells") {
      return (
        <figure className="guide-visual guide-visual--diagram" aria-label="Four garden spells">
          <figcaption className="guide-plate-caption">Plate V · The Four Botanical Spells</figcaption>
          <div className="guide-spell-grid">
            {SPELLS.map((sp) => (
              <div key={sp.kind} className="guide-spell-tile">
                <img src={sp.art} width={34} height={34} alt="" />
                <strong><kbd className="guide-kbd guide-kbd--sm">{sp.keyHint}</kbd> {sp.label}</strong>
              </div>
            ))}
          </div>
        </figure>
      );
    }

    return (
      <figure className="guide-visual guide-visual--diagram" aria-label="External AI MCP connection flow">
        <figcaption className="guide-plate-caption">Plate VI · A spoken lesson</figcaption>
        <div className="guide-flow">
          <div className="guide-flow__node">
            <img src="/art/companion-barnaby.webp" width={36} height={36} alt="" />
            <strong>Garden Gate</strong>
            <span>Make a Visitor Pass</span>
          </div>
          <span className="guide-flow__arrow" aria-hidden="true">→</span>
          <div className="guide-flow__node">
            <img src="/art/ai-gardener-sproutling.webp" width={36} height={36} alt="" />
            <strong>Your assistant</strong>
            <span>Speak or type</span>
          </div>
          <span className="guide-flow__arrow" aria-hidden="true">→</span>
          <div className="guide-flow__node">
            <img src="/art/hud-horizon.webp" width={36} height={36} alt="" />
            <strong>Adventure</strong>
            <span>Try it by yourself</span>
          </div>
        </div>
      </figure>
    );
  };

  return (
    <JournalDrawer
      open={open}
      onClose={handleClose}
      eyebrow={tab === "tour" ? `Field Folio · Plate ${ROMAN_NUMERALS[step.stepNumber - 1]} of VI` : "Asterweave Field Almanac"}
      title={tab === "tour" ? step.title : "Island field guide"}
      lead={<img src="/art/hud-guide.webp" width={38} height={38} alt="" />}
      width={480}
      className={tab === "tour" ? "field-guide field-guide--tour" : "field-guide"}
      footer={
        tab === "tour" ? (
          <div className="guide-foot">
            <StoryButton variant="ghost" size="sm" onClick={handleSkip}>
              Skip Tour
            </StoryButton>
            <div className="guide-foot__nav">
              {!isFirst ? (
                <StoryButton variant="paper" size="sm" onClick={() => setStepIdx((i) => Math.max(0, i - 1))}>
                  Back
                </StoryButton>
              ) : null}
              {isLast ? (
                <StoryButton variant="primary" size="sm" onClick={handleFinish}>
                  Start Exploring
                </StoryButton>
              ) : (
                <StoryButton variant="primary" size="sm" onClick={() => setStepIdx((i) => Math.min(TUTORIAL_TOUR_STEPS.length - 1, i + 1))}>
                  Next Step
                </StoryButton>
              )}
            </div>
          </div>
        ) : (
          <div className="guide-foot">
            <StoryButton
              variant="paper"
              size="sm"
              onClick={() => {
                setStepIdx(0);
                setTab("tour");
              }}
            >
              Replay Visual Tour
            </StoryButton>
            <StoryButton variant="primary" size="sm" onClick={handleClose}>
              Done
            </StoryButton>
          </div>
        )
      }
    >
      <div className="shrine" ref={page}>
        <div className="guide-tabs" role="tablist" aria-label="Player Field Guide sections">
          {(
            [
              ["tour", "Tour"],
              ["controls", "Controls"],
              ["world", "World & Spirits"],
              ["unlocks", "Unlocks & MCP"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              className="studio-tab"
              id={"guide-tab-" + id}
              aria-controls="guide-page"
              aria-selected={tab === id}
              tabIndex={tab === id ? 0 : -1}
              onKeyDown={event => {
                if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
                const buttons = Array.from(event.currentTarget.parentElement!.querySelectorAll("button"));
                const i = buttons.indexOf(event.currentTarget);
                const target = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1
                  : (i + (event.key === "ArrowLeft" ? -1 : 1) + buttons.length) % buttons.length;
                event.preventDefault();
                buttons[target].focus();
                buttons[target].click();
              }}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </div>

        <div id="guide-page" className="shrine" role="tabpanel" aria-labelledby={"guide-tab-" + tab}>
          {tab === "tour" ? (
            <section className="shrine__block" aria-label={`Tutorial step ${step.stepNumber}`}>
              <div className="guide-progress" aria-label={`Step ${step.stepNumber} of ${TUTORIAL_TOUR_STEPS.length}`}>
                {TUTORIAL_TOUR_STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    className="guide-progress__step"
                    data-state={idx === stepIdx ? "active" : idx < stepIdx ? "done" : "ahead"}
                    aria-current={idx === stepIdx ? "step" : undefined}
                    aria-label={`${ROMAN_NUMERALS[idx]} · ${s.title}`}
                    onClick={() => setStepIdx(idx)}
                  >
                    {ROMAN_NUMERALS[idx]}
                  </button>
                ))}
              </div>

              {renderStepVisual(step)}

              <p className="guide-summary" aria-live="polite">{step.summary}</p>
              {action && <div className="guide-try">
                <StoryButton variant="sun" size="sm" onClick={() => onTryAction(action.id)}>{action.label}</StoryButton>
              </div>}

              <ul className="guide-highlights">
                {step.highlights.map((item, idx) => (
                  <li key={item.label} className="guide-highlight">
                    <span className="guide-highlight__num" aria-hidden="true">0{idx + 1}</span>
                    <div className="guide-highlight__body">
                      <strong>{item.label}</strong>
                      <span>{item.detail}</span>
                    </div>
                  </li>
                ))}
              </ul>

            </section>
          ) : null}

          {tab === "controls" ? (
            <>
              <section className="shrine__block">
                <h3 className="shrine__heading">Keyboard Shortcuts (PC &amp; Mac)</h3>
                <ul className="guide-controls-list">
                  {KEYBOARD_CONTROLS.map((row) => (
                    <li key={row.action} className="guide-controls-row">
                      <span className="guide-controls-row__keys">
                        {row.keys.map((k) => (
                          <kbd key={k} className="guide-kbd guide-kbd--sm">{k}</kbd>
                        ))}
                      </span>
                      <span className="guide-controls-row__desc">{row.action}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="shrine__block">
                <h3 className="shrine__heading">Mouse, Trackpad &amp; Touch</h3>
                <ul className="guide-highlights">
                  {POINTER_CONTROLS.map((p, idx) => (
                    <li key={p.gesture} className="guide-highlight">
                      <span className="guide-highlight__num" aria-hidden="true">0{idx + 1}</span>
                      <div className="guide-highlight__body">
                        <strong>{p.gesture}</strong>
                        <span>{p.action}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="shrine__block">
                <h3 className="shrine__heading">The Four Garden Spells</h3>
                <div className="guide-highlights">
                  {SPELLS.map((sp) => (
                    <div key={sp.kind} className="guide-spell-row">
                      <img src={sp.art} width={32} height={32} alt="" />
                      <div>
                        <strong>{sp.label} ({sp.keyHint})</strong>
                        <p className="shrine__muted">{sp.hint}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : null}

          {tab === "world" ? (
            <>
              <figure className="guide-visual guide-visual--art">
                <img
                  src="/art/guide-archipelago-map.webp"
                  alt="Living Archipelago sea chart showing all four core islands"
                  className="guide-visual__img"
                />
              </figure>

              <section className="shrine__block">
                <h3 className="shrine__heading">The Living Archipelago</h3>
                <div className="shrine__rituals">
                  {CORE_ARCHIPELAGO_ISLANDS.map((island) => (
                    <article key={island.id} className="shrine__quest">
                      <div className="shrine__choice-head">
                        <strong>{island.name}</strong>
                        <span className="shrine__tag">{island.pillar}</span>
                      </div>
                      <p className="shrine__muted">{island.subtitle} — {island.discoveryHint}</p>
                    </article>
                  ))}
                </div>
              </section>

              <section className="shrine__block">
                <h3 className="shrine__heading">Drift Spirits</h3>
                <div className="shrine__rituals">
                  {DRIFT_SPIRIT_GUIDE.map((spirit) => (
                    <article key={spirit.name} className="shrine__quest">
                      <div className="shrine__choice-head">
                        <strong>{spirit.name}</strong>
                        <span className="shrine__tag">{spirit.realm}</span>
                      </div>
                      <p className="shrine__muted">{spirit.appearsWhen}</p>
                      <p className="shrine__muted">{spirit.calmedBy}</p>
                    </article>
                  ))}
                </div>
              </section>

              <section className="shrine__block">
                <h3 className="shrine__heading">Six Living Weather Moods</h3>
                <ul className="guide-highlights">
                  {WEATHER_ORDER.map((kind, idx) => {
                    const w = WEATHER_CATALOG[kind];
                    return (
                      <li key={kind} className="guide-highlight">
                        <span className="guide-highlight__num" aria-hidden="true">0{idx + 1}</span>
                        <div className="guide-highlight__body">
                          <strong>{w.label}</strong>
                          <span>{w.poeticLine}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            </>
          ) : null}

          {tab === "unlocks" ? (
            <>
              <section className="shrine__block">
                <h3 className="shrine__heading">Real-Life Unlock Progress</h3>
                <p className="shrine__muted">
                  These clothes and tools come from your own garden activities. For adventure relics, open Gear &amp; badges under Play.
                </p>
                <div className="shrine__rituals">
                  {unlockList.map((u) => (
                    <article key={u.key} className="shrine__quest">
                      <div className="shrine__choice-head">
                        <strong>{u.rewardLabel}</strong>
                        <span className="shrine__tag">{u.unlocked ? "Unlocked" : u.progressText}</span>
                      </div>
                      <p className="shrine__muted">{u.requirement}</p>
                      <span className="shrine__bar" aria-hidden="true">
                        <span className="shrine__bar-fill" style={{ width: `${Math.round(u.ratio * 100)}%` }} />
                      </span>
                    </article>
                  ))}
                </div>
              </section>

              <section className="shrine__block">
                <h3 className="shrine__heading">All 8 Sanctuary Rooms</h3>
                <div className="guide-rooms">
                  {ROOM_DIRECTORY.map((room) => (
                    <Link key={room.href} href={room.href} className="guide-room-link" onClick={handleClose}>
                      <strong>{room.name}</strong>
                      <span>{room.summary}</span>
                    </Link>
                  ))}
                </div>
              </section>

              <section className="shrine__block">
                <h3 className="shrine__heading">Use Asterweave From Your assistant (MCP)</h3>
                <ol className="guide-steps">
                  <li>Open Garden Gate under Garden and make a separate Visitor Pass for each trusted assistant.</li>
                  <li>Connect an MCP client with that pass. Read access lets it suggest a lesson. Practising by voice also needs cultivate access.</li>
                  <li>Those permissions include shared garden data. Keep sensitive notes in the Private Greenhouse and revoke unused passes at the gate.</li>
                </ol>
              </section>
            </>
          ) : null}
        </div>
      </div>
    </JournalDrawer>
  );
}
