import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { target } from "./helpers/target";

// THE LANDING AND GUIDE SHORTCODES on the `everything` page: tutorial-banner,
// landing-hero, landing-split, tile-grid / tile, panel, latest-release and
// release-changelog. Reads the harness target's built HTML, so it runs for
// both brands. The release data is fixture/data/releases.yaml, whose header
// explains what each entry is for.

const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");
const PAGE = path.join(target.productRoot, "v2", "everything", "index.html");
const HAS_PAGE = IS_FIXTURE_TARGET && fs.existsSync(PAGE);

// The page embeds its own Markdown source for Copy-as-Markdown, which repeats
// the markers (an image's alt text, for one). Drop it so a marker is found in
// the rendered component.
function html(): string {
  return fs
    .readFileSync(PAGE, "utf8")
    .replace(/<script[^>]*type=["']text\/markdown["'][^>]*>[\s\S]*?<\/script>/gi, "");
}

function block(src: string, cls: string, marker: string): string {
  const i = src.indexOf(marker);
  expect(i, `${marker} not on the page`).toBeGreaterThan(-1);
  const start = src.lastIndexOf(`<div class="${cls}`, i);
  expect(start, `${marker} is not inside .${cls}`).toBeGreaterThan(-1);
  return src.slice(start, i + 2000);
}

test.describe("landing and guide shortcodes", () => {
  test.skip(!HAS_PAGE, "not the fixture target");

  test("replace-title=false keeps the theme's own title and renders no h1", () => {
    const src = html();
    const banner = block(src, "tutorial-banner", "MARKER_TUTORIAL_BANNER<");
    expect(banner).not.toContain("data-page-title");
    expect(banner).toMatch(/<p class="tutorial-banner-title">MARKER_TUTORIAL_BANNER</);
    const hero = block(src, "landing-hero", "MARKER_LANDING_HERO");
    expect(hero).not.toContain("data-page-title");
    expect(src.match(/<h1[\s>]/g)?.length, "exactly one h1, the theme's").toBe(1);
  });

  test("tutorial-banner: call to action, flow and logo art", () => {
    const src = html();
    const banner = block(src, "tutorial-banner", "MARKER_TUTORIAL_BANNER<");
    expect(banner).toMatch(/class="tutorial-banner-cta" href="\/test\/v2\/rebased\/#top"/);
    const flow = banner.match(/<ol class="tutorial-banner-flow"[\s\S]*?<\/ol>/)![0];
    expect([...flow.matchAll(/tutorial-banner-flow-title">([^<]*)</g)].map((m) => m[1])).toEqual([
      "Install",
      "Configure",
      "Verify",
    ]);
    expect([...flow.matchAll(/tutorial-banner-flow-arrow/g)].length, "an arrow between each pair of boxes").toBe(2);
    expect(flow).toContain('tutorial-banner-flow-caption">CLI or Helm<');
    const logo = block(src, "tutorial-banner", "MARKER_TUTORIAL_BANNER_LOGO");
    expect(logo, "art=logo inlines themeExtras.productMark").toMatch(/<svg class="tutorial-banner-logo"[^>]*data-fixture-product-mark/);
    expect(logo).toContain('class="tutorial-banner-badge"');
    expect(logo).not.toContain("tutorial-banner-stripes");
  });

  test("landing-hero: the drawn UI comes from its parameters", () => {
    const hero = block(html(), "landing-hero", "MARKER_LANDING_HERO");
    expect([...hero.matchAll(/landing-ui-item[^"]*"><i><\/i>([^<]*)</g)].map((m) => m[1])).toEqual([
      "Dashboard",
      "Agents",
      "Models",
    ]);
    expect(hero).toContain('landing-ui-item is-active"><i></i>Dashboard<');
    expect(hero).toContain("<span>Agents</span><b>42</b><small>42 ready</small>");
    expect(hero, "a tile with no caption has no small").toContain("<span>Models</span><b>6</b></div>");
    expect(hero).toMatch(/<svg class="landing-hero-mark"/);
  });

  test("landing-split: figure partial and inlined SVG image", () => {
    const src = html();
    expect(block(src, "landing-split", "MARKER_LANDING_SPLIT text")).toContain("data-fixture-figure");
    const img = block(src, "landing-split", "MARKER_LANDING_SPLIT_IMAGE");
    expect(img).toMatch(/<svg role="img" aria-label="Fixture image"[^>]*data-fixture-split-image/);
    expect(src).toContain("<strong>Markdown</strong>, with a <a href=\"https://example.com\"");
  });

  test("tile-grid and tile", () => {
    const grid = block(html(), "tile-grid", "MARKER_TILE_IMAGE");
    expect(grid).toContain('style="--tile-cols: 2;"');
    expect(grid).toMatch(/<a class="tile" href="\/test\/v2\/rebased\/">\s*<img class="tile-image" src="[^"]+\.webp" width="600" height="250"/);
    expect(grid).toContain('<span class="tile-note">5 minutes</span>');
    expect(grid).toMatch(/<a class="tile" href="\/test\/v2\/rebased\/">\s*<span class="tile-body">\s*<span class="tile-title">MARKER_TILE_TEXT/);
  });

  test("panel: a Markdown h2 with its anchor", () => {
    const src = html();
    // Hextra puts a heading's id on an inner span, not on the h2.
    expect(src).toMatch(/<div class="doc-panel">\s*<h2[^>]*>Panel fixture<span[^>]*id="panel-fixture"/);
    expect(src).toContain("MARKER_PANEL body in <strong>Markdown</strong>");
  });

  test("latest-release skips the prerelease and links notes and changelog", () => {
    const box = html().match(/<div class="latest-release[^"]*">[\s\S]*?<\/div>/)![0];
    expect(box).toContain('class="latest-release-tag" href="https://github.com/example/product/releases/tag/v1.2.0">v1.2.0<');
    expect(box).toContain('latest-release-date">November 2, 2026<');
    expect([...box.matchAll(/latest-release-link" href="([^"]*)">([^<]*)</g)].map((m) => m[2])).toEqual([
      "Release notes",
      "Changelog",
    ]);
  });

  test("release-changelog: one heading per stable release, notes inserted as HTML", () => {
    const src = html();
    // Hextra puts a heading's id on an inner span, not on the h2.
    expect(src).toMatch(/<h2[^>]*>v1\.2\.0<span[^>]*id="v120"/);
    expect(src, "limit=1 stops after the first stable release").not.toContain('id="v110"');
    expect(src, "prereleases are off by default").not.toContain('id="v130-rc1"');
    const body = src.match(/<div class="release-notes-body">[\s\S]*?<\/div>/)![0];
    expect(body).toContain("<h3>Features</h3>");
    expect(body, "the stored newline survives inside pre").toMatch(/helm upgrade(&#10;|\n)helm status/);
    // The theme's link render hook adds target and rel to the external link.
    expect(src).toMatch(/<a href="https:\/\/github\.com\/example\/product\/releases\/tag\/v1\.2\.0"[^>]*>View on GitHub<\/a>/);
  });
});
