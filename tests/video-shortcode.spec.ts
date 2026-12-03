import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { readFixture, TEST_PAGES } from "./helpers/fixture";
import { target } from "./helpers/target";

// The video shortcode (layouts/_shortcodes/video.html): a short, silent screen
// recording that opens a guide.
//
// The fixture's "Videos from the assets directory" section
// (assets/conrefs/test/everything.md) has two calls, each tagged in `title`:
//   MARKER_VIDEO_DEFAULT   src + title only. The poster comes from the .jpg
//                          beside the file, and `main` ships its own recording
//                          at video/main/demo.mp4 (the versioned override).
//   MARKER_VIDEO_NOPOSTER  no poster file; caption, width, and loop set.
//
// A src that does not exist renders nothing and logs a build warning. That case
// has no fixture call, because the warning would fail hugo-warnings.spec.ts.
//
// Static spec: reads the built HTML and the Markdown twin from disk, and checks
// that every published file the player points at exists (the "won't 404" check).

type Video = { tag: string; src: string; fallbackHref: string; figure: string };

function videos(html: string): Map<string, Video> {
  const out = new Map<string, Video>();
  for (const m of html.matchAll(/<figure class="?docs-video"?[^>]*>([\s\S]*?)<\/figure>/g)) {
    const figure = m[1];
    const tag = figure.match(/<video[^>]*>/)?.[0] ?? "";
    const marker = tag.match(/MARKER_VIDEO_[A-Z]+/)?.[0];
    if (!marker) continue;
    out.set(marker, {
      tag,
      figure,
      src: figure.match(/<source[^>]*src="?([^"\s>]+)/)?.[1] ?? "",
      fallbackHref: figure.match(/<a[^>]*href="?([^"\s>]+)/)?.[1] ?? "",
    });
  }
  return out;
}

const published = (url: string) => fs.existsSync(path.join(target.builtRoot, url));
const pages = TEST_PAGES.filter((p) => /everything\/?$/.test(p.urlPath) && p.version);

test.describe("video shortcode", () => {
  test("the fixture has everything pages to check", () => {
    expect(pages.length).toBeGreaterThan(0);
  });

  for (const page of pages) {
    test.describe(`${page.name}`, () => {
      const found = () => videos(readFixture(page.filePath));

      test("default call: a muted player that never plays by itself", () => {
        const v = found().get("MARKER_VIDEO_DEFAULT");
        expect(v, "player not rendered").toBeTruthy();
        expect(v!.tag).toMatch(/\scontrols(\s|>|=)/);
        expect(v!.tag).toMatch(/\smuted(\s|>|=)/);
        expect(v!.tag).toMatch(/\splaysinline(\s|>|=)/);
        expect(v!.tag, "a recording must not start without the reader").not.toMatch(/\sautoplay/);
        expect(v!.tag).not.toMatch(/\sloop(\s|>|=)/);
        expect(v!.tag).toMatch(/aria-label="MARKER_VIDEO_DEFAULT A short demo recording"/);
      });

      test("default call: the poster is the .jpg beside the file, and nothing preloads", () => {
        const v = found().get("MARKER_VIDEO_DEFAULT")!;
        const poster = v.tag.match(/poster="?([^"\s>]+)/)?.[1] ?? "";
        expect(poster).toMatch(/video\/demo\.jpg$/);
        expect(published(poster), `poster not published: ${poster}`).toBe(true);
        expect(v.tag).toMatch(/preload="?none/);
      });

      test("src resolves to a published file, with the version override on main", () => {
        const v = found().get("MARKER_VIDEO_DEFAULT")!;
        expect(published(v.src), `video not published: ${v.src}`).toBe(true);
        if (page.version === "main") expect(v.src).toMatch(/video\/main\/demo\.mp4$/);
        else expect(v.src).toMatch(/video\/demo\.mp4$/);
        expect(v.fallbackHref, "the fallback link must point at the same file").toBe(v.src);
      });

      test("no poster file: metadata preload, plus caption, width, and loop", () => {
        const v = found().get("MARKER_VIDEO_NOPOSTER");
        expect(v, "player not rendered").toBeTruthy();
        expect(v!.tag).not.toMatch(/\sposter=/);
        expect(v!.tag).toMatch(/preload="?metadata/);
        expect(v!.tag).toMatch(/\sloop(\s|>|=)/);
        expect(v!.tag).toMatch(/width:\s*480px/);
        expect(v!.figure).toMatch(/<figcaption[^>]*>MARKER_VIDEO_CAPTION with <strong>bold<\/strong> text<\/figcaption>/);
      });

      test("the Markdown twin carries a link to the video", () => {
        const md = page.filePath.replace(/\/index\.html$/, ".md");
        test.skip(!fs.existsSync(md), "this build publishes no Markdown twin");
        // The Markdown converter escapes the underscores of the marker.
        expect(readFixture(md)).toMatch(/\[Video: MARKER\\?_VIDEO\\?_DEFAULT A short demo recording\]\([^)]*video\/(main\/)?demo\.mp4\)/);
      });
    });
  }
});
