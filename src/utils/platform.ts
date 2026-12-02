import { useEffect, useState } from "react";
import { invoke } from "@/lib/invoke";

/**
 * Host OS reported by the Rust backend ("android" | "ios" | "linux" |
 * "macos" | "windows"). This is platform capability detection, not layout
 * detection: an iPad can have a narrow Split View / Stage Manager window.
 */
let cached: Promise<string> | null = null;
let resolved: string | null = null;

export function getPlatform(): Promise<string> {
  if (!cached) {
    cached = invoke<string>("get_platform")
      .catch(() => "unknown")
      .then((p) => {
        resolved = p;
        return p;
      });
  }
  return cached;
}

export function getPlatformSync(): string | null {
  return resolved;
}

export function isMobilePlatform(platform: string | null): boolean {
  return platform === "android" || platform === "ios";
}

/**
 * Detect the iPad device idiom inside WKWebView. iPadOS can request a
 * desktop-class user agent, so include the MacIntel + touch-points signal.
 * Do not use viewport width here: Split View and Stage Manager change it.
 */
export function isIPadOSDevice(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPad/.test(navigator.userAgent)
    || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}

/** React hook for components that need iPad-specific native/UI behavior. */
export function useIsIPadOS(): boolean {
  return usePlatform() === "ios" && isIPadOSDevice();
}

/** iOS never runs local network sync (lan_sync_start is a no-op there). */
export function runsLocalSync(platform: string | null): boolean {
  return platform !== "ios";
}

export function localSyncContext(platform: string | null): "ios" | undefined {
  return runsLocalSync(platform) ? undefined : "ios";
}

/** Sync check for the phone shell (iPhone / Android), excluding iPadOS. */
export function isMobileShell(): boolean {
  const platform = getPlatformSync();
  return isMobilePlatform(platform) && !(platform === "ios" && isIPadOSDevice());
}

export function usePlatform(): string | null {
  const [os, setOs] = useState<string | null>(getPlatformSync);
  useEffect(() => {
    let alive = true;
    getPlatform().then((p) => alive && setOs(p));
    return () => {
      alive = false;
    };
  }, []);
  return os;
}

export function useIsAndroid(): boolean {
  return usePlatform() === "android";
}

export function useIsIOS(): boolean {
  return usePlatform() === "ios";
}

/** True for mobile operating systems, including iPadOS. */
export function useIsMobile(): boolean {
  return isMobilePlatform(usePlatform());
}

const PLATFORM_NAMES: Record<string, string> = { linux: "Linux", macos: "macOS", windows: "Windows", android: "Android", ios: "iOS" };

export function platformName(platform: string): string {
  return PLATFORM_NAMES[platform] ?? platform;
}

const HW_KEYBOARD_ATTR = "data-hw-keyboard";

/** True while Android reports a hardware keyboard (TerminalKeyboard.kt sets data-hw-keyboard on html). */
export function useHardwareKeyboard(): boolean {
  const root = typeof document === "undefined" ? null : document.documentElement;
  const [attached, setAttached] = useState(() => !!root?.hasAttribute(HW_KEYBOARD_ATTR));
  useEffect(() => {
    if (!root) return;
    const read = () => setAttached(root.hasAttribute(HW_KEYBOARD_ATTR));
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: [HW_KEYBOARD_ATTR] });
    return () => observer.disconnect();
  }, [root]);
  return attached;
}
