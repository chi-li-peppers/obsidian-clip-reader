import assert from "assert";
import Module from "module";
import path from "path";
import { fileURLToPath } from "url";
import esbuild from "esbuild";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const fakeObsidian = {
  Plugin: class {},
  PluginSettingTab: class {},
  Setting: class {},
  ItemView: class {},
  Notice: class {},
  TFile: class {},
  MarkdownRenderer: { render: async () => {} },
  normalizePath: (p) => String(p).replace(/\/+/g, "/").replace(/^\/|\/$/g, ""),
};

const origLoad = Module._load;
Module._load = function (req, ...rest) {
  return req === "obsidian" ? fakeObsidian : origLoad.call(this, req, ...rest);
};

const built = await esbuild.build({
  stdin: {
    contents: `
      export * from "./src/markdownUtils.ts";
      export * from "./src/types.ts";
    `,
    resolveDir: path.join(__dirname, ".."),
    loader: "ts",
  },
  bundle: true,
  write: false,
  format: "cjs",
  external: ["obsidian"],
});

const realRequire = Module.createRequire(import.meta.url);
const customRequire = (id) => (id === "obsidian" ? fakeObsidian : realRequire(id));
const mod = { exports: {} };
new Function("require", "module", "exports", built.outputFiles[0].text)(
  customRequire,
  mod,
  mod.exports
);
const lib = mod.exports;

// --- Reading time & frontmatter split
const sampleDoc = `---
title: "Deep Work Notes"
status: reading
reading_progress: 40
---

First paragraph with several words to test reading speed calculation.

Second paragraph about focus and deliberate practice.
`;

const { frontmatter, body } = lib.splitFrontmatter(sampleDoc);
assert.ok(frontmatter.includes("status: reading"));
assert.ok(body.startsWith("\nFirst paragraph"));

const est = lib.estimateReadingMinutes(sampleDoc, 200);
assert.ok(est.wordCount >= 16);
assert.strictEqual(est.minutes, 1);

// --- Apply highlight + margin note
const h1 = lib.applyHighlightToText(
  sampleDoc,
  "deliberate practice",
  "insight",
  "Key takeaway for daily routine"
);
assert.strictEqual(h1.applied, true);
assert.ok(
  h1.updated.includes(
    "==deliberate practice== %%clip-note:[insight] Key takeaway for daily routine%%"
  )
);

// Prevent double highlight
const hDup = lib.applyHighlightToText(h1.updated, "deliberate practice", "quote");
assert.strictEqual(hDup.applied, false);

// Second highlight without note
const h2 = lib.applyHighlightToText(h1.updated, "First paragraph", "quote");
assert.strictEqual(h2.applied, true);

// Extract highlights
const extracted = lib.extractHighlights(h2.updated);
assert.strictEqual(extracted.length, 2);
assert.strictEqual(extracted[0].text, "First paragraph");
assert.strictEqual(extracted[0].category, "quote");
assert.strictEqual(extracted[1].text, "deliberate practice");
assert.strictEqual(extracted[1].category, "insight");
assert.strictEqual(extracted[1].note, "Key takeaway for daily routine");

// Update margin note
const updatedNote = lib.updateHighlightNote(h2.updated, 0, "action", "Rewrite intro");
const extracted2 = lib.extractHighlights(updatedNote);
assert.strictEqual(extracted2[0].category, "action");
assert.strictEqual(extracted2[0].note, "Rewrite intro");

// Summary callout & upsert
const callout = lib.buildSummaryCallout(extracted2);
assert.ok(callout.includes("> [!summary] Highlights & Margin Notes"));
assert.ok(callout.includes("🟢 **Action:** First paragraph"));
assert.ok(callout.includes("*Note:* Rewrite intro"));

const withSummary = lib.upsertSummaryCallout(updatedNote, callout);
assert.ok(withSummary.includes("> [!summary] Highlights & Margin Notes"));
const withSummaryAgain = lib.upsertSummaryCallout(withSummary, callout);
assert.strictEqual(
  withSummaryAgain.split("> [!summary] Highlights & Margin Notes").length - 1,
  1,
  "upsert must replace existing summary without duplicating"
);

// Remove highlight
const removed = lib.removeHighlight(updatedNote, 0);
assert.strictEqual(lib.extractHighlights(removed).length, 1);
assert.ok(removed.includes("First paragraph"));

console.log("ClipReader tests passed!");
