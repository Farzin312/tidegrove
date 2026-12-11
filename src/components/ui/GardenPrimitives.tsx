"use client";

/**
 * Storybook Garden primitives — the small tactile vocabulary every room
 * composes from. Styling lives in ./garden-primitives.css and reads tokens only.
 */
import { useEffect, useId, useRef } from "react";
import type { ComponentPropsWithRef, CSSProperties, ReactNode } from "react";
import { SEED_SPECIES, type SeedSpecies } from "@/contracts/garden-economy";
import type { GrowthStage } from "@/contracts/types";
import { GardenGlyph } from "@/components/art/GardenGlyphs";
import { GROWTH_JOURNEY, PlantSprite, STAGE_ART_MAP, STAGE_ART_SIZE, STAGE_LABELS } from "@/components/art/GardenSprites";

type Vars = CSSProperties & Record<`--${string}`, string | number>;

const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/* ───────────── StoryButton ───────────── */

export type StoryButtonVariant = "primary" | "water" | "sun" | "ghost" | "danger" | "paper";

export interface StoryButtonStyle {
  /** primary = moss, water = cerulean, sun = marigold, paper = ivory outline, ghost = borderless. */
  variant?: StoryButtonVariant;
  size?: "md" | "sm";
  /** Square 44px icon button — pass `aria-label`. */
  iconOnly?: boolean;
  block?: boolean;
  className?: string;
}

/** Class string for non-button elements, e.g. `<Link className={storyButtonClass({ variant: "sun" })}>`. */
export function storyButtonClass({ variant = "primary", size = "md", iconOnly, block, className }: StoryButtonStyle = {}) {
  return cx(
    "story-btn",
    variant !== "paper" && `story-btn--${variant}`,
    size === "sm" && "story-btn--sm",
    iconOnly && "story-btn--icon",
    block && "story-btn--block",
    className,
  );
}

export interface StoryButtonProps extends Omit<ComponentPropsWithRef<"button">, "className">, StoryButtonStyle {
  icon?: ReactNode;
}

export function StoryButton({ variant, size, iconOnly, block, className, icon, children, type = "button", ...rest }: StoryButtonProps) {
  return (
    <button type={type} className={storyButtonClass({ variant, size, iconOnly, block, className })} {...rest}>
      {icon}
      {children}
    </button>
  );
}

/* ───────────── WoodStakeLabel ───────────── */

export interface WoodStakeLabelProps {
  children: ReactNode;
  icon?: ReactNode;
  /** Hand-planted tilt in degrees; pass 0 for a level stake. */
  tilt?: number;
  title?: string;
  /** Makes the stake a 44px-tall button. */
  onClick?: () => void;
  className?: string;
}

export function WoodStakeLabel({ children, icon, tilt = -1.2, title, onClick, className }: WoodStakeLabelProps) {
  const style: Vars = { "--wood-tilt": `${tilt}deg` };
  const inner = (
    <>
      {icon}
      <span className="wood-stake__label">{children}</span>
    </>
  );
  return onClick ? (
    <button type="button" className={cx("wood-stake wood-stake--action", className)} style={style} title={title} onClick={onClick}>
      {inner}
    </button>
  ) : (
    <span className={cx("wood-stake", className)} style={style} title={title}>
      {inner}
    </span>
  );
}

/* ───────────── SpeciesBadge ───────────── */

export function SpeciesBadge({
  species,
  label = "short",
  className,
}: {
  species: SeedSpecies;
  label?: "short" | "full";
  className?: string;
}) {
  const meta = SEED_SPECIES[species];
  const style: Vars = { "--badge-accent": meta.accentToken, "--badge-soft": meta.softToken };
  return (
    <span className={cx("species-badge", className)} style={style} title={meta.mood}>
      {label === "full" ? meta.label : meta.shortLabel}
    </span>
  );
}

/* ───────────── JournalDrawer ───────────── */

export interface JournalDrawerProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  /** Sits beside the title (e.g. a sprite or avatar). */
  lead?: ReactNode;
  footer?: ReactNode;
  /** Desktop panel width in px (mobile is always a bottom sheet). */
  width?: number;
  /** Leaves the scene behind sharp and interactive (used by live 3D Character Studio). */
  clearBackdrop?: boolean;
  closeLabel?: string;
  children: ReactNode;
  className?: string;
}

const DRAWER_EXIT_MS = 200;

/**
 * Serene slide-over built on the native <dialog>: modal by default, or non-modal
 * with a clear interactive backdrop when `clearBackdrop` is set for live 3D previews.
 */
export function JournalDrawer({ open, onClose, title, eyebrow, lead, footer, width = 460, clearBackdrop = false, closeLabel = "Close", children, className }: JournalDrawerProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open) {
      delete dialog.dataset.closing;
      if (!dialog.open) {
        if (clearBackdrop) dialog.show();
        else dialog.showModal();
      }
      return;
    }
    if (!dialog.open) return;
    dialog.dataset.closing = "true";
    const timer = window.setTimeout(() => {
      dialog.close();
      delete dialog.dataset.closing;
    }, DRAWER_EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open, clearBackdrop]);

  useEffect(() => {
    if (!open || !clearBackdrop) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, clearBackdrop, onClose]);

  return (
    <dialog
      ref={ref}
      className={cx("journal-drawer", className)}
      data-backdrop={clearBackdrop ? "clear" : undefined}
      style={{ "--drawer-width": `${width}px` } as Vars}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
      onMouseDown={(event) => {
        if (!clearBackdrop && event.target === event.currentTarget) onClose();
      }}
    >
      <div className="journal-drawer__panel">
        <header className="journal-drawer__head">
          {lead}
          <div className="journal-drawer__titles">
            {eyebrow ? <div className="journal-drawer__eyebrow">{eyebrow}</div> : null}
            <h2 id={titleId} className="journal-drawer__title">
              {title}
            </h2>
          </div>
          <StoryButton variant="ghost" iconOnly aria-label={closeLabel} onClick={onClose}>
            <GardenGlyph name="close" />
          </StoryButton>
        </header>
        <div className="journal-drawer__body">{children}</div>
        {footer ? <footer className="journal-drawer__foot">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

/* ───────────── RewardToast ───────────── */

export interface GardenReward {
  dewdrops?: number;
  sunbeams?: number;
}

/** Mount to play (≈3.8s); unmount in `onDone`. Give it a fresh `key` per reward. */
export function RewardToast({ text, reward, levelUp = false, onDone }: { text: string; reward?: GardenReward; /** Adds the golden level-up sparkle. */ levelUp?: boolean; onDone?: () => void }) {
  return (
    <div className="reward-toast" role="status" data-level-up={levelUp || undefined} onAnimationEnd={(event) => event.target === event.currentTarget && onDone?.()}>
      {levelUp ? <GardenGlyph name="sparkle" tone="sun" size={22} className="reward-toast__spark anim-twinkle" /> : null}
      {reward?.dewdrops ? (
        <span className="reward-toast__coin reward-toast__coin--dew">
          <GardenGlyph name="droplet" tone="dew" size={18} />+{reward.dewdrops}
          <span className="visually-hidden"> Dewdrops</span>
        </span>
      ) : null}
      {reward?.sunbeams ? (
        <span className="reward-toast__coin">
          <GardenGlyph name="sun" tone="sun" size={18} />+{reward.sunbeams}
          <span className="visually-hidden"> Sunbeams</span>
        </span>
      ) : null}
      <span className="reward-toast__text">{text}</span>
    </div>
  );
}

/* ───────────── GrowthJourneyStrip ───────────── */

/** Honest next steps — these mirror `computeGrowthStage`, never fake XP. */
const NEXT_MILESTONE: Record<GrowthStage, string> = {
  seed: "Water it once and it sprouts.",
  sprout: "Grow a branch or run a forecast to reach sapling.",
  sapling: "A second branch turns it into a tree.",
  tree: "Harvest it into a draft and it blooms.",
  bloom: "In full bloom: this idea has grown into writing.",
  bulb: "Resting underground. Water it to wake it up.",
};

/** Five tiny portraits, seed → bloom, with the plant's living phase ringed in ink. */
export function GrowthJourneyStrip({
  stage,
  hint,
  className,
}: {
  stage: GrowthStage;
  /** Overrides the next-milestone line; pass `false` to hide it. */
  hint?: string | false;
  className?: string;
}) {
  const at = GROWTH_JOURNEY.indexOf(stage);
  return (
    <div className={cx("journey", className)} data-dormant={stage === "bulb" || undefined}>
      <ol className="journey__steps" aria-label={`Growth journey, now at ${STAGE_LABELS[stage]}`}>
        {GROWTH_JOURNEY.map((step, i) => (
          <li key={step} className="journey__step" data-state={i < at ? "grown" : i === at ? "now" : "ahead"} aria-current={i === at ? "step" : undefined}>
            <span className="journey__portrait">
              <img src={STAGE_ART_MAP[step]} width={STAGE_ART_SIZE[step].w} height={STAGE_ART_SIZE[step].h} alt="" loading="lazy" decoding="async" draggable={false} />
            </span>
            <span className="journey__label">{STAGE_LABELS[step]}</span>
          </li>
        ))}
      </ol>
      {hint === false ? null : (
        <p className="journey__next">
          <span className="journey__now">{STAGE_LABELS[stage]}</span>
          {hint ?? NEXT_MILESTONE[stage]}
        </p>
      )}
    </div>
  );
}

/* ───────────── EmptyClearing ───────────── */

export function EmptyClearing({
  title = "Your meadow is waiting for its first seed",
  body = "Drop in one half-formed thought, exactly as it comes. It will sprout from there.",
  action,
  className,
}: {
  title?: string;
  body?: string;
  /** Usually one StoryButton. */
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cx("empty-clearing", className)}>
      <PlantSprite stage="seed" size={112} />
      <h2 className="empty-clearing__title">{title}</h2>
      <p className="empty-clearing__body">{body}</p>
      {action}
    </div>
  );
}
