import test from "node:test";
import assert from "node:assert/strict";
import {
  prepareHaptics,
  triggerHaptic,
  usesClickActivationForHaptics,
} from "../src/haptics.js";
import { setHapticsEnabled } from "../src/data.js";

function installMockBrowser({
  userAgent = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0.0.0 Mobile Safari/537.36",
  platform = "Linux armv8l",
  maxTouchPoints = 5,
  hasVibrate = true,
  hasBeenActive = false,
  isActive = false,
  datasetPlatform = "",
} = {}) {
  const storage = new Map();
  const elementsById = new Map();
  const appended = [];
  const vibrateCalls = [];
  let switchClicks = 0;

  const makeEl = (tag) => {
    const attrs = new Map();
    const children = [];
    const el = {
      tagName: tag.toUpperCase(),
      id: "",
      htmlFor: "",
      type: "",
      tabIndex: 0,
      style: { cssText: "" },
      children,
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      appendChild(child) {
        children.push(child);
        if (child.id) elementsById.set(child.id, child);
        return child;
      },
      click() {
        if (el.id === "safari-haptic-label") {
          switchClicks += 1;
        }
      },
    };
    return el;
  };

  const doc = {
    documentElement: {
      dataset: datasetPlatform ? { platform: datasetPlatform } : {},
    },
    body: {
      appendChild(child) {
        appended.push(child);
        if (child.id) elementsById.set(child.id, child);
        for (const c of child.children) {
          if (c.id) elementsById.set(c.id, c);
        }
        return child;
      },
    },
    getElementById(id) {
      return elementsById.get(id) ?? null;
    },
    createElement: makeEl,
  };

  const nav = {
    userAgent,
    platform,
    maxTouchPoints,
    userActivation: { hasBeenActive, isActive },
  };
  if (hasVibrate) {
    nav.vibrate = (pattern) => {
      vibrateCalls.push(pattern);
      return true;
    };
  }

  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => (storage.has(k) ? storage.get(k) : null),
      setItem: (k, v) => storage.set(k, String(v)),
      removeItem: (k) => storage.delete(k),
    },
  });
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: doc,
  });
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {},
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: nav,
  });

  setHapticsEnabled(true);

  return {
    vibrateCalls,
    getSwitchClicks: () => switchClicks,
    getLabel: () => elementsById.get("safari-haptic-label"),
    getTrigger: () => elementsById.get("safari-haptic-trigger"),
    setUserActivation(next) {
      nav.userActivation = next;
    },
  };
}

test("Android PWA: crisp 9ms keypad pulse fires on first user gesture and blocks unactivated calls", () => {
  const env = installMockBrowser({
    hasVibrate: true,
    hasBeenActive: false,
    isActive: false,
  });

  assert.equal(usesClickActivationForHaptics(), false);

  // Programmatic call before any gesture must stay silent.
  assert.equal(triggerHaptic("keypad"), false);
  assert.deepEqual(env.vibrateCalls, []);

  // Direct pointer/click user gesture succeeds even on the very first digit tap.
  assert.equal(triggerHaptic("keypad", { fromUserGesture: true }), true);
  assert.deepEqual(env.vibrateCalls, [9]);

  // Respects user disabling haptics in settings.
  setHapticsEnabled(false);
  assert.equal(triggerHaptic("keypad", { fromUserGesture: true }), false);
  assert.deepEqual(env.vibrateCalls, [9]);
});

test("iOS PWA: pre-mounts switch elements without firing and triggers click-activated Taptic switch", () => {
  const env = installMockBrowser({
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1",
    platform: "iPhone",
    hasVibrate: false,
    datasetPlatform: "ios",
  });

  assert.equal(usesClickActivationForHaptics(), true);

  prepareHaptics();
  const label = env.getLabel();
  const trigger = env.getTrigger();
  assert.ok(label, "expected hidden safari-haptic-label to be mounted");
  assert.ok(trigger, "expected hidden safari-haptic-trigger to be mounted");
  assert.equal(trigger.type, "checkbox");
  assert.equal(trigger.getAttribute("switch"), "");
  assert.match(label.style.cssText, /left:0;top:0/);
  assert.equal(env.getSwitchClicks(), 0);

  assert.equal(triggerHaptic("keypad", { fromUserGesture: true }), true);
  assert.equal(env.getSwitchClicks(), 1);
});
