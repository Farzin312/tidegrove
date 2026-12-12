import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as session from "./garden-session";
import { watchGardenSession } from "./GardenShell";

const signedOut = { viewer: "signed-out", session: { signedIn: false, user: null, authRequired: true } };
const replace = vi.fn();
const ready = vi.fn();
const changed = vi.fn();
let stop: () => void;

describe("garden viewer lifecycle", () => {
  beforeEach(() => {
    vi.stubGlobal("window", Object.assign(new EventTarget(), {
      location: { pathname: "/world", search: "?room=1&_rsc=internal", replace },
    }));
    vi.spyOn(session, "pageViewer").mockResolvedValue(signedOut);
  });
  afterEach(() => {
    stop();
    vi.restoreAllMocks();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  it("returns a missing or expired required session to login with a clean local next path", async () => {
    stop = watchGardenSession("/world", ready, changed);
    await Promise.resolve();
    expect(replace).toHaveBeenCalledWith("/login?next=%2Fworld%3Froom%3D1");
    expect(ready).not.toHaveBeenCalled();
  });

  it.each(["/login", "/register", "/story", "/login/"])("does not interrupt %s", async pathname => {
    window.location.pathname = pathname;
    stop = watchGardenSession(pathname, ready, changed);
    await Promise.resolve();
    expect(session.pageViewer).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("ignores a viewer response arriving after navigation or cleanup", async () => {
    stop = watchGardenSession("/world", ready, changed);
    window.location.pathname = "/register";
    await Promise.resolve();
    stop();
    window.location.pathname = "/world";
    stop = watchGardenSession("/world", ready, changed);
    stop();
    await Promise.resolve();
    expect(replace).not.toHaveBeenCalled();
    expect(ready).not.toHaveBeenCalled();
  });

  it("does not race an account change with the pending session check", async () => {
    stop = watchGardenSession("/world", ready, changed);
    window.dispatchEvent(new Event("tidegrove:account-changed"));
    await Promise.resolve();
    expect(changed).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
    expect(ready).not.toHaveBeenCalled();
  });

  it("retries an offline lookup and accepts a local-open garden", async () => {
    vi.mocked(session.pageViewer).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
      viewer: "local", session: { ...signedOut.session, authRequired: false },
    });
    stop = watchGardenSession("/world", ready, changed);
    await Promise.resolve();
    await Promise.resolve();
    window.dispatchEvent(new Event("online"));
    await Promise.resolve();
    expect(ready).toHaveBeenCalledOnce();
    expect(replace).not.toHaveBeenCalled();
  });
});
