export const CHROME_TOKENS = Object.freeze({
  splash: { light: "#161d2b", dark: "#161d2b" },
  welcome: { light: "#f3f2ec", dark: "#0d121b" },
  login: { light: "#f4f3ee", dark: "#08090d" },
  lock: { light: "#f4f3ee", dark: "#08080c" },
  home: { light: "#f4f3ee", dark: "#08080c" },
  activity: { light: "#f4f3ee", dark: "#08080c" },
  accounts: { light: "#f4f3ee", dark: "#08080c" },
  plans: { light: "#f4f3ee", dark: "#08080c" },
  settings: { light: "#f4f3ee", dark: "#08080c" },
});

const mq =
  typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-color-scheme: dark)")
    : null;

let current =
  typeof document !== "undefined" &&
  document.documentElement?.dataset?.screen &&
  CHROME_TOKENS[document.documentElement.dataset.screen]
    ? document.documentElement.dataset.screen
    : "splash";

let activeOverride = null;
const listeners = new Set();

function notifyListeners() {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore debug listener errors.
    }
  }
}

export function resolveChromeScheme(doc = typeof document !== "undefined" ? document : null, mediaQuery = mq) {
  const mode = doc?.documentElement?.dataset?.themeMode;
  if (mode === "light" || mode === "dark") {
    return mode;
  }
  return mediaQuery?.matches ? "dark" : "light";
}

function applyChromeValues({ screen, color, scheme, doc }) {
  if (!doc?.documentElement) return color;
  const root = doc.documentElement;
  const metas = doc.querySelectorAll('meta[name="theme-color"]');
  const firstMeta = metas[0] || null;
  const alreadyMatches =
    metas.length === 1 &&
    firstMeta &&
    !firstMeta.hasAttribute("media") &&
    firstMeta.content === color;
  if (!alreadyMatches && doc.head) {
    for (let i = 0; i < metas.length; i += 1) {
      metas[i].remove();
    }
    const freshMeta = doc.createElement("meta");
    freshMeta.name = "theme-color";
    freshMeta.content = color;
    doc.head.appendChild(freshMeta);
  }

  root.style.setProperty("--chrome-bg", color);
  if (root.style.backgroundColor) {
    root.style.removeProperty("background-color");
  }
  if (doc.body?.style?.backgroundColor) {
    doc.body.style.removeProperty("background-color");
  }

  const mode = root.dataset.themeMode;
  if (mode === "light" || mode === "dark") {
    root.style.colorScheme = mode;
  } else {
    root.style.colorScheme = "light dark";
  }

  root.dataset.theme = scheme;
  root.dataset.screen = screen;
  notifyListeners();
  return color;
}

export function setChrome(screen, options = {}) {
  const doc = options.doc ?? (typeof document !== "undefined" ? document : null);
  const mediaQuery = options.mediaQuery ?? mq;
  const normalizedScreen = CHROME_TOKENS[screen] ? screen : "home";
  current = normalizedScreen;

  if (activeOverride) {
    const scheme = resolveChromeScheme(doc, mediaQuery);
    return applyChromeValues({
      screen: activeOverride.screen,
      color: activeOverride.color,
      scheme,
      doc,
    });
  }

  const scheme = resolveChromeScheme(doc, mediaQuery);
  const isAndroid = doc?.documentElement?.dataset?.platform === "android";
  const tokenScreen =
    isAndroid && normalizedScreen === "splash" ? "home" : normalizedScreen;
  const color = CHROME_TOKENS[tokenScreen][scheme];
  return applyChromeValues({
    screen: normalizedScreen,
    color,
    scheme,
    doc,
  });
}

export function refreshChrome() {
  return setChrome(current);
}

export function setChromeOverride(color, screenName = "recap") {
  activeOverride = { color, screen: screenName };
  const scheme = resolveChromeScheme();
  return applyChromeValues({
    screen: screenName,
    color,
    scheme,
    doc: typeof document !== "undefined" ? document : null,
  });
}

export function clearChromeOverride() {
  activeOverride = null;
  return setChrome(current);
}

export function getChromeState() {
  const doc = typeof document !== "undefined" ? document : null;
  const scheme = resolveChromeScheme(doc, mq);
  const themeColorMeta = doc?.querySelector('meta[name="theme-color"]');
  return {
    screen: activeOverride ? activeOverride.screen : current,
    scheme,
    themeMode: doc?.documentElement?.dataset?.themeMode || "auto",
    themeColor: themeColorMeta?.content || "",
    chromeBg:
      doc?.documentElement?.style?.getPropertyValue("--chrome-bg").trim() || "",
  };
}

if (mq) {
  const onSchemeChange = () => setChrome(current);
  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", onSchemeChange);
  } else if (typeof mq.addListener === "function") {
    mq.addListener(onSchemeChange);
  }
}

export function mountChromeDebugOverlay() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return () => {};
  }
  let enabled = false;
  try {
    enabled =
      new URLSearchParams(window.location.search).get("debugChrome") === "1";
  } catch {
    enabled = false;
  }
  if (!enabled) return () => {};

  const existing = document.getElementById("spend-chrome-debug");
  if (existing) return () => {};

  const probe = document.createElement("div");
  probe.id = "spend-chrome-probe";
  probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = [
    "position:fixed",
    "top:0",
    "left:0",
    "width:0",
    "height:0",
    "visibility:hidden",
    "pointer-events:none",
    "padding:env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)",
  ].join(";");

  const box = document.createElement("aside");
  box.id = "spend-chrome-debug";
  box.setAttribute("aria-label", "Chrome debug overlay");
  box.style.cssText = [
    "position:fixed",
    "top:calc(env(safe-area-inset-top, 0px) + 8px)",
    "right:calc(env(safe-area-inset-right, 0px) + 8px)",
    "z-index:2147483647",
    "pointer-events:none",
    "padding:6px 8px",
    "border-radius:8px",
    "background:rgba(12,15,24,0.86)",
    "color:#f4f5f8",
    "border:1px solid rgba(255,255,255,0.18)",
    "font:600 10.5px/1.35 ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace",
    "white-space:pre",
    "box-shadow:0 4px 16px rgba(0,0,0,0.35)",
  ].join(";");

  const render = () => {
    const state = getChromeState();
    const cs = window.getComputedStyle(probe);
    box.textContent = [
      `scheme: ${state.scheme} (${state.themeMode})`,
      `screen: ${state.screen}`,
      `theme-color: ${state.themeColor || "none"}`,
      `insets: T=${cs.paddingTop} R=${cs.paddingRight} B=${cs.paddingBottom} L=${cs.paddingLeft}`,
    ].join("\n");
  };

  const attach = () => {
    if (!document.body) return;
    if (!probe.isConnected) document.body.appendChild(probe);
    if (!box.isConnected) document.body.appendChild(box);
    render();
  };

  if (document.body) {
    attach();
  } else {
    document.addEventListener("DOMContentLoaded", attach, { once: true });
  }

  listeners.add(render);
  window.addEventListener("resize", render, { passive: true });
  window.addEventListener("orientationchange", render, { passive: true });
  window.visualViewport?.addEventListener("resize", render, { passive: true });

  return () => {
    listeners.delete(render);
    window.removeEventListener("resize", render);
    window.removeEventListener("orientationchange", render);
    window.visualViewport?.removeEventListener("resize", render);
    probe.remove();
    box.remove();
  };
}
