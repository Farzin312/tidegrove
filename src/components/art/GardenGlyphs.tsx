/**
 * Art slot — tiny hand-inked line icons for chrome (rooms, wallet, toggles).
 * They inherit `currentColor`; `tone` adds a watercolor fill from the tokens.
 */
const GLYPHS = {
  meadow: ["M12 21v-8", "M12 13c0-3.5-2.5-6-7-6 0 4 2.5 6 7 6Z", "M12 10c0-3 2-5.5 6.5-5.5C18.5 8 16 10 12 10Z", "M7 21h10"],
  canopy: ["M8 19a4 4 0 0 1-2.24-7.32A3.5 3.5 0 0 1 9 6.03V6a3 3 0 1 1 6 0v.04a3.5 3.5 0 0 1 3.24 5.65A4 4 0 0 1 16 19Z", "M12 19v3"],
  cloud: ["M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"],
  droplet: ["M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7Z"],
  quill: ["M20.24 12.24a6 6 0 0 0-8.49-8.49L5 10.5V19h8.5z", "M16 8 2 22", "M17.5 15H9"],
  stall: ["M4 10.5V20h16v-9.5", "M3 6.5 4.5 3h15L21 6.5V8a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z", "M10 20v-5h4v5"],
  gate: ["M5 21V10a7 7 0 0 1 14 0v11", "M3 21h18", "M9.5 21v-9", "M14.5 21v-9", "M5 14.5h14"],
  moon: ["M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"],
  sun: ["M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z", "M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"],
  "sound-on": ["M11 5 6 9H2v6h4l5 4V5Z", "M15.5 8.5a5 5 0 0 1 0 7", "M18.4 5.6a9 9 0 0 1 0 12.8"],
  "sound-off": ["M11 5 6 9H2v6h4l5 4V5Z", "m22 9-6 6", "m16 9 6 6"],
  close: ["M6 6l12 12", "M18 6 6 18"],
  send: ["M22 2 11 13", "M22 2l-7 20-4-9-9-4 20-7Z"],
  check: ["m5 12.5 4.5 4.5L19 7.5"],
  shield: ["M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"],
  sparkle: ["M12 3l1.9 5.6a2 2 0 0 0 1.5 1.5L21 12l-5.6 1.9a2 2 0 0 0-1.5 1.5L12 21l-1.9-5.6a2 2 0 0 0-1.5-1.5L3 12l5.6-1.9a2 2 0 0 0 1.5-1.5Z"],
  bee: ["M12 8a4 5.5 0 0 1 0 11 4 5.5 0 0 1 0-11Z", "M8.4 12h7.2M8.7 15.5h6.6", "M10 8.6C7 9 3.6 7.6 4 5.5 4.5 3.4 8 4.4 10 8.6Z", "M14 8.6c3 .4 6.4-1 6-3.1-.5-2.1-4-1.1-6 3.1Z"],
  shovel: ["M2 22v-5l5-5 5 5-5 5H2Z", "M9.5 14.5 16 8", "m17 2 5 5-.5.5a3.5 3.5 0 0 1-5 0 3.5 3.5 0 0 1 0-5L17 2Z"],
} as const;

export type GardenGlyphName = keyof typeof GLYPHS;

export function GardenGlyph({
  name,
  size = 22,
  tone,
  className,
}: {
  name: GardenGlyphName;
  size?: number;
  /** `sun` / `dew` give the wallet coins their watercolor fill. */
  tone?: "sun" | "dew";
  className?: string;
}) {
  return (
    <svg
      className={["glyph", tone ? `glyph--${tone}` : "", className ?? ""].join(" ").trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {GLYPHS[name].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}
