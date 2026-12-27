import { execSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { posix, resolve } from "node:path";
import { defineConfig } from "vite";

function resolveGitCommit() {
  if (process.env.GITHUB_SHA) {
    return String(process.env.GITHUB_SHA).slice(0, 7);
  }
  try {
    return execSync("git rev-parse --short HEAD", {
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
  } catch {
    return "";
  }
}

function resolveGitCommitCount() {
  try {
    const count = Number(
      execSync("git rev-list --count HEAD", {
        stdio: ["ignore", "pipe", "ignore"],
      })
        .toString()
        .trim(),
    );
    if (Number.isFinite(count) && count > 1) return count;
    const runNumber = Number(process.env.GITHUB_RUN_NUMBER);
    if (Number.isFinite(runNumber) && runNumber > 0) return runNumber;
    return Number.isFinite(count) && count > 0 ? count : 0;
  } catch {
    const runNumber = Number(process.env.GITHUB_RUN_NUMBER);
    return Number.isFinite(runNumber) && runNumber > 0 ? runNumber : 0;
  }
}

function readPackageVersion() {
  try {
    const pkg = JSON.parse(
      readFileSync(resolve(process.cwd(), "package.json"), "utf8"),
    );
    const rawVersion = String(pkg.version || "2.0.0").trim();
    const parts = rawVersion.split(".");
    const commitCount = resolveGitCommitCount();
    if (parts.length >= 2 && commitCount > 0) {
      const major = parts[0] || "2";
      const minor = parts[1] || "0";
      const explicitPatch = Number(parts[2]) || 0;
      const patch = explicitPatch > commitCount ? explicitPatch : commitCount;
      return `${major}.${minor}.${patch}`;
    }
    return rawVersion || "2.0.0";
  } catch {
    return "2.0.0";
  }
}

function createVersionManifest() {
  const pkgVer = readPackageVersion();
  const commit = resolveGitCommit();
  const timestamp = Date.now();
  const iso = new Date(timestamp).toISOString();
  const id = `${pkgVer}${commit ? `-${commit}` : ""}-${timestamp}`;
  return {
    buildId: id,
    version: pkgVer,
    commit: commit || null,
    builtAt: iso,
  };
}

const versionManifest = createVersionManifest();
const { buildId, version: pkgVersion, commit: gitCommit, builtAt } =
  versionManifest;

function walkAssetPaths(dirPath, prefix = "assets") {
  if (!existsSync(dirPath)) return [];
  const entries = readdirSync(dirPath, { withFileTypes: true });
  const results = [];
  for (const entry of entries) {
    const relPath = posix.join(prefix, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkAssetPaths(resolve(dirPath, entry.name), relPath));
      continue;
    }
    if (!entry.isFile()) continue;
    if (entry.name.endsWith(".map")) continue;
    // Keep only Latin Manrope font subsets to avoid precaching unused script glyphs.
    if (
      entry.name.startsWith("manrope-") &&
      entry.name.endsWith(".woff2") &&
      !entry.name.startsWith("manrope-latin")
    ) {
      continue;
    }
    results.push(relPath);
  }
  return results;
}

/**
 * Collects all built shell and lazy-loaded assets (JS, CSS, images, Latin fonts)
 * so the service worker precaches dynamic chunks before offline visits.
 */
export function collectPrecacheAssets(resolvedOutDir) {
  const indexAssets = [];
  const indexHtmlPath = resolve(resolvedOutDir, "index.html");
  if (existsSync(indexHtmlPath)) {
    const html = readFileSync(indexHtmlPath, "utf8");
    const matches = html.matchAll(
      /(?:src|href)=["'](?:\.\/|\/personal-expense-tracker\/|\/)?(assets\/[^"'?#]+)["']/g,
    );
    indexAssets.push(...Array.from(matches, (m) => m[1]).filter(Boolean));
  }
  const builtAssets = walkAssetPaths(resolve(resolvedOutDir, "assets"));
  return [...new Set([...indexAssets, ...builtAssets])].sort();
}

function buildProductionCsp(html) {
  const inlineScriptHashes = [];
  const scriptRegex = /<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = scriptRegex.exec(html)) !== null) {
    const content = match[1];
    if (content && content.trim()) {
      const hash = createHash("sha256").update(content, "utf8").digest("base64");
      inlineScriptHashes.push(`'sha256-${hash}'`);
    }
  }

  const connectOrigins = new Set([
    "'self'",
    "https://*.supabase.co",
    "wss://*.supabase.co",
    "https://fonts.googleapis.com",
    "https://fonts.gstatic.com",
  ]);
  const envSupabaseUrl = process.env.VITE_SUPABASE_URL;
  if (envSupabaseUrl) {
    try {
      const parsed = new URL(envSupabaseUrl);
      connectOrigins.add(parsed.origin);
      if (parsed.protocol === "https:") {
        connectOrigins.add(`wss://${parsed.host}`);
      } else if (parsed.protocol === "http:") {
        connectOrigins.add(`ws://${parsed.host}`);
      }
    } catch {
      // ignore invalid env URL
    }
  }

  const scriptSrc = ["'self'", ...new Set(inlineScriptHashes)].join(" ");
  return [
    "default-src 'self'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "media-src 'self'",
    `connect-src ${[...connectOrigins].join(" ")}`,
    "worker-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join("; ");
}

function spendBuildVersionPlugin() {
  let outDir = "dist";
  let isBuild = false;
  return {
    name: "spend-build-version",
    configResolved(config) {
      outDir = config.build.outDir || "dist";
      isBuild = config.command === "build";
    },
    transformIndexHtml: {
      order: "post",
      handler(html) {
        if (!isBuild) return html;
        if (/http-equiv=["']Content-Security-Policy["']/i.test(html)) {
          return html;
        }
        const csp = buildProductionCsp(html);
        return [
          {
            tag: "meta",
            attrs: {
              "http-equiv": "Content-Security-Policy",
              content: csp,
            },
            injectTo: "head-prepend",
          },
        ];
      },
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const cleanUrl = (req.url || "").split("?")[0];
        if (cleanUrl.endsWith("/version.json") || cleanUrl === "/version.json") {
          res.setHeader("Content-Type", "application/json; charset=utf-8");
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          res.end(JSON.stringify(versionManifest, null, 2));
          return;
        }
        next();
      });
    },
    configurePreviewServer(server) {
      const buildBase = "/personal-expense-tracker";
      server.middlewares.use((req, _res, next) => {
        if (typeof req.url === "string") {
          if (req.url === buildBase) {
            req.url = "/";
          } else if (req.url.startsWith(`${buildBase}?`)) {
            req.url = `/${req.url.slice(buildBase.length)}`;
          } else if (req.url.startsWith(`${buildBase}/`)) {
            req.url = req.url.slice(buildBase.length);
          }
        }
        next();
      });
    },
    closeBundle() {
      try {
        const resolvedOutDir = resolve(process.cwd(), outDir);
        if (!existsSync(resolvedOutDir)) return;

        writeFileSync(
          resolve(resolvedOutDir, "version.json"),
          `${JSON.stringify(versionManifest, null, 2)}\n`,
          "utf8",
        );

        const swPath = resolve(resolvedOutDir, "sw.js");
        if (existsSync(swPath)) {
          let precacheAssets = [];
          try {
            precacheAssets = collectPrecacheAssets(resolvedOutDir);
          } catch {
            precacheAssets = [];
          }

          const swSource = readFileSync(swPath, "utf8");
          const stampedSw = swSource
            .replace(
              /const CACHE_NAME = ["'][^"']*["'];/,
              `const CACHE_NAME = ${JSON.stringify(`spend-shell-${buildId}`)};`,
            )
            .replace(
              /const SW_BUILD_ID = ["'][^"']*["'];/,
              `const SW_BUILD_ID = ${JSON.stringify(buildId)};`,
            )
            .replace(
              /const SW_VERSION = ["'][^"']*["'];/,
              `const SW_VERSION = ${JSON.stringify(pkgVersion)};`,
            )
            .replace(
              /const SW_COMMIT = ["'][^"']*["'];/,
              `const SW_COMMIT = ${JSON.stringify(gitCommit || "")};`,
            )
            .replace(
              /const SW_BUILT_AT = ["'][^"']*["'];/,
              `const SW_BUILT_AT = ${JSON.stringify(builtAt)};`,
            )
            .replace(
              /const PRECACHE_ASSETS = \[[^\]]*\];/,
              `const PRECACHE_ASSETS = ${JSON.stringify(precacheAssets)};`,
            );
          writeFileSync(swPath, stampedSw, "utf8");
        }
      } catch (error) {
        console.warn("Could not write build version artifacts:", error);
      }
    },
  };
}

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/personal-expense-tracker/" : "/",
  define: {
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __APP_VERSION__: JSON.stringify(pkgVersion),
    __APP_COMMIT__: JSON.stringify(gitCommit || ""),
    __APP_BUILT_AT__: JSON.stringify(builtAt),
  },
  plugins: [spendBuildVersionPlugin()],
  optimizeDeps: {
    include: ["lucide-react", "@capacitor/app"],
  },
  oxc: {
    jsx: {
      runtime: "automatic",
    },
  },
  build: {
    target: "es2022",
    cssMinify: true,
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("@supabase/")) {
            return "supabase";
          }
          if (id.includes("@capacitor/")) {
            return "capacitor";
          }
          if (id.includes("lucide-react")) {
            return "icons";
          }
          if (
            id.includes("/react/") ||
            id.includes("/react-dom/") ||
            id.includes("/scheduler/")
          ) {
            return "react-vendor";
          }
          return undefined;
        },
      },
    },
  },
}));
