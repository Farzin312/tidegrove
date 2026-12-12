import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { boundary, createPierScore, PATIENCE } from "./pier-score";

type Param = { value: number; setValueAtTime: () => void; linearRampToValueAtTime: () => void; exponentialRampToValueAtTime: () => void; setTargetAtTime: () => void };
const param = (): Param => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });

/** A device whose clock follows the fake timers, but only while it is running. */
class Device {
  static made: Device[] = [];
  state = "suspended";
  sampleRate = 100;
  destination = {};
  notes: Array<{ frequency: number; time: number }> = [];
  private ran = 0;
  private since = 0;
  resume = vi.fn(async () => { if (this.state === "suspended") { this.since = Date.now(); this.state = "running"; } });
  suspend = vi.fn(async () => { this.ran = this.currentTime; this.state = "suspended"; });
  close = vi.fn(async () => { this.ran = this.currentTime; this.state = "closed"; });
  constructor() { Device.made.push(this); }
  get currentTime() { return this.ran + (this.state === "running" ? (Date.now() - this.since) / 1000 : 0); }
  private node(extra: object = {}) { return { connect: (next: unknown) => next, disconnect() {}, context: this, ...extra }; }
  createGain() { return this.node({ gain: param() }); }
  createStereoPanner() { return this.node({ pan: param() }); }
  createConvolver() { return this.node({ buffer: null }); }
  createBuffer(_: number, length: number) { const data = new Float32Array(length); return { getChannelData: () => data }; }
  createBufferSource() { return this.node({ buffer: null, loop: false, playbackRate: param(), start() {} }); }
  createOscillator() {
    const frequency = param();
    return this.node({ frequency, start: (time: number) => this.notes.push({ frequency: frequency.value, time }), stop() {} });
  }
}

const page = { hidden: false, listeners: new Set<() => void>() };
function show(hidden: boolean) {
  page.hidden = hidden;
  for (const listener of [...page.listeners]) listener();
}

/** Run the clock and report how many oscillators were started meanwhile. */
async function pass(device: Device, ms: number) {
  const before = device.notes.length;
  await vi.advanceTimersByTimeAsync(ms);
  return device.notes.length - before;
}

beforeEach(() => {
  vi.useFakeTimers();
  Device.made = [];
  page.hidden = false;
  page.listeners.clear();
  vi.stubGlobal("window", {
    AudioContext: Device,
    setTimeout: globalThis.setTimeout, clearTimeout: globalThis.clearTimeout,
    setInterval: globalThis.setInterval, clearInterval: globalThis.clearInterval,
  });
  vi.stubGlobal("document", {
    get hidden() { return page.hidden; },
    addEventListener: (_: string, listener: () => void) => page.listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => page.listeners.delete(listener),
  });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("the score player", () => {
  it("opens one device per player and closes it with nothing left running", async () => {
    const player = createPierScore("computing:calm", 0.5)!;
    const [device] = Device.made;
    expect(Device.made).toHaveLength(1);
    expect(device.resume).toHaveBeenCalled();
    expect(await pass(device, 2000)).toBeGreaterThan(0);
    player.dispose();
    player.dispose();
    expect(await pass(device, 1000)).toBe(0);
    expect(device.close).toHaveBeenCalledTimes(1);
    expect(page.listeners.size).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
    player.setVolume(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("lets go of the device and its clock in quiet mode, then picks the music up again", async () => {
    const player = createPierScore("life:calm", 0.5)!;
    const [device] = Device.made;
    await pass(device, 1000);
    player.setVolume(0);
    // A second silent update must not cancel the pending release.
    player.setVolume(0);
    expect(await pass(device, 1000)).toBe(0);
    expect(device.state).toBe("suspended");
    expect(vi.getTimerCount()).toBe(0);
    player.setVolume(0.5);
    expect(await pass(device, 1000)).toBeGreaterThan(0);
    expect(device.state).toBe("running");
    // Muting and unmuting inside the fade never drops the device.
    player.setVolume(0);
    player.setVolume(0.5);
    await pass(device, 1000);
    expect(device.state).toBe("running");
    player.dispose();
  });

  it("stays asleep while the page is hidden or quiet, until both are clear", async () => {
    const player = createPierScore("cosmos:calm", 0.5)!;
    const [device] = Device.made;
    await pass(device, 500);
    show(true);
    expect(await pass(device, 2000)).toBe(0);
    expect(device.state).toBe("suspended");
    expect(vi.getTimerCount()).toBe(0);
    player.setVolume(0);
    show(false);
    expect(await pass(device, 1000)).toBe(0);
    expect(device.state).toBe("suspended");
    show(true);
    player.setVolume(0.5);
    expect(await pass(device, 1000)).toBe(0);
    show(false);
    expect(await pass(device, 1000)).toBeGreaterThan(0);
    expect(device.state).toBe("running");
    player.dispose();
  });

  it("never replays missed notes after the main thread stalls", async () => {
    const player = createPierScore("machines:battle", 0.5)!;
    const [device] = Device.made;
    await pass(device, 500);
    vi.setSystemTime(Date.now() + 10_000);
    const before = device.notes.length;
    await vi.advanceTimersByTimeAsync(100);
    const caught = device.notes.slice(before);
    expect(caught.length).toBeGreaterThan(0);
    expect(Math.min(...caught.map(note => note.time))).toBeGreaterThanOrEqual(10);
    player.dispose();
  });

  it("hands over at a stressed beat, and at once for a battle", async () => {
    const bass = (midi: number, after: number) => device.notes.find(note =>
      note.time > after && Math.abs(note.frequency - 440 * 2 ** ((midi - 69) / 12)) < 0.01)?.time ?? Infinity;
    const lookahead = 0.32, slack = 0.5;
    const player = createPierScore("life:calm", 0.5)!;
    const [device] = Device.made;
    await pass(device, 700);
    // Cosmos opens on a low E flat, its battle on a low C. Neither is in the music it replaces here.
    let asked = device.currentTime;
    player.setCue("cosmos:calm");
    await pass(device, 3000);
    expect(bass(39, asked) - asked).toBeLessThan(lookahead + PATIENCE + slack);
    asked = device.currentTime;
    player.setCue("cosmos:battle");
    await pass(device, 1500);
    expect(bass(36, asked) - asked).toBeLessThan(lookahead + slack);
    player.dispose();
  });

  it("finds a handover point well within a bar in every Atlas family", () => {
    for (const family of ["computing", "machines", "cosmos", "life"] as const) {
      for (let step = 0; step < 48; step++) {
        expect([0, 1, 2, 3].some(wait => boundary(`${family}:calm`, step + wait))).toBe(true);
      }
    }
  });

  it("reports music as unavailable instead of throwing", () => {
    vi.stubGlobal("window", {});
    expect(createPierScore("shore", 0.5)).toBeNull();
    vi.stubGlobal("window", { AudioContext: class { constructor() { throw new Error("blocked"); } } });
    expect(createPierScore("shore", 0.5)).toBeNull();
  });
});
