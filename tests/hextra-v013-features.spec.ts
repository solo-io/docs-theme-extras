import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { target } from "./helpers/target";

// Features that arrived with Hextra v0.13 and need no extras code to work:
// the gallery shortcode (grid and carousel, with a PhotoSwipe lightbox),
// remote icons (`lucide:`, `tabler:`, `simple:`), and the four consumer page
// hooks the docs layouts now call. The point of this spec is that they KEEP
// working with this module's overrides in place, on every Hextra bump.
//
// This file reads the build output; hextra-v013-browser.spec.ts drives a
// browser. The fixture's everything page covers each under its own heading, next to
// related content: "Remote icons", "Image gallery (grid)" and "Image gallery
// (carousel)" under Images, and "Card with a remote icon" under Cards. Each
// carries markers. Other v0.13 behavior has its own specs:
//   - search dialog ............ search-results.spec.ts
//   - foldable alerts .......... custom-alert.spec.ts
//   - mermaid visible-only ..... mermaid-render.spec.ts

const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");
const EVERYTHING = target.pages.find((p) => /\/everything\/?$/.test(p.url))?.url ?? "";

// A built file for a site-absolute URL of an asset (an image, a script).
function assetFile(url: string): string {
  return path.join(target.builtRoot, url.replace(/^\/+/, ""));
}

function everythingHtml(): string {
  return fs.readFileSync(target.fileForUrl(EVERYTHING), "utf8");
}

// The HTML between two markers on the page.
function between(html: string, from: string, to: string): string {
  const i = html.indexOf(from);
  const j = html.indexOf(to, i + from.length);
  return i === -1 || j === -1 ? "" : html.slice(i, j);
}

test.describe("Hextra v0.13 features: build output", () => {
  test.skip(!IS_FIXTURE_TARGET || !EVERYTHING, "fixture-only: uses the everything page's gallery, remote-icon and card markers");

  test("gallery grid and carousel render every item, with images that were published", () => {
    const html = everythingHtml();
    const grid = html.match(/<div[^>]*class="?hextra-gallery hextra-gallery--grid[\s\S]*?MARKER_GALLERY_GRID_3[\s\S]*?<\/figure>/);
    expect(grid, "grid gallery missing").not.toBeNull();
    for (const n of [1, 2, 3]) expect(grid![0]).toContain(`MARKER_GALLERY_GRID_${n}`);

    const carousel = html.match(/<div[^>]*class="?hextra-gallery hextra-gallery--carousel[\s\S]*?MARKER_GALLERY_CAROUSEL_5[\s\S]*?<\/figure>/);
    expect(carousel, "carousel gallery missing").not.toBeNull();
    expect(carousel![0]).toMatch(/data-gallery-prev/);
    expect(carousel![0]).toMatch(/data-gallery-next/);

    // Every <img> in both galleries points at a file in the build.
    const srcs = [...(grid![0] + carousel![0]).matchAll(/<img[^>]*\ssrc="?([^"\s>]+)/g)].map((m) => m[1]);
    expect(srcs.length, "no gallery images").toBeGreaterThanOrEqual(8);
    for (const src of srcs) {
      const file = assetFile(src);
      expect(fs.existsSync(file), `gallery image not published: ${src}`).toBe(true);
    }
  });

  test("gallery tags survive reuse flattening (no entity inside a tag)", () => {
    // The everything page reaches the build through the `reuse` shortcode,
    // whose flatten turns newlines into `&#10;`. Hextra writes the gallery's
    // tags across several lines; encoded, `<a&#10;  href=…>` is an element
    // named `a&#10;` and the lightbox has no link to open
    // (utils/flatten-rendered.html collapses them to spaces).
    const html = everythingHtml();
    const i = html.indexOf("hextra-gallery--grid");
    const gallery = html.slice(html.lastIndexOf("<div", i), html.indexOf("MARKER_GALLERY_CAROUSEL_5", i));
    expect(gallery, "a gallery tag has an encoded newline inside it").not.toMatch(/<[a-z]+&#10;/i);
    expect(gallery).toMatch(/<a\s[^>]*class="?hextra-gallery__link/);
  });

  test("gallery ids are unique on the page", () => {
    // The ids come from the shortcode's .Ordinal, the scheme that collided for
    // nested tabs (see layouts/_shortcodes/tabs.html). Two galleries on one
    // page must still get two ids.
    const ids = [...everythingHtml().matchAll(/\sid="?(hextra-gallery-\d+)[\s">]/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThanOrEqual(2);
    expect(new Set(ids).size, `duplicate gallery ids: ${ids.join(", ")}`).toBe(ids.length);
  });

  test("PhotoSwipe is published with the site, not loaded from a CDN", () => {
    // Hextra fetches it at build time and self-hosts it. A <script> or <link>
    // to jsdelivr would mean a reader's browser depends on the CDN (and an
    // offline build would break).
    const html = everythingHtml();
    const refs = [...html.matchAll(/(?:src|href)="?([^"\s>]*photoswipe[^"\s>]*)/g)].map((m) => m[1]);
    expect(refs.length, "no PhotoSwipe assets on a page with a gallery").toBeGreaterThan(0);
    for (const ref of refs) {
      expect(ref, `PhotoSwipe loaded from another host: ${ref}`).not.toMatch(/^(https?:)?\/\//);
      expect(fs.existsSync(assetFile(ref)), `PhotoSwipe asset not published: ${ref}`).toBe(true);
    }
  });

  test("remote icons from lucide, tabler and simple-icons render inline, beside a built-in one", () => {
    const html = everythingHtml();
    const markers = ["MARKER_ICON_LUCIDE", "MARKER_ICON_TABLER", "MARKER_ICON_SIMPLE", "MARKER_ICON_BUILTIN", "MARKER_ICON_END"];
    for (let i = 0; i < markers.length - 1; i++) {
      const span = between(html, markers[i], markers[i + 1]);
      expect(span, `${markers[i]} missing`).not.toBe("");
      expect(span, `${markers[i]}: no inline <svg> after the marker`).toMatch(/<svg[\s>]/);
    }
  });

  test("a card's icon can be a remote icon", () => {
    const html = everythingHtml();
    const i = html.indexOf("MARKER_CARD_REMOTE_ICON");
    expect(i, "remote-icon card missing").toBeGreaterThan(-1);
    const card = html.slice(html.lastIndexOf("<a", i), i);
    expect(card, "the card has no inline <svg> icon").toMatch(/<svg[\s>]/);
  });

  test("the docs layouts call Hextra's four page hooks", () => {
    // Consumer hooks (custom/page-begin, content-begin, content-end, page-end).
    // This module ships no copies, so they render nothing in the fixture; a
    // regression would be a docs layout that stops calling them, which only
    // shows at source.
    for (const layout of ["layouts/docs/single.html", "layouts/docs/list.html"]) {
      const src = fs.readFileSync(path.join(__dirname, "..", layout), "utf8");
      for (const hook of ["page-begin", "content-begin", "content-end", "page-end"]) {
        expect(src, `${layout} does not call custom/${hook}.html`).toContain(`partial "custom/${hook}.html"`);
      }
    }
  });
});
