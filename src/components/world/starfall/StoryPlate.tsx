import type { ReactNode } from "react";
import type { WayfarerFamiliar } from "@/contracts/avatar";
import { portraitSrc, type PortraitMood } from "./story-performance";
import { StoryAtmosphere } from "./StoryAtmosphere";

/** An illustrator's signature in the margin. Live actors belong in conversations and the world. */
export function StorySignature({ pet, mood = "listen" }: { pet: WayfarerFamiliar; mood?: PortraitMood }) {
  return <img className="sf-signature" src={portraitSrc(pet, mood)} width={66} height={66} alt="" />;
}

export function StoryPlate({ scene, calm = false, won, alt = "", children }: {
  scene?: string; calm?: boolean; won?: boolean; alt?: string; children?: ReactNode;
}) {
  return <div className="sf-plate" data-place={scene ?? "map"}>
    <img src={scene ? "/art/starfall/" + scene + ".webp" : "/art/guide-archipelago-map.webp"} alt={alt} />
    {scene && <StoryAtmosphere scene={scene} calm={calm} />}
    {children && <span>{children}</span>}
    {won && <img className="sf-seal" src="/art/starfall/archive/gold.webp" alt="Completed" />}
  </div>;
}

/** A turning point in the story. Save the full painted composition for the reveal. */
export function StoryReveal({ scene, alt }: { scene: "answer" | "places/homecoming"; alt: string }) {
  return <div className="sf-reveal" data-place={scene}>
    <img src={"/art/starfall/" + scene + ".webp"} width={1200} height={800} alt={alt} />
    <StoryAtmosphere scene={scene} />
  </div>;
}
