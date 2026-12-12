import type { WayfarerProfile } from "@/contracts/avatar";
import type { ArcPalette } from "../starfall/story-performance";

export type { ArcPalette } from "../starfall/story-performance";

/** Who stands across the flooded observatory: Lantern Wisp, Moonmoth, Starlit Stag, the mirror-cloaked Rival mage, or the Bellkeeper, the first guardian. */
export type BattleFoe = "wisp" | "moth" | "stag" | "rival" | "keeper";

export const FOE_NAMES: Record<BattleFoe, string> = { wisp: "Lantern Wisp", moth: "Moonmoth", stag: "Starlit Stag", rival: "Eclipse Rival", keeper: "Bellkeeper" };

/**
 * What the stage plays. `bolt`, `ward` and `nova` are the Wayfarer's casts, `hurt` is the opponent's strike landing,
 * `won` and `lost` are lasting tableaux, and `idle` returns both duellists to a fresh stance.
 */
export type BattleEffect = "idle" | "bolt" | "ward" | "nova" | "hurt" | "won" | "lost";

export interface BattleStageProps {
  /** The Wayfarer's look; updates live. */
  wayfarer: WayfarerProfile;
  foe: BattleFoe;
  /** Optional solo storybook arc palette for restrained observatory atmosphere and spell harmonization. Omitted for neutral/rival duels. */
  palette?: ArcPalette;
  quiet?: boolean;
  /** An incoming strike was fully absorbed according to the settled turn. */
  blocked?: boolean;
  /** A readable contact pose alongside the review, without playing the exchange. */
  still?: "bolt" | "nova" | "ward" | "hurt";
  timed?: boolean;
  /** Called by the frame that actually displays contact, even on a slow GPU. */
  onContact?: () => void;
  effect: BattleEffect;
  /** Bump to play the same effect again. */
  nonce: number;
}
