import { isHapticsEnabled } from "./data.js";

let nativeHapticsPromise = null;
let nativeSelectionStartPromise = null;

function isNativePlatform() {
  return (
    typeof window !== "undefined" &&
    Boolean(window.Capacitor?.isNativePlatform?.())
  );
}

function getNativeHaptics() {
  if (!nativeHapticsPromise) {
    nativeHapticsPromise = import("@capacitor/haptics");
  }
  return nativeHapticsPromise;
}

function hasWebUserActivation(options = {}) {
  if (options?.fromUserGesture === true) return true;
  if (typeof navigator === "undefined") return false;
  if (!navigator.userActivation) return true;
  // Vibration is gated by user activation, especially inside iframes.
  // Allow both active gestures (first tap) and sticky activation while still
  // blocking programmatic calls during startup.
  return (
    navigator.userActivation.isActive === true ||
    navigator.userActivation.hasBeenActive === true
  );
}

function isIosWebKit() {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return false;
  }
  if (document?.documentElement?.dataset?.platform === "ios") return true;
  const ua = navigator.userAgent || "";
  const platform =
    navigator.userAgentData?.platform || navigator.platform || "";
  return (
    /iPhone|iPad|iPod/i.test(ua) ||
    /iPhone|iPad|iPod/i.test(platform) ||
    (/Mac/i.test(platform) && navigator.maxTouchPoints > 1)
  );
}

function ensureSafariHapticElements() {
  if (typeof document === "undefined" || !document.body) return null;
  let label = document.getElementById("safari-haptic-label");
  let trigger = document.getElementById("safari-haptic-trigger");
  if (!trigger || !label) {
    label = document.createElement("label");
    label.id = "safari-haptic-label";
    label.htmlFor = "safari-haptic-trigger";
    label.setAttribute("aria-hidden", "true");
    // Keep within viewport bounds (opacity: 0) so iOS WebKit does not skip offscreen hits.
    label.style.cssText =
      "position:fixed;opacity:0;pointer-events:none;left:0;top:0;width:1px;height:1px;margin:0;padding:0;overflow:hidden;z-index:-1;";
    trigger = document.createElement("input");
    trigger.id = "safari-haptic-trigger";
    trigger.type = "checkbox";
    trigger.setAttribute("switch", "");
    trigger.setAttribute("aria-hidden", "true");
    trigger.tabIndex = -1;
    label.appendChild(trigger);
    document.body.appendChild(label);
  }
  return { label, trigger };
}

function triggerSafariWebHaptic() {
  if (!isHapticsEnabled()) return false;
  if (!isIosWebKit()) return false;
  try {
    const els = ensureSafariHapticElements();
    if (!els) return false;
    els.label.click();
    return true;
  } catch {
    return false;
  }
}

/**
 * Returns true on iOS WebKit PWAs where haptic feedback relies on the hidden
 * `<input type="checkbox" switch>` workaround and must run inside a click
 * gesture rather than `pointerdown`.
 */
export function usesClickActivationForHaptics() {
  if (isNativePlatform()) return false;
  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    return false;
  }
  return isIosWebKit();
}

/**
 * Pre-warms native Capacitor haptics or pre-mounts the iOS Safari switch
 * element without firing a haptic pulse.
 */
export function prepareHaptics() {
  if (!isHapticsEnabled()) return;
  if (isNativePlatform()) {
    void getNativeHaptics().catch(() => {});
    return;
  }
  if (usesClickActivationForHaptics()) {
    try {
      ensureSafariHapticElements();
    } catch {
      // ignore
    }
  }
}

export function triggerHaptic(type = "light", options = {}) {
  if (!isHapticsEnabled()) return false;
  if (isNativePlatform()) {
    void getNativeHaptics()
      .then(async ({ Haptics, ImpactStyle, NotificationType }) => {
        if (type === "medium" || (typeof type === "number" && type > 10)) {
          return Haptics.impact({ style: ImpactStyle.Medium });
        }
        if (type === "heavy") {
          return Haptics.impact({ style: ImpactStyle.Heavy });
        }
        if (type === "success") {
          return Haptics.notification({ type: NotificationType.Success });
        }
        if (type === "warning" || type === "delete") {
          return Haptics.notification({ type: NotificationType.Warning });
        }
        if (type === "selection") {
          if (!nativeSelectionStartPromise) {
            nativeSelectionStartPromise = Haptics.selectionStart().catch(() => {
              nativeSelectionStartPromise = null;
            });
          }
          await nativeSelectionStartPromise;
          return Haptics.selectionChanged();
        }
        return Haptics.impact({ style: ImpactStyle.Light });
      })
      .catch(() => {});
    return true;
  }

  if (
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  ) {
    if (!hasWebUserActivation(options)) {
      return false;
    }
    try {
      const patterns = {
        keypad: 9,
        selection: 12,
        light: 18,
        medium: 35,
        heavy: 55,
        success: [20, 40, 28],
        warning: [30, 35, 20],
        delete: [32, 38, 18],
      };
      const pattern =
        typeof type === "number" ? Math.max(8, type) : patterns[type] || 18;
      return navigator.vibrate(pattern);
    } catch {
      return false;
    }
  }

  return triggerSafariWebHaptic();
}
