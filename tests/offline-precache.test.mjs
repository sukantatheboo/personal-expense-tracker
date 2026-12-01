import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { collectPrecacheAssets } from "../vite.config.js";

test("collectPrecacheAssets includes lazy JS/CSS chunks, images, and Latin fonts while skipping maps and non-Latin fonts", () => {
  const tempOutDir = mkdtempSync(join(tmpdir(), "spend-precache-"));
  try {
    const assetsDir = join(tempOutDir, "assets");
    mkdirSync(join(assetsDir, "nested"), { recursive: true });

    writeFileSync(
      join(tempOutDir, "index.html"),
      [
        '<script type="module" src="/personal-expense-tracker/assets/index-123.js"></script>',
        '<link rel="stylesheet" href="/personal-expense-tracker/assets/index-123.css">',
      ].join("\n"),
      "utf8",
    );

    const files = [
      "index-123.js",
      "index-123.css",
      "MonthEndBanner-BSRBqcOu.css",
      "MonthEndBanner-BxgPZhK1.js",
      "supabase-COGM1xz_.js",
      "visa-dOoS0ps1.png",
      "brac-bank-CFlmtEZV.svg",
      "manrope-latin-wght-normal-DHIcAJRg.woff2",
      "manrope-latin-ext-wght-normal-Ch3YOpNY.woff2",
      "manrope-cyrillic-wght-normal-Dvxsihut.woff2",
      "manrope-greek-wght-normal-DL7QRZyv.woff2",
      "manrope-vietnamese-wght-normal-usUDDRr7.woff2",
      "index-123.js.map",
      "nested/chunk-abc.js",
    ];
    for (const file of files) {
      writeFileSync(join(assetsDir, file), "stub", "utf8");
    }

    const result = collectPrecacheAssets(tempOutDir);

    assert.ok(result.includes("assets/index-123.js"));
    assert.ok(result.includes("assets/index-123.css"));
    assert.ok(result.includes("assets/MonthEndBanner-BSRBqcOu.css"));
    assert.ok(result.includes("assets/MonthEndBanner-BxgPZhK1.js"));
    assert.ok(result.includes("assets/supabase-COGM1xz_.js"));
    assert.ok(result.includes("assets/visa-dOoS0ps1.png"));
    assert.ok(result.includes("assets/brac-bank-CFlmtEZV.svg"));
    assert.ok(result.includes("assets/manrope-latin-wght-normal-DHIcAJRg.woff2"));
    assert.ok(result.includes("assets/manrope-latin-ext-wght-normal-Ch3YOpNY.woff2"));
    assert.ok(result.includes("assets/nested/chunk-abc.js"));

    assert.ok(!result.includes("assets/manrope-cyrillic-wght-normal-Dvxsihut.woff2"));
    assert.ok(!result.includes("assets/manrope-greek-wght-normal-DL7QRZyv.woff2"));
    assert.ok(!result.includes("assets/manrope-vietnamese-wght-normal-usUDDRr7.woff2"));
    assert.ok(!result.includes("assets/index-123.js.map"));
    assert.equal(new Set(result).size, result.length);
  } finally {
    rmSync(tempOutDir, { recursive: true, force: true });
  }
});
