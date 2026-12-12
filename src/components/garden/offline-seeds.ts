import type { SourceFidelity } from "@/contracts/types";

export interface CapturePayload {
  rawText?: string;
  items?: Array<{ verbatimText: string; tags: string[] }>;
  autoSplit: boolean;
  fidelity: SourceFidelity;
  idempotencyKey: string;
  privacy?: { clientReadable: false; embeddable: false; resurfaceable: false };
}

const utf8 = new TextEncoder();
const bytes = (value: string) => Uint8Array.from(atob(value), ch => ch.charCodeAt(0));
const base64 = (data: Uint8Array) => {
  let binary = "";
  // Long thoughts can exceed the argument limit of String.fromCharCode(...data).
  for (const n of data) binary += String.fromCharCode(n);
  return btoa(binary);
};

/**
 * The old "idea-branch:offline-seeds" array has no owner. Never import it into
 * whichever account visits first. Only a confirmed owner's encrypted entries
 * are visible here. No account identifier, session or key goes into localStorage.
 */
export async function openSeedPouch(storage: Storage, secret: string) {
  const raw = bytes(secret);
  if (raw.length !== 32) throw new Error("The offline pouch key is missing.");
  const key = await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  const bucket = await crypto.subtle.digest("SHA-256", raw);
  const prefix = "tidegrove:offline-seeds:v2:" + base64(new Uint8Array(bucket)) + ":";
  const owns = (name: string) => name.startsWith(prefix);

  function entries() {
    const names: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const name = storage.key(i);
      if (name && owns(name)) names.push(name);
    }
    return names.sort();
  }

  async function tuck(payload: CapturePayload) {
    // One record per receipt so tabs never have to replace each other's lists.
    const name = prefix + Date.now() + ":" + payload.idempotencyKey;
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encrypted = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv, additionalData: utf8.encode(name) }, key, utf8.encode(JSON.stringify(payload)),
    );
    storage.setItem(name, base64(iv) + "." + base64(new Uint8Array(encrypted)));
  }

  async function read(name: string) {
    if (!owns(name)) return null;
    const sealed = storage.getItem(name);
    if (sealed === null) return null; // Another tab may already have planted this seed.
    const [nonce, value, extra] = sealed.split(".");
    if (!nonce || !value || extra !== undefined) throw new Error("Damaged offline seed.");
    const decoded = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: bytes(nonce), additionalData: utf8.encode(name) }, key, bytes(value),
    );
    const payload = JSON.parse(new TextDecoder().decode(decoded)) as CapturePayload;
    if (!payload.idempotencyKey || !name.endsWith(":" + payload.idempotencyKey)) throw new Error("Mismatched seed.");
    return {
      payload,
      remove() {
        if (storage.getItem(name) === sealed) storage.removeItem(name);
      },
    };
  }

  return { entries, owns, tuck, read };
}

export type SeedPouch = Awaited<ReturnType<typeof openSeedPouch>>;
