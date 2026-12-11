"use client";

/**
 * Art slot — bespoke storybook visuals built from the real /art/*.webp
 * illustrations. Styling lives in ./garden-sprites.css; every color is a token.
 */
import type { CSSProperties, ReactNode } from "react";
import type { Authorship, GrowthStage } from "@/contracts/types";
import {
  BRASS_WATERING_CAN_ART, BUTTERFLIES, COMPANION_ART, DEW, DROPLETS, FIREFLIES, GREENHOUSE_ART, GROWTH_JOURNEY, LANTERNS, PETAL, PETALS, POLLEN, SPARKS, SPLASHES,
  SPROUTLING_ART, STAGE_ART_MAP, STAGE_ART_SIZE, STAGE_LABELS, STALL_UPGRADE_ART, STAR, TEAR, WATERING_CAN_ART, WORLD_SCENES, type WorldSceneId,
} from "./garden-art-data";

export { GardenGlyph, type GardenGlyphName } from "./GardenGlyphs";
export { COMPANION_ART, GROWTH_JOURNEY, STAGE_ART_MAP, STAGE_ART_SIZE, STAGE_LABELS, STALL_UPGRADE_ART, WORLD_SCENES, type WorldSceneId };

type Vars = CSSProperties & Record<`--${string}`, string | number>;
const cx = (...parts: Array<string | false | null | undefined>) => parts.filter(Boolean).join(" ");

/* ───────────── PlantSprite ───────────── */

export interface PlantSpriteProps {
  stage: GrowthStage;
  /** Swaps the plant for the Victorian frosted cloche. */
  isPrivateGreenhouse?: boolean;
  /** `ai_provisional` draws the dashed cerulean sketch halo. */
  authorship?: Authorship;
  /** Twinkling morning dew on a recently watered plant. */
  hydratedRecently?: boolean;
  /** Mount the watering-can ritual (≈2.4s). Toggle off in `onWateringEnd`. */
  wateringActive?: boolean;
  /** Uses the golden Heirloom Brass Watering Can once unlocked in the Seed Stall. */
  wateringCanTier?: "tin" | "brass" | "starlight";
  onWateringEnd?: () => void;
  /** Golden petal burst + squash-and-stretch (level-up / harvest). */
  celebrate?: boolean;
  /** Play the frosted cloche descending once (when a seed is made private). */
  clocheDrop?: boolean;
  /** Rendered height in px. */
  size?: number;
  sway?: boolean;
  /** Any stable number (e.g. list index) so neighbours sway out of phase. */
  swaySeed?: number;
  /** Accessible description; omit when a visible title sits beside the sprite. */
  alt?: string;
  className?: string;
}

export function PlantSprite({
  stage,
  isPrivateGreenhouse = false,
  authorship = "human",
  hydratedRecently = false,
  wateringActive = false,
  wateringCanTier = "tin",
  onWateringEnd,
  celebrate = false,
  clocheDrop = false,
  size = 128,
  sway = true,
  swaySeed,
  alt = "",
  className,
}: PlantSpriteProps) {
  const art = isPrivateGreenhouse ? GREENHOUSE_ART : { src: STAGE_ART_MAP[stage], ...STAGE_ART_SIZE[stage] };
  const canArt = wateringCanTier === "tin" ? WATERING_CAN_ART : BRASS_WATERING_CAN_ART;
  const seed = swaySeed ?? Math.max(0, GROWTH_JOURNEY.indexOf(stage));
  const swayVars: Vars = { "--anim-delay": `${-(seed % 7) * 0.85}s`, "--sway-duration": `${5.4 + (seed % 4) * 0.7}s` };
  const popClass = wateringActive || celebrate ? "anim-sprout-pop" : isPrivateGreenhouse && clocheDrop ? "anim-cloche-drop" : "";
  /* The plant squashes just as the first droplets land. */
  const popVars: Vars = { "--anim-delay": wateringActive ? "1.25s" : "0s" };

  return (
    <span className={cx("plant-sprite", className)} style={{ "--plant-size": `${size}px` } as Vars} data-stage={isPrivateGreenhouse ? "greenhouse" : stage}>
      <span className="plant-sprite__ground" aria-hidden="true" />
      {authorship === "ai_provisional" && !isPrivateGreenhouse ? <span className="plant-sprite__halo" aria-hidden="true" /> : null}
      <span className={cx("plant-sprite__sway", sway && !isPrivateGreenhouse && "anim-sway")} style={swayVars}>
        <img className={cx("plant-sprite__img", popClass)} style={popVars} src={art.src} width={art.w} height={art.h} alt={alt} decoding="async" draggable={false} />
      </span>

      {hydratedRecently && !wateringActive ? (
        <span className="plant-fx" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            {DEW.map((d) => (
              <g key={`${d.x}-${d.y}`} transform={`translate(${d.x} ${d.y}) scale(${d.s})`}>
                <path className="fx-dew anim-twinkle" d={STAR} style={{ "--anim-delay": `${d.delay}s` } as Vars} />
              </g>
            ))}
          </svg>
        </span>
      ) : null}

      {wateringActive ? (
        <span className="plant-fx" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            {SPLASHES.map((s) => (
              <ellipse key={s.rx} className="fx-ring anim-splash" cx={50} cy={95} rx={s.rx} ry={s.rx * 0.26} style={{ "--anim-delay": `${s.delay}s` } as Vars} />
            ))}
            {DROPLETS.map((d) => {
              const vars: Vars = { "--anim-delay": `${d.delay}s`, "--drop-x": `${d.dx}px`, "--drop-y": `${d.dy}px` };
              return (
                <g key={d.delay} transform={`translate(${d.x} ${d.y})`}>
                  <g className="anim-droplet-drift" style={vars}>
                    <path className="fx-drop anim-droplet" d={TEAR} style={vars} />
                  </g>
                </g>
              );
            })}
            {SPARKS.map((s) => (
              <g key={s.delay} transform={`translate(${s.x} ${s.y}) scale(${s.s})`}>
                <path className="fx-spark anim-sparkle" d={STAR} style={{ "--anim-delay": `${s.delay}s` } as Vars} />
              </g>
            ))}
          </svg>
          <img
            className="plant-fx__can anim-watering-can"
            src={canArt.src}
            width={canArt.w}
            height={canArt.h}
            alt=""
            draggable={false}
            onAnimationEnd={onWateringEnd}
          />
        </span>
      ) : null}

      {celebrate || wateringActive ? (
        <span className="plant-fx" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            {PETALS.map((p, i) => (
              <g key={p.spin} transform="translate(50 58)">
                <path
                  className={cx("fx-petal anim-petal-burst", i % 3 === 2 && "fx-petal--blush")}
                  d={PETAL}
                  /* While watering, petals wait for the splash; on their own they burst at once. */
                  style={{ "--petal-x": `${p.x}px`, "--petal-y": `${p.y}px`, "--petal-spin": `${p.spin}deg`, "--anim-delay": `${(wateringActive ? 1.55 : 0) + i * 0.06}s` } as Vars}
                />
              </g>
            ))}
          </svg>
        </span>
      ) : null}
    </span>
  );
}

/* ───────────── Companion Avatars ───────────── */

export type CompanionAvatarId = keyof typeof COMPANION_ART;

export function CompanionAvatar({
  companionId,
  size = 52,
  bob = true,
  alt = "",
  className,
}: {
  companionId: CompanionAvatarId;
  size?: number;
  bob?: boolean;
  alt?: string;
  className?: string;
}) {
  const art = COMPANION_ART[companionId] ?? SPROUTLING_ART;
  return (
    <img
      className={cx(bob && "anim-bob", className) || undefined}
      src={art.src}
      width={Math.round((size * art.w) / art.h)}
      height={size}
      alt={alt}
      decoding="async"
      draggable={false}
    />
  );
}

export function SproutlingAvatar({ size = 72, bob = true, alt = "", className }: { size?: number; bob?: boolean; alt?: string; className?: string }) {
  return <CompanionAvatar companionId="sproutling" size={size} bob={bob} alt={alt} className={className} />;
}

/* ───────────── AmbientMeadowOverlay ───────────── */

export interface AmbientMeadowOverlayProps {
  /** Seed Stall upgrades: "lanterns" hangs glowing lanterns, "butterflies" lets them flutter in. */
  unlockedUpgrades?: readonly string[];
  /** Convenience: pass the wallet instead of its `unlockedUpgrades`. */
  wallet?: { unlockedUpgrades: readonly string[] } | null;
  fireflies?: boolean;
  haze?: boolean;
  className?: string;
}

export function AmbientMeadowOverlay({ unlockedUpgrades, wallet, fireflies = true, haze = true, className }: AmbientMeadowOverlayProps) {
  const upgrades = unlockedUpgrades ?? wallet?.unlockedUpgrades ?? [];
  const hasLanterns = upgrades.includes("lanterns");
  const hasButterflies = upgrades.includes("butterflies");

  return (
    <div className={cx("ambient", className)} aria-hidden="true">
      {haze ? (
        <>
          <span className="ambient__haze anim-cloud-drift" style={{ left: "4%", top: "3%" }} />
          <span className="ambient__haze anim-cloud-drift" style={{ left: "52%", top: "10%", "--anim-duration": "64s", "--anim-delay": "-20s" } as Vars} />
        </>
      ) : null}

      {hasLanterns
        ? LANTERNS.map((l) => (
            <svg key={l.x} className="ambient__lantern anim-lantern" style={{ left: `${l.x}%`, "--anim-delay": `${l.d}s` } as Vars} viewBox={`0 0 30 ${l.drop + 40}`}>
              <path className="lantern-line" d={`M15 0v${l.drop}`} />
              <circle className="lantern-glow anim-twinkle" cx={15} cy={l.drop + 18} r={15} style={{ "--anim-duration": "4.5s", "--anim-delay": `${l.d}s` } as Vars} />
              <path className="lantern-body" d={`M9 ${l.drop + 6}h12l3 6v14l-3 5H9l-3-5V${l.drop + 12}Z`} />
              <path className="lantern-line" d={`M10 ${l.drop + 6}c0-5 10-5 10 0M6 ${l.drop + 12}h18M6 ${l.drop + 26}h18M15 ${l.drop + 12}v14`} />
            </svg>
          ))
        : null}

      {fireflies
        ? FIREFLIES.map((f) => (
            <span
              key={`${f.x}-${f.y}`}
              className="ambient__firefly ambient__critter anim-firefly"
              style={{ left: `${f.x}%`, top: `${f.y}%`, "--fx": `${f.fx}px`, "--fy": `${f.fy}px`, "--anim-duration": `${f.t}s`, "--anim-delay": `${f.d}s` } as Vars}
            />
          ))
        : null}
      {fireflies
        ? POLLEN.map((p) => (
            <span
              key={p.x}
              className="ambient__pollen ambient__critter anim-pollen"
              style={{ left: `${p.x}%`, top: `${p.y}%`, "--fx": `${p.fx}px`, "--anim-duration": `${p.t}s`, "--anim-delay": `${p.d}s` } as Vars}
            />
          ))
        : null}

      {hasButterflies
        ? BUTTERFLIES.map((b) => (
            <svg
              key={b.x}
              className="ambient__butterfly ambient__critter anim-butterfly"
              style={{ left: `${b.x}%`, top: `${b.y}%`, "--fx": `${b.fx}px`, "--fy": `${b.fy}px`, "--anim-duration": `${b.t}s`, "--anim-delay": `${b.d}s` } as Vars}
              viewBox="0 0 28 22"
            >
              <path className={`wing ${b.wing} anim-flutter`} d="M14 11C10 2 2 1 2 7c0 4 5 5 12 4ZM14 11c-5 1-9 4-7 8 2 3 6-1 7-8Z" />
              <path className={`wing ${b.wing} anim-flutter`} style={{ "--wing-origin": "0% 50%" } as Vars} d="M14 11c4-9 12-10 12-4 0 4-5 5-12 4ZM14 11c5 1 9 4 7 8-2 3-6-1-7-8Z" />
              <path className="lantern-line" d="M14 6v11" />
            </svg>
          ))
        : null}
    </div>
  );
}

/* ───────────── IllustratedWorldHero ───────────── */

export interface IllustratedWorldHeroProps {
  /** A named room scene (brings its own alt text and focal point)… */
  scene?: WorldSceneId;
  /** …or any `/art/*.webp` 16:9 panorama. A `src` that matches a named scene inherits its alt + focus. */
  src?: string;
  /** Describe the picture when `src` is not one of the named scenes. */
  alt?: string;
  /** grand = the room's living window; room = section banner; ribbon = slim strip. */
  size?: "grand" | "room" | "ribbon";
  eyebrow?: string;
  title?: string;
  subtitle?: string;
  /** The plaque is the page title by default; pass "h2"/"p" when the <h1> lives elsewhere. */
  titleAs?: "h1" | "h2" | "p";
  /** Soft parchment fade along the bottom edge. */
  feather?: boolean;
  /** Fireflies, pollen, haze + unlocked lanterns/butterflies. */
  ambient?: boolean;
  unlockedUpgrades?: readonly string[];
  /** Above-the-fold heroes load eagerly. */
  priority?: boolean;
  /** Content planted inside the scene (absolutely positioned sprites, pills…). */
  children?: ReactNode;
  className?: string;
}

export function IllustratedWorldHero({
  scene,
  src,
  alt,
  size = "grand",
  eyebrow,
  title,
  subtitle,
  titleAs: TitleTag = "h1",
  feather = true,
  ambient = true,
  unlockedUpgrades,
  priority = true,
  children,
  className,
}: IllustratedWorldHeroProps) {
  const named = scene ? WORLD_SCENES[scene] : Object.values(WORLD_SCENES).find((s) => s.src === src);
  const art = { src: src ?? named?.src ?? WORLD_SCENES.meadow.src, alt: alt ?? named?.alt ?? "", focus: named?.focus ?? "50% 50%", zoom: named?.zoom ?? 1 };
  return (
    <figure className={cx("world-hero", className)} data-size={size} style={{ "--hero-focus": art.focus, "--hero-zoom": art.zoom } as Vars}>
      <img
        className="world-hero__art anim-breathe"
        src={art.src}
        width={1376}
        height={768}
        alt={art.alt}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        draggable={false}
      />
      {ambient ? <AmbientMeadowOverlay unlockedUpgrades={unlockedUpgrades} /> : null}
      {feather ? <span className="world-hero__feather" aria-hidden="true" /> : null}
      {children ? <div className="world-hero__stage">{children}</div> : null}
      {title ? (
        <figcaption className="world-hero__plaque">
          {eyebrow ? <span className="world-hero__eyebrow">{eyebrow}</span> : null}
          <TitleTag className="world-hero__title">{title}</TitleTag>
          {subtitle ? <span className="world-hero__subtitle">{subtitle}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
