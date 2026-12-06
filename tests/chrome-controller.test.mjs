import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { CHROME_TOKENS, resolveChromeScheme, setChrome } from "../src/chrome.js";

function createFakeDocument({ themeMode = "auto", metaCount = 1 } = {}) {
  const properties = new Map();
  const rootDataset = { themeMode };
  const metas = Array.from({ length: metaCount }, (_, idx) => {
    const attrs = idx === 0 ? new Set() : new Set(["media"]);
    return {
      name: "theme-color",
      content: "#000000",
      removed: false,
      hasAttribute: (k) => attrs.has(k),
      removeAttribute: (k) => attrs.delete(k),
      remove() {
        this.removed = true;
      },
    };
  });

  const head = {
    appendChild(node) {
      metas.push(node);
    },
  };

  const doc = {
    head,
    body: {
      style: {
        backgroundColor: "",
        removeProperty(prop) {
          if (prop === "background-color") this.backgroundColor = "";
        },
      },
    },
    documentElement: {
      dataset: rootDataset,
      style: {
        backgroundColor: "",
        colorScheme: "",
        setProperty(name, value) {
          properties.set(name, value);
        },
        getPropertyValue(name) {
          return properties.get(name) || "";
        },
        removeProperty(name) {
          if (name === "background-color") this.backgroundColor = "";
          properties.delete(name);
        },
      },
    },
    querySelectorAll(selector) {
      if (selector === 'meta[name="theme-color"]') {
        return metas.filter((m) => !m.removed);
      }
      return [];
    },
    createElement(tag) {
      assert.equal(tag, "meta");
      const attrs = new Set();
      return {
        name: "",
        content: "",
        removed: false,
        hasAttribute: (k) => attrs.has(k),
        removeAttribute: (k) => attrs.delete(k),
        remove() {
          this.removed = true;
        },
      };
    },
  };

  return { doc, metas };
}

test("Chrome tokens align across splash, lock, login, home, and welcome in light and dark modes", () => {
  assert.deepEqual(CHROME_TOKENS.splash, { light: "#161d2b", dark: "#161d2b" });
  assert.deepEqual(CHROME_TOKENS.lock, { light: "#f4f3ee", dark: "#08080c" });
  assert.deepEqual(CHROME_TOKENS.login, { light: "#f4f3ee", dark: "#08090d" });
  assert.deepEqual(CHROME_TOKENS.home, { light: "#f4f3ee", dark: "#08080c" });
  assert.deepEqual(CHROME_TOKENS.welcome, { light: "#f3f2ec", dark: "#0d121b" });
});

test("setChrome updates single theme-color meta, --chrome-bg, and data-screen atomically", () => {
  const { doc } = createFakeDocument({ themeMode: "auto", metaCount: 2 });
  const mq = { matches: false };

  // Splash in light mode stays navy and deduplicates meta[name="theme-color"]
  const splashColor = setChrome("splash", { doc, mediaQuery: mq });
  assert.equal(splashColor, "#161d2b");
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]').length, 1);
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]')[0].content, "#161d2b");
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]')[0].hasAttribute("media"), false);
  assert.equal(doc.documentElement.style.getPropertyValue("--chrome-bg"), "#161d2b");
  assert.equal(doc.documentElement.dataset.screen, "splash");
  assert.equal(doc.documentElement.dataset.theme, "light");

  // Handoff to lock in light mode
  const lockLight = setChrome("lock", { doc, mediaQuery: mq });
  assert.equal(lockLight, "#f4f3ee");
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]')[0].content, "#f4f3ee");
  assert.equal(doc.documentElement.style.getPropertyValue("--chrome-bg"), "#f4f3ee");
  assert.equal(doc.documentElement.dataset.screen, "lock");

  // System dark mode switch updates home screen chrome
  mq.matches = true;
  const homeDark = setChrome("home", { doc, mediaQuery: mq });
  assert.equal(homeDark, "#08080c");
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]')[0].content, "#08080c");
  assert.equal(doc.documentElement.style.getPropertyValue("--chrome-bg"), "#08080c");
  assert.equal(doc.documentElement.dataset.screen, "home");
  assert.equal(doc.documentElement.dataset.theme, "dark");

  // Android never sends #161d2b splash chrome; it resolves to light/dark home chrome
  doc.documentElement.dataset.platform = "android";
  doc.documentElement.dataset.themeMode = "light";
  assert.equal(setChrome("splash", { doc, mediaQuery: mq }), "#f4f3ee");
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]')[0].content, "#f4f3ee");
  doc.documentElement.dataset.themeMode = "dark";
  assert.equal(setChrome("splash", { doc, mediaQuery: mq }), "#08080c");
  assert.equal(doc.querySelectorAll('meta[name="theme-color"]')[0].content, "#08080c");
});

test("resolveChromeScheme honors explicit themeMode over system preference", () => {
  const { doc } = createFakeDocument({ themeMode: "light" });
  assert.equal(resolveChromeScheme(doc, { matches: true }), "light");
  doc.documentElement.dataset.themeMode = "dark";
  assert.equal(resolveChromeScheme(doc, { matches: false }), "dark");
  doc.documentElement.dataset.themeMode = "auto";
  assert.equal(resolveChromeScheme(doc, { matches: true }), "dark");
});

test("index.html and manifest.webmanifest satisfy PWA chrome invariants", () => {
  const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
  const themeColorMatches = html.match(/<meta\s+name="theme-color"/g) || [];
  assert.equal(themeColorMatches.length, 2);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /<meta\s+name="color-scheme"\s+content="light dark"/);
  assert.match(
    html,
    /<meta\s+name="theme-color"\s+content="#f4f3ee"\s+media="\(prefers-color-scheme: light\)"/,
  );
  assert.match(
    html,
    /<meta\s+name="theme-color"\s+content="#08080c"\s+media="\(prefers-color-scheme: dark\)"/,
  );
  assert.match(html, /<meta\s+name="apple-mobile-web-app-status-bar-style"\s+content="black-translucent"/);

  const manifest = JSON.parse(
    readFileSync(resolve(process.cwd(), "public/manifest.webmanifest"), "utf8"),
  );
  assert.equal(manifest.display, "standalone");
  // Omit static background_color and theme_color from manifest.webmanifest so
  // Android WebAPK does not fall back to #161d2b for the bottom navigation bar
  // across light and dark modes.
  assert.equal(Object.hasOwn(manifest, "background_color"), false);
  assert.equal(Object.hasOwn(manifest, "theme_color"), false);
});
