const BARE_PLACE_KEYS = new Set([
  "greenhouse",
  "ford",
  "signal",
  "cottage",
  "clock",
  "lens",
  "cistern",
  "homecoming",
  "island",
]);

const BARE_SHORE_KEYS = new Set(["orchard", "archive", "dawn"]);

/** Normalizes scene paths like '/art/starfall/realms/kiln.webp' or 'greenhouse' to canonical keys. */
export function normalizeSceneKey(raw?: string | null): string {
  if (!raw) return "";
  let key = raw.trim().toLowerCase();
  if (!key) return "";
  key = key.replace(/^\/+/, "");
  key = key.replace(/^art\/starfall\//, "");
  key = key.replace(/\.webp$/, "");
  key = key.replace(/^realms\/index\//, "realms/");
  if (BARE_PLACE_KEYS.has(key)) return `places/${key}`;
  if (BARE_SHORE_KEYS.has(key)) return `shores/${key}`;
  return key;
}
