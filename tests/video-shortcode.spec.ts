import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { readFixture, TEST_PAGES, TEST_PRODUCT_ROOT } from "./helpers/fixture";
import { target } from "./helpers/target";

// The video shortcode (layouts/_shortcodes/video.html): a short, silent screen
// recording that opens a guide.
//
// The fixture's "Videos from the assets directory" section
// (assets/conrefs/test/everything.md) has nine calls, most tagged in `title`:
//   MARKER_VIDEO_DEFAULT   src + title only. The poster comes from the .jpg
//                          beside the file, and `main` ships its own recording
//                          at video/main/demo.mp4 (the versioned override).
//   MARKER_VIDEO_NOPOSTER  no poster file; caption, width, and loop set.
//   MARKER_VIDEO_LOCAL     named like a hosted video, but assets/video/ has the file,
//                          so the local file wins.
//   MARKER_VIDEO_HOSTED    a path that is not under assets/, so it resolves
//                          against params.videos.baseURL (set in the fixture configs).
//   MARKER_VIDEO_PAIR      an asset with a -dark file beside it: a player per theme.
//   MARKER_VIDEO_HOSTEDPAIR  a hosted video whose -dark file is in the index.
//   (no marker)            hosted/not-recorded.mp4, which the host's index does not
//                          list, so no player renders.
//   MARKER_VIDEO_URL       a full URL, with an explicit poster from assets/.
//   (no marker)            video/demo.mp4 a second time, which renders no second player.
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
// The folder on the videos host for each fixture version. v2 and main have no number behind
// them, so the slug is the folder. v1 depends on who builds the fixture: this repository's
// configs set releaseVersion "1.9.3" on v1, so its folder is the release line, "1.9". A consumer
// that builds the fixture with its own config and no releaseVersion gets the slug, "v1". The
// fixture's index lists hosted/demo.mp4 under both names, so the same assertions hold for both.
const OWN_FIXTURE = target.name.startsWith("docs-theme-extras-fixture");
const V1_FOLDERS = OWN_FIXTURE ? ["1.9"] : ["1.9", "v1"];
function folderOf(page: { version: string | null; filePath: string }): string {
  if (page.version !== "v1") return page.version!;
  // Every page has the "not recorded" call, whose comment names the folder that was looked in.
  const seen = readFixture(page.filePath).match(/<!-- video "hosted\/not-recorded\.mp4" is not on this site's videos host in "([^"]+)" -->/)?.[1] ?? "";
  expect(V1_FOLDERS, `v1 looked in an unexpected folder: "${seen}"`).toContain(seen);
  return seen;
}

const pages = TEST_PAGES.filter((p) => /everything\/?$/.test(p.urlPath) && p.version);
// A page that calls hosted/demo.mp4 itself (MARKER_VIDEO_WRAPPER), above reused content
// that calls it again (MARKER_VIDEO_REUSED). Built in v2 only, and read by direct path.
const ONCE_PAGE = path.join(TEST_PRODUCT_ROOT, "v2/video-once/index.html");

test.describe("video shortcode", () => {
  test("the fixture has everything pages to check", () => {
    expect(pages.length).toBeGreaterThan(0);
  });

  // The case the once-per-page rule exists for: a page names a video, and the content it
  // reuses names the same video. The page's own call comes first, so it is the one that shows.
  test("a video named by the page and by its reused content shows once", () => {
    test.skip(!fs.existsSync(ONCE_PAGE), "this build has no v2/video-once page");
    const html = readFixture(ONCE_PAGE);
    const players = [...html.matchAll(/<source[^>]*src="?([^"\s>]+)/g)].map((m) => m[1]);
    expect(players.filter((u) => u === "https://videos.example.test/docs/v2/hosted/demo.mp4").length, "players for the video").toBe(1);
    expect(videos(html).get("MARKER_VIDEO_WRAPPER"), "the page's own call must show").toBeTruthy();
    expect(html).not.toContain("MARKER_VIDEO_REUSED");
    expect(html).toContain("<!-- video \"hosted/demo.mp4\" is already on this page, so this call shows no second player -->");
    // A different video in the same reused content is not affected.
    expect(videos(html).get("MARKER_VIDEO_OTHER"), "an unrelated video must still show").toBeTruthy();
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

      test("a path that is not under assets/ plays from the site's videos base URL", () => {
        const v = found().get("MARKER_VIDEO_HOSTED");
        expect(v, "player not rendered").toBeTruthy();
        // The fixture sets params.videos.baseURL with a trailing slash, which must not double.
        // On the host, each docs version has its own folder, named by the release line.
        expect(v!.src).toBe(`https://videos.example.test/docs/${folderOf(page)}/hosted/demo.mp4`);
        expect(v!.fallbackHref).toBe(v!.src);
        // Nothing is fetched at build time, so the poster is assumed beside the video.
        expect(v!.tag).toContain(`poster="https://videos.example.test/docs/${folderOf(page)}/hosted/demo.jpg"`);
        expect(v!.tag).toMatch(/preload="?none/);
      });

      test("a file under assets/video/ wins over the videos host", () => {
        // src="local.mp4" is not an asset as written, but assets/video/local.mp4 is.
        const v = found().get("MARKER_VIDEO_LOCAL");
        expect(v, "player not rendered").toBeTruthy();
        expect(v!.src).toMatch(/video\/local\.mp4$/);
        expect(v!.src).not.toContain("videos.example.test");
        expect(published(v!.src), `video not published: ${v!.src}`).toBe(true);
      });

      test("a dark recording beside the light one gives a player per theme", () => {
        const html = readFixture(page.filePath);
        for (const [marker, light, dark] of [
          ["MARKER_VIDEO_PAIR", /video\/pair\.mp4$/, /video\/pair-dark\.mp4$/],
          ["MARKER_VIDEO_HOSTEDPAIR", /^https:\/\/videos\.example\.test\/docs\/(v2|main)\/hosted\/themed\.mp4$/, /^https:\/\/videos\.example\.test\/docs\/(v2|main)\/hosted\/themed-dark\.mp4$/],
        ] as const) {
          // The index has no v1 folder for the hosted pair: see the old-version test below.
          if (marker === "MARKER_VIDEO_HOSTEDPAIR" && page.version === "v1") continue;
          // The light player sits in .toggle-dark (shown in light mode), the dark one in
          // .toggle-light, the same classes reuse-image uses.
          const wrapped = [...html.matchAll(/<div class="?(toggle-dark|toggle-light)"?>\s*<figure class="?docs-video"?[^>]*>([\s\S]*?)<\/figure>/g)]
            .filter((m) => m[2].includes(marker));
          expect(wrapped.map((m) => m[1]), marker).toEqual(["toggle-dark", "toggle-light"]);
          const src = (fig: string) => fig.match(/<source[^>]*src="?([^"\s>]+)/)?.[1] ?? "";
          expect(src(wrapped[0][2]), marker).toMatch(light);
          expect(src(wrapped[1][2]), marker).toMatch(dark);
          // Each player has its own poster, and only the first carries the fallback link,
          // so the Markdown twin gets one link per video.
          expect(wrapped[1][2]).toMatch(/poster="?[^"\s>]*-dark\.jpg/);
          expect(wrapped[0][2]).toContain("<a ");
          expect(wrapped[1][2]).not.toContain("<a ");
        }
      });

      test("an old version with no recording of its own shows no player", () => {
        // The index lists the hosted pair for v2 and main only. v1 must not borrow them: a page
        // of an old version shows the UI of its own version, or nothing.
        const html = readFixture(page.filePath);
        const rendered = html.includes("MARKER_VIDEO_HOSTEDPAIR");
        expect(rendered).toBe(page.version !== "v1");
        if (page.version === "v1") {
          expect(html).toContain(`<!-- video "hosted/themed.mp4" is not on this site's videos host in "${folderOf(page)}" -->`);
        }
      });

      test("a recording with no dark version has one player and no theme wrapper", () => {
        const html = readFixture(page.filePath);
        for (const marker of ["MARKER_VIDEO_DEFAULT", "MARKER_VIDEO_HOSTED", "MARKER_VIDEO_URL"]) {
          const figures = [...html.matchAll(/(<div class="?toggle-(?:dark|light)"?>\s*)?<figure class="?docs-video"?[^>]*>([\s\S]*?)<\/figure>/g)]
            // The trailing space keeps MARKER_VIDEO_HOSTED from matching MARKER_VIDEO_HOSTEDPAIR.
            .filter((m) => m[2].includes(`${marker} `));
          expect(figures.length, marker).toBe(1);
          expect(figures[0][1], `${marker} must not be wrapped`).toBeUndefined();
        }
      });

      test("a video that the host's index does not list renders no player", () => {
        // Shared content can name a video that this site has not recorded. The fixture's
        // index (assets/video/index.json) lists hosted/demo.mp4 only.
        const html = readFixture(page.filePath);
        expect(html).not.toMatch(/(?:src|href|poster)="?[^"\s>]*hosted\/not-recorded\./);
        expect(html).not.toContain("A recording that this site has not made");
        expect(html).toContain(`<!-- video "hosted/not-recorded.mp4" is not on this site's videos host in "${folderOf(page)}" -->`);
      });

      test("a second call for the same video on the page shows no second player", () => {
        // The fixture's last call repeats video/demo.mp4 under another title.
        const html = readFixture(page.filePath);
        expect(html).not.toContain("A second call for the first recording");
        expect(html).toContain("<!-- video \"video/demo.mp4\" is already on this page, so this call shows no second player -->");
        expect(found().get("MARKER_VIDEO_DEFAULT"), "the first call must still show").toBeTruthy();
      });

      test("a full URL is used as written, with a poster from assets/", () => {
        const v = found().get("MARKER_VIDEO_URL");
        expect(v, "player not rendered").toBeTruthy();
        expect(v!.src).toBe("https://videos.example.test/elsewhere/demo.mp4");
        const poster = v!.tag.match(/poster="?([^"\s>]+)/)?.[1] ?? "";
        expect(poster).toMatch(/img\/test\/light\.svg$/);
        expect(published(poster), `poster not published: ${poster}`).toBe(true);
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
