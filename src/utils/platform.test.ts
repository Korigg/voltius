import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const invoke = vi.fn();
vi.mock("@tauri-apps/api/core", () => ({ invoke: (...args: unknown[]) => invoke(...args) }));

describe("getPlatformSync", () => {
  beforeEach(() => {
    vi.resetModules();
    invoke.mockReset();
  });

  it("is null before the platform resolves", async () => {
    invoke.mockReturnValue(new Promise(() => {}));
    const { getPlatform, getPlatformSync } = await import("./platform");
    getPlatform();
    expect(getPlatformSync()).toBeNull();
  });

  it("returns the resolved platform once known", async () => {
    invoke.mockResolvedValue("android");
    const { getPlatform, getPlatformSync } = await import("./platform");
    await getPlatform();
    expect(getPlatformSync()).toBe("android");
  });

  it("reports the fallback when the backend call fails", async () => {
    invoke.mockRejectedValue(new Error("no backend"));
    const { getPlatform, getPlatformSync } = await import("./platform");
    await getPlatform();
    expect(getPlatformSync()).toBe("unknown");
  });
});

describe("mobile platforms", () => {
  beforeEach(() => {
    vi.resetModules();
    invoke.mockReset();
  });

  it("treats Android and iOS as mobile platforms, and nothing else", async () => {
    const { isMobilePlatform } = await import("./platform");
    expect(isMobilePlatform("android")).toBe(true);
    expect(isMobilePlatform("ios")).toBe(true);
    for (const p of ["macos", "linux", "windows", "unknown", null]) expect(isMobilePlatform(p)).toBe(false);
  });

  it.each([
    ["android", true],
    ["ios", true],
    ["macos", false],
    ["windows", false],
  ])("isMobileShell on %s is %s once the platform resolves", async (os, mobile) => {
    invoke.mockResolvedValue(os);
    const { getPlatform, isMobileShell } = await import("./platform");
    expect(isMobileShell()).toBe(false);
    await getPlatform();
    expect(isMobileShell()).toBe(mobile);
  });
});

describe("local sync wording", () => {
  it.each([
    ["ios", false, "ios"],
    ["android", true, undefined],
    ["macos", true, undefined],
    [null, true, undefined],
  ])("on %s runsLocalSync is %s and the context is %s", async (os, runs, context) => {
    const { runsLocalSync, localSyncContext } = await import("./platform");
    expect(runsLocalSync(os)).toBe(runs);
    expect(localSyncContext(os)).toBe(context);
  });
});


describe("iPadOS device detection", () => {
  beforeEach(() => {
    vi.resetModules();
    invoke.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("recognizes the native iPad user agent", async () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)",
      platform: "iPad",
      maxTouchPoints: 5,
    });
    const { isIPadOSDevice } = await import("./platform");
    expect(isIPadOSDevice()).toBe(true);
  });

  it("recognizes desktop-class iPadOS user agents", async () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
      platform: "MacIntel",
      maxTouchPoints: 5,
    });
    const { isIPadOSDevice } = await import("./platform");
    expect(isIPadOSDevice()).toBe(true);
  });

  it("does not mistake a desktop Mac or iPhone for an iPad", async () => {
    const { isIPadOSDevice } = await import("./platform");
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)",
      platform: "MacIntel",
      maxTouchPoints: 0,
    });
    expect(isIPadOSDevice()).toBe(false);

    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)",
      platform: "iPhone",
      maxTouchPoints: 5,
    });
    expect(isIPadOSDevice()).toBe(false);
  });

  it("does not use the phone shell on iPadOS", async () => {
    vi.stubGlobal("navigator", {
      userAgent: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)",
      platform: "iPad",
      maxTouchPoints: 5,
    });
    invoke.mockResolvedValue("ios");
    const { getPlatform, isMobileShell } = await import("./platform");
    await getPlatform();
    expect(isMobileShell()).toBe(false);
  });
});
