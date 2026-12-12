import { describe, expect, it } from "vitest";
import { openSeedPouch, type CapturePayload } from "./offline-seeds";
import { createSeedReceipt } from "./seed-receipt";

function device(): Storage {
  const data = new Map<string, string>();
  return {
    get length() { return data.size; },
    getItem: name => data.get(name) ?? null,
    setItem: (name, value) => { data.set(name, value); },
    key: i => [...data.keys()][i] ?? null,
    removeItem: name => { data.delete(name); },
    clear: () => data.clear(),
  };
}
const secretA = btoa("a".repeat(32));
const secretB = btoa("b".repeat(32));
const thought: CapturePayload = {
  idempotencyKey: "private-thought", rawText: "Nell’s voice across the lake 水", autoSplit: false,
  fidelity: "app_transcript", privacy: { clientReadable: false, embeddable: false, resurfaceable: false },
};

describe("Offline Meadow thoughts", () => {
  it("opens only this garden’s entries and leaves the previous ownerless array alone", async () => {
    const storage = device();
    const legacy = "idea-branch:offline-seeds";
    storage.setItem(legacy, '[{"rawText":"an unknown owner"}]');
    const first = await openSeedPouch(storage, secretA);
    const second = await openSeedPouch(storage, secretB);
    await first.tuck(thought);
    const [name] = first.entries();
    expect(second.entries()).toEqual([]);
    expect(await second.read(name)).toBeNull();
    expect(await first.read(legacy)).toBeNull();
    expect(name + storage.getItem(name)).not.toContain(thought.rawText);
    expect(name + storage.getItem(name)).not.toContain(secretA);
    const again = await openSeedPouch(storage, secretA);
    const opened = await again.read(name);
    expect(opened?.payload).toEqual(thought);
    opened!.remove();
    expect(first.entries()).toEqual([]);
    expect(storage.getItem(legacy)).toBe('[{"rawText":"an unknown owner"}]');
  });

  it("keeps a later save from a second tab while the first response is in flight", async () => {
    const storage = device();
    const tab1 = await openSeedPouch(storage, secretA);
    const tab2 = await openSeedPouch(storage, secretA);
    await tab1.tuck(thought);
    const [first] = tab1.entries();
    const pending = await tab1.read(first);
    const copy = await tab2.read(first);
    const next: CapturePayload = {
      idempotencyKey: "second-save", autoSplit: false, fidelity: "typed",
      items: [{ verbatimText: "水".repeat(12_000), tags: ["story"] }], privacy: thought.privacy,
    };
    await tab2.tuck(next);
    pending!.remove();
    copy!.remove();
    expect(tab1.entries()).toHaveLength(1);
    expect(await tab2.read(first)).toBeNull();
    expect((await tab1.read(tab2.entries()[0]))?.payload).toEqual(next);
  });

  it("rejects a swapped or damaged record and preserves other entries", async () => {
    const storage = device();
    const pouch = await openSeedPouch(storage, secretA);
    await pouch.tuck(thought);
    await pouch.tuck({ ...thought, idempotencyKey: "new-receipt" });
    const [a, b] = pouch.entries();
    const waiting = await pouch.read(a);
    storage.setItem(a, storage.getItem(b)!);
    await expect(pouch.read(a)).rejects.toThrow();
    storage.setItem(a, "damaged");
    await expect(pouch.read(a)).rejects.toThrow();
    waiting!.remove();
    expect(storage.getItem(a)).toBe("damaged");
    expect((await pouch.read(b))?.payload.rawText).toBe(thought.rawText);
  });

  it("reports unavailable storage and refuses an absent key", async () => {
    const storage = device();
    await expect(openSeedPouch(storage, "")).rejects.toThrow();
    const pouch = await openSeedPouch(storage, secretB);
    storage.setItem = () => { throw new Error("device full"); };
    await expect(pouch.tuck(thought)).rejects.toThrow("device full");
    expect(pouch.entries()).toHaveLength(0);
  });
});

describe("Planting receipts", () => {
  it("reuses a pending receipt only for the same draft and starts fresh after confirmation", () => {
    const draft = { title: "A new light", verbatimText: "The ferry", privacy: thought.privacy };
    const receipt = createSeedReceipt();
    const first = receipt.prepare(draft);
    expect(receipt.prepare({ ...draft })).toEqual(first);
    const changed = receipt.prepare({ ...draft, privacy: undefined });
    expect(changed.idempotencyKey).not.toBe(first.idempotencyKey);
    receipt.confirm(first.idempotencyKey);
    expect(receipt.prepare({ ...draft, privacy: undefined })).toEqual(changed);
    receipt.confirm(changed.idempotencyKey);
    expect(receipt.prepare({ ...draft, privacy: undefined }).idempotencyKey).not.toBe(changed.idempotencyKey);
    const firstParent = receipt.prepare({ ...draft, parentIdeaId: "one" });
    expect(receipt.prepare({ ...draft, parentIdeaId: "two" }).idempotencyKey).not.toBe(firstParent.idempotencyKey);
  });
});
