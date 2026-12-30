// Dynamic runtime platform detection (Capacitor native shell + mobile browser / DevTools emulation)
export function detectMobilePlatform() {
  if (typeof window === "undefined") return "web";
  try {
    const capPlatform = window.Capacitor?.getPlatform?.();
    if (capPlatform === "ios" || capPlatform === "android") return capPlatform;
  } catch {}
  const ua = typeof navigator !== "undefined" ? navigator.userAgent || "" : "";
  const platformStr =
    (typeof navigator !== "undefined" &&
      (navigator.userAgentData?.platform || navigator.platform)) ||
    "";
  if (/android/i.test(ua) || /android/i.test(platformStr)) return "android";
  if (
    /iPhone|iPad|iPod/i.test(ua) ||
    /iPhone|iPad|iPod/i.test(platformStr) ||
    (/Mac/i.test(platformStr) &&
      typeof navigator !== "undefined" &&
      navigator.maxTouchPoints > 1)
  ) {
    return "ios";
  }
  return "web";
}

export function isAndroidPlatform() {
  if (typeof document !== "undefined") {
    const attr = document.documentElement?.dataset?.platform;
    if (attr === "android") return true;
    if (attr === "ios") return false;
  }
  return detectMobilePlatform() === "android";
}

export function isNativePlatform() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.Capacitor?.isNativePlatform?.())
  );
}
