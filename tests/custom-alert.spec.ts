import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { TEST_PRODUCT_ROOT } from "./helpers/fixture";
import { target } from "./helpers/target";

// Guards the theme's built-in custom GitHub-style alert type, [!SOLO]
// (components/github-style-alert.html + data/icons.yaml). This needs NO
// consumer config — the fixture declares no themeExtras.alertTypes, so this
// proves a bare consumer gets it. The `everything` conref's "Callouts - Github
// default styling" section carries a `> [!SOLO]` alert alongside the five
// built-in GitHub types.
//
// Also implicitly covers: render-blockquote-alert must NOT warn on these
// (they're in the supported list), and the icons resolve from the theme-shipped
// data (the fixture ships none of its own).
//
// Fixture-only; server-rendered markup read statically.

const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");

// The everything page is per-version; any version's copy carries the same
// conref content. Use the first version whose everything page was built.
function everythingPage(): string | null {
  for (const v of target.versions) {
    const p = path.join(TEST_PRODUCT_ROOT, v, "everything", "index.html");
    if (fs.existsSync(p)) return p;
  }
  return null;
}

test.describe("built-in custom alert types (solo)", () => {
  test.skip(
    !IS_FIXTURE_TARGET,
    "fixture-only: relies on the everything alerts + theme-shipped icons",
  );

  const filePath = everythingPage();

  test("[!SOLO] renders the Solo label, logo SVG, and green style", () => {
    test.skip(!filePath, "no everything page built");
    const html = fs.readFileSync(filePath!, "utf8");
    expect(html, "Solo alert label missing").toContain("Solo Enterprise for Istio");
    // The solo logo SVG (from the theme's data/icons.yaml) rendered inline.
    expect(html, "solo logo SVG missing").toContain('viewBox="0 0 84 84"');
    // Hextra's alert markup. `solo` has no color rule in Hextra's alert.css,
    // so it takes the base `.hextra-alert` color, which is green (matches the
    // production ambientmesh rendering).
    expect(html, "hextra-alert markup missing").toContain('data-alert="solo"');
  });

  test("[!SUCCESS] renders the Success label, check icon, and green style", () => {
    test.skip(!filePath, "no everything page built");
    const html = fs.readFileSync(filePath!, "utf8");
    // Isolate the SUCCESS alert box so assertions can't pass on some other type.
    const i = html.indexOf('data-alert-type="SUCCESS"');
    expect(i, "SUCCESS alert missing").toBeGreaterThan(-1);
    const block = html.slice(i, i + 900);
    expect(block, "Success label missing").toContain('<span class="hextra-alert-title-text">Success</span></p>');
    // Hextra's check-circle heroicon (the theme ships no success-specific icon
    // of its own; it resolves from the transitively-mounted hextra icons.yaml).
    expect(block, "check-circle SVG missing").toContain("M9 12l2 2 4-4m6 2a9 9");
    // No color rule for `success` in Hextra's alert.css, so it takes the base
    // `.hextra-alert` green, the same as tip and solo.
    expect(block, "hextra-alert markup missing").toContain('class="hextra-alert"');
  });

  // Copy-as-markdown / .md-output round-trip. The copy-markdown pipeline
  // reconstructs alerts back into `> [!TYPE]` (a styled div would otherwise
  // flatten to a bare label + text). Standard types survive as themselves;
  // CUSTOM types downgrade to their `copyAs` native type (solo → tip) so the
  // exported markdown renders as an alert on GitHub instead of an inert
  // `[!SOLO]` blockquote. Read the page's embedded copy-md-source and verify.
  test("alerts round-trip in copy-md; custom types downgrade to a native type", () => {
    test.skip(!filePath, "no everything page built");
    const html = fs.readFileSync(filePath!, "utf8");
    const m = html.match(
      /<script[^>]*class="copy-md-source"[^>]*>([\s\S]*?)<\/script>/,
    );
    test.skip(!m, "no copy-md-source on this page");
    const md = m![1]
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&amp;/g, "&");
    // Standard types survive as themselves.
    for (const marker of ["> [!NOTE]", "> [!WARNING]", "> [!TIP]"]) {
      expect(md, `copy-md lost ${marker}`).toContain(marker);
    }
    // Custom types must NOT leak their theme-only marker (GitHub wouldn't
    // render `[!SOLO]` / `[!SUCCESS]`); both downgrade to their native `copyAs`
    // (tip) above.
    expect(md, "copy-md leaked [!SOLO]").not.toContain("[!SOLO]");
    expect(md, "copy-md leaked [!SUCCESS]").not.toContain("[!SUCCESS]");
    // A foldable alert (`> [!WARNING]- Title`) exports like any other alert:
    // the toggle button is dropped and the body stays.
    // (HTMLToMarkdown escapes the underscores in the markers.)
    expect(md, "copy-md lost the foldable alert body").toMatch(/> \[!WARNING\]\n> MARKER\\?_FOLD\\?_BODY/);
    expect(md, "copy-md kept the fold toggle").not.toMatch(/MARKER\\?_FOLD\\?_TITLE/);
    // Canonical form: no blank `>` line directly after a marker.
    expect(
      /\[![A-Za-z]+\]\n>\s*\n/.test(md),
      "copy-md has a blank `>` line between the alert marker and its body",
    ).toBe(false);
  });

  test("foldable alert renders collapsed behind a toggle (Hextra v0.13)", () => {
    test.skip(!filePath, "no everything page built");
    const html = fs.readFileSync(filePath!, "utf8");
    const i = html.indexOf('data-alert-fold="-"');
    expect(i, "foldable alert missing").toBeGreaterThan(-1);
    const block = html.slice(html.lastIndexOf("<div", i), i + 2000);
    expect(block).toContain('data-alert="warning"');
    expect(block).toMatch(/<button type="button" class="hextra-alert-toggle" aria-expanded="false">/);
    expect(block).toContain("MARKER_FOLD_TITLE");
    expect(block).toContain('<div class="hextra-alert-content-inner">');
    // Still one line: no newline between the opening tag and the body.
    expect(block.slice(0, block.indexOf("MARKER_FOLD_BODY"))).not.toContain("\n");
  });
});
