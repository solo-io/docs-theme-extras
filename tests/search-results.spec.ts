import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { target } from "./helpers/target";

// End-to-end search behavior in assets/js/flexsearch.js. search-visible-versions
// covers the version set the bundle is BUILT with; this covers what a reader sees
// after typing into the box.
//
// WHY THIS EXISTS. On agentgateway.dev (2,805 pages across 10 version trees in one
// 18.5 MB search-data.json) typing into search froze the page and then showed
// "No results found" for every query. Three causes:
//
//   1. A keyup that fired while the index was still loading searched the empty
//      index, rendered "No results found", and never re-ran once it loaded.
//   2. Every version tree was indexed, including versions the results filter
//      hides anyway, which blocked the main thread for 3+ seconds on first focus.
//   3. The per-page section lookup passed no `limit`, and FlexSearch applies the
//      default of 100 across the whole index before narrowing to the page's tag,
//      so every page past the first hundred matching sections came back empty.
//      Separately, the page search capped candidates at `maxPageResults` (50)
//      BEFORE it preferred the current version, so other versions' copies and
//      blog posts filled the cap.
//
// LATER, ON THE DOCS HUB. agentgateway's six trees still came to 18 MB in one
// file, and the first results took about 3.5 s after focusing the box, which
// read as search being broken. So the index is now one file per version tree
// (utils/search-data-by-version.html), the current tree loads first and the
// other listable trees load behind it, the index builds when the page goes idle
// rather than on focus, and the panel says "Loading search…" while it builds.
//
// The fixture is too small to show 2 or 3 on its own, and its `v1`/`v2` trees read
// as unversioned (`getVersionFromURL` only recognizes `main`, `latest`, `next`,
// and `N.N`-style segments). So the "large index" tests pad the real search
// data in flight with probe pages, and run from the `main` tree, which IS
// recognized and is in the dropdown. A probe goes in the file of its own
// version tree, and a probe in a tree the fixture doesn't have gets a fake file
// added to the bundle's map of files.
//
// Main-thread cost isn't asserted: it depends on the machine. Measured against
// the production agentgateway.dev bundle with the CPU throttled 4x, the longest
// task while typing "how to configure the gateway" was about 70 ms. Running one
// tagged section search per page instead took 18 seconds of main thread.

const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");
const PAGE = "/test/v2/everything/";
const MAIN_PAGE = "/test/main/everything/";
const SEARCH_DATA = /search-data[^/]*\.json$/;

function built(url: string): boolean {
  try {
    return fs.existsSync(target.fileForUrl(url));
  } catch {
    return false;
  }
}

async function typeQuery(page: Page, query: string) {
  const input = page.locator(".hextra-search-input:visible").first();
  await input.click();
  await input.pressSequentially(query);
  return input;
}

test.describe("search results", () => {
  test.skip(!IS_FIXTURE_TARGET, "names fixture pages and versions");

  test.describe("index load", () => {
    test.skip(!built(PAGE), `${PAGE} is not in this build`);

    test("a query typed while the index loads still renders results", async ({ page }) => {
      // Hold the index back so every keystroke lands before it loads. On a
      // fixture this small the fetch would otherwise race the typing, and the
      // regression in cause 1 would only show up some of the time.
      await page.route(SEARCH_DATA, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await route.continue();
      });
      await page.goto(PAGE);
      await typeQuery(page, "everything");

      const results = page.locator(".hextra-search-results:visible");
      await expect(
        results.locator('a[href*="/v2/everything/"]').first(),
        "the current version's page never showed up: the keyups that fired before " +
          "the index loaded searched an empty index and nothing re-ran afterwards",
      ).toBeVisible({ timeout: 10_000 });
      await expect(results.locator(".hextra-search-no-result")).toHaveCount(0);
    });

    test("results don't pop open after the reader has clicked away", async ({ page }) => {
      // search() awaits the index. If the reader clicks into the article while
      // it loads, the results were dismissed, and rendering when the load
      // finishes would open the panel over whatever they moved on to.
      let loaded = false;
      await page.route(SEARCH_DATA, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await route.continue();
        loaded = true;
      });
      await page.goto(PAGE);
      await typeQuery(page, "everything");
      await page.locator("main h1, article h1, h1").first().click();
      await expect.poll(() => loaded, { timeout: 10_000 }).toBe(true);
      // Give the pending search() time to finish and (wrongly) render.
      await page.waitForTimeout(500);

      await expect(
        page.locator(".hextra-search-results:visible"),
        "the results panel opened after focus had left the search box",
      ).toHaveCount(0);
    });

    test("a failed index load is retried on the next keystroke", async ({ page }) => {
      // The load promise is cached so every caller shares one build. Caching a
      // REJECTED promise would leave search dead for the rest of the page view,
      // with every keyup awaiting the same failure.
      const requests = new Map<string, number>();
      let failedUrl = "";
      await page.route(SEARCH_DATA, async (route) => {
        const url = route.request().url();
        requests.set(url, (requests.get(url) ?? 0) + 1);
        if (!failedUrl) {
          failedUrl = url;
          return route.fulfill({ status: 503, body: "unavailable" });
        }
        await route.continue();
      });
      // Listen before loading the page: the idle-time preload can be the load
      // that fails, before anything is typed.
      const failed = page.waitForEvent("console", (m) => m.text().includes("Search index failed to load"));
      await page.goto(PAGE);
      // Wait for the failure to land before the next keystroke. A keyup that
      // fires while the failing load is still in flight awaits that same load,
      // and would leave the test with nothing to retry it.
      const input = await typeQuery(page, "everythin");
      await failed;
      await input.press("g");

      const results = page.locator(".hextra-search-results:visible");
      await expect(
        results.locator('a[href*="/v2/everything/"]').first(),
        "search stayed dead after one failed load of the search data",
      ).toBeVisible({ timeout: 10_000 });
      expect(requests.get(failedUrl), "the file that failed was not fetched again").toBe(2);
    });

    test("the panel says the index is loading instead of staying empty", async ({ page }) => {
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route(SEARCH_DATA, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(PAGE);
      await typeQuery(page, "everything");

      const results = page.locator(".hextra-search-results:visible");
      await expect(
        results.locator(".hextra-search-loading"),
        "nothing told the reader the index was still loading",
      ).toBeVisible({ timeout: 5_000 });

      release();
      await expect(results.locator('a[href*="/v2/everything/"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(results.locator(".hextra-search-loading")).toHaveCount(0);
    });

    test("the index loads when the page is idle, before the box is focused", async ({ page }) => {
      const loaded = page.waitForRequest(SEARCH_DATA, { timeout: 10_000 });
      await page.goto(PAGE);
      await loaded;
      // Nothing was focused or typed, so only the preload could have asked.
      await expect(page.locator(".hextra-search-input:focus")).toHaveCount(0);
    });
  });

  test.describe("large index", () => {
    test.skip(!built(MAIN_PAGE), `${MAIN_PAGE} is not in this build`);

    // A word that appears in no fixture page, so only the probes match it.
    const PROBE = "zqxprobe";

    type Entry = { title: string; data: Record<string, string> };
    const probePage = (title: string, sections = 1): Entry => ({
      title,
      data: Object.fromEntries(
        Array.from({ length: sections }, (_, i) => [`s${i}#Section ${i}`, `${PROBE} ${title}`]),
      ),
    });

    const BUNDLE = /\/en\.search\.min\.[^/]*\.js$/;

    // The same rule as getVersionFromURL in flexsearch.js, keyed as the
    // bundle's file map keys it ("_" for unversioned).
    function treeOf(route: string): string {
      const seg = route.split("/").find((p) => /^\d+\.\d+/.test(p) || /^(main|latest|next)$/.test(p));
      return seg ?? "_";
    }

    // The tree key a search-data file holds, from its name
    // (`en.search-data.<key>[.min.<hash>].json`).
    function treeOfFile(url: string): string {
      const key = new URL(url).pathname.match(/search-data\.(.+?)(?:\.min\.[0-9a-f]+)?\.json$/)?.[1] ?? "";
      return key === "unversioned" ? "_" : key;
    }

    // Pads the search data with probe pages, each in the file of its own tree
    // (`before` entries ahead of the real ones, so they hold the lowest page ids
    // and win every tie). A tree the fixture has no file for gets a fake file,
    // added to the bundle's map. `visible` adds versions to the bundle's
    // visibleVersions, as if the dropdown listed them: the fixture's other
    // dropdown versions (`v1`, `v3`, ...) aren't recognized by getVersionFromURL,
    // so without this there is no second VISIBLE version to rank against. The
    // page pins the bundle with an `integrity` hash, which is stripped so the
    // edited bundle still loads. Returns the tree keys whose files were fetched.
    async function patchSearch(
      page: Page,
      pagePath: string,
      opts: { before?: Record<string, Entry>; after?: Record<string, Entry>; visible?: string[] },
    ): Promise<Set<string>> {
      const byTree = (entries: Record<string, Entry> = {}) => {
        const out: Record<string, Record<string, Entry>> = {};
        for (const [route, entry] of Object.entries(entries)) (out[treeOf(route)] ??= {})[route] = entry;
        return out;
      };
      const before = byTree(opts.before);
      const after = byTree(opts.after);
      const fetched = new Set<string>();

      await page.route(SEARCH_DATA, async (route) => {
        const tree = treeOfFile(route.request().url());
        fetched.add(tree);
        const real = route.request().url().includes("/__probe/") ? {} : await (await route.fetch()).json();
        await route.fulfill({ json: { ...before[tree], ...real, ...after[tree] } });
      });

      await page.route(BUNDLE, async (route) => {
        let js = await (await route.fetch()).text();
        const mapMatch = js.match(/JSON\.parse\('(\{[^']*search-data[^']*\})'\)/);
        expect(mapMatch, "the bundle's search-data map literal moved; update this helper").toBeTruthy();
        const map = JSON.parse(mapMatch![1]);
        for (const tree of new Set([...Object.keys(before), ...Object.keys(after)])) {
          map[tree] ??= `/test/__probe/en.search-data.${tree === "_" ? "unversioned" : tree}.json`;
        }
        js = js.replace(mapMatch![0], `JSON.parse('${JSON.stringify(map)}')`);
        for (const v of opts.visible ?? []) {
          const edited = js.replace("JSON.parse('[", `JSON.parse('[${JSON.stringify(v)},`);
          expect(edited, "the bundle's visibleVersions literal moved; update this helper").not.toBe(js);
          js = edited;
        }
        await route.fulfill({ body: js, contentType: "application/javascript" });
      });

      await page.route((url) => url.pathname === pagePath, async (route) => {
        const html = await (await route.fetch()).text();
        const edited = html.replace(/(<script[^>]*en\.search\.min[^>]*?)\s+integrity="[^"]*"/, "$1");
        expect(edited, "the search <script> lost its integrity attribute; drop this step").not.toBe(html);
        await route.fulfill({ body: edited, contentType: "text/html" });
      });

      return fetched;
    }

    async function indexedVersions(page: Page): Promise<string[]> {
      // Any render at all means the index is built.
      await expect(
        page.locator(".hextra-search-results:visible").locator("a, .hextra-search-no-result").first(),
      ).toBeVisible({ timeout: 10_000 });
      return page.evaluate((q) => {
        const index = (window as unknown as { pageIndex: { search: Function } }).pageIndex;
        const hits = index.search(q, { limit: 1000, enrich: true })[0]?.result ?? [];
        return hits.map((h: { doc: { version: string } }) => h.doc.version);
      }, PROBE);
    }

    test("current-version pages are ranked ahead of other versions before the cap", async ({ page }) => {
      // 60 pages in another VISIBLE version, more than the default
      // maxPageResults of 50, all ahead of the one current-version page.
      const crowd = Object.fromEntries(
        Array.from({ length: 60 }, (_, i) => [`/test/9.8.x/probe-${i}/`, probePage(`Other ${i}`)]),
      );
      await patchSearch(page, MAIN_PAGE, {
        before: crowd,
        after: { "/test/main/probe-current/": probePage("Current") },
        visible: ["9.8.x"],
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      const results = page.locator(".hextra-search-results:visible");
      // The other tree loads after the current one. Wait for it, so the
      // ranking is checked with the crowd in the index.
      await expect(results.locator("summary", { hasText: "Other versions" })).toBeVisible({ timeout: 10_000 });
      await expect(
        results.locator('a[href*="/test/main/probe-current"]').first(),
        "the current-version page was cut: the page search capped at maxPageResults " +
          "before it preferred the current version",
      ).toBeVisible({ timeout: 10_000 });
    });

    test("a page past the first 100 matching sections keeps its sections", async ({ page }) => {
      // 5 pages x 30 sections = 150 matching sections ahead of the probe page,
      // more than FlexSearch's default limit of 100, in only 6 pages, so the
      // page cap isn't what drops it.
      const crowd = Object.fromEntries(
        Array.from({ length: 5 }, (_, i) => [`/test/main/probe-crowd-${i}/`, probePage(`Crowd ${i}`, 30)]),
      );
      await patchSearch(page, MAIN_PAGE, { before: crowd, after: { "/test/main/probe-current/": probePage("Current") } });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      const results = page.locator(".hextra-search-results:visible");
      await expect(
        results.locator('a[href*="/test/main/probe-current"]').first(),
        "the probe page was dropped: the section lookup used FlexSearch's default " +
          "limit, which counts matches across the whole index",
      ).toBeVisible({ timeout: 10_000 });
    });

    test("a versioned page downloads and indexes only what it can list", async ({ page }) => {
      const fetched = await patchSearch(page, MAIN_PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          // Recognized as a version, but not in the dropdown.
          "/test/9.9.x/probe-hidden/": probePage("Hidden"),
          // Unversioned, like a blog post.
          "/blog/probe-unversioned/": probePage("Unversioned"),
        },
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      const versions = await indexedVersions(page);
      expect([...fetched], "a file for a tree this page can't list was downloaded").toEqual(["main"]);
      expect(versions, "the current version's probe is missing from the index").toContain("main");
      expect(versions, "a version outside the dropdown was indexed").not.toContain("9.9.x");
      expect(versions, "an unversioned page was indexed on a versioned page").not.toContain("");
    });

    test("an unversioned page still indexes and lists every version", async ({ page }) => {
      // search() filters nothing on an unversioned page, so skipping a version
      // there would drop results it used to show.
      await patchSearch(page, PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.9.x/probe-hidden/": probePage("Hidden"),
        },
      });
      await page.goto(PAGE);
      await typeQuery(page, PROBE);

      const versions = await indexedVersions(page);
      expect(versions).toEqual(expect.arrayContaining(["main", "9.9.x"]));
      await expect(
        page.locator(".hextra-search-results:visible").locator('a[href*="/test/9.9.x/probe-hidden"]').first(),
        "a page from a version outside the dropdown vanished from an unversioned page's results",
      ).toBeVisible();
    });

    test("a versioned page searches its own tree before other trees finish loading", async ({ page }) => {
      await patchSearch(page, MAIN_PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.8.x/probe-other/": probePage("Other"),
        },
        visible: ["9.8.x"],
      });
      // Hold the other tree's file until the current tree's results are up.
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route("**/__probe/en.search-data.9.8.x.json", async (route) => {
        await held;
        await route.fallback();
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      const results = page.locator(".hextra-search-results:visible");
      await expect(
        results.locator('a[href*="/test/main/probe-current"]').first(),
        "search waited for every tree instead of only the current one",
      ).toBeVisible({ timeout: 10_000 });
      await expect(results.locator('a[href*="/test/9.8.x/probe-other"]')).toHaveCount(0);

      release();
      await expect(
        results.locator("summary", { hasText: "Other versions" }),
        "the open results did not pick up the other tree when it landed",
      ).toBeVisible({ timeout: 10_000 });
    });
  });
});
