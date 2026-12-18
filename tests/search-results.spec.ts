import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { target } from "./helpers/target";

// End-to-end search behavior in assets/js/flexsearch.js, the search engine
// behind Hextra's ⌘K search dialog (search-dialog.js, Hextra v0.13+).
// search-visible-versions covers the version set the bundle is BUILT with; this
// covers what a reader sees after opening the dialog and typing.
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

// Hextra's search dialog: a trigger button in the navbar opens a modal
// <dialog> holding the input and the results list.
const DIALOG = "#hextra-search-dialog";

async function typeQuery(page: Page, query: string) {
  await page.locator(".hextra-search-trigger:visible").first().click();
  const input = page.locator(`${DIALOG} .hextra-search-input`);
  await expect(input).toBeVisible();
  await input.pressSequentially(query);
  return input;
}

function resultsList(page: Page) {
  return page.locator(`${DIALOG} .hextra-search-results`);
}

// "See results in other versions (N)", after the last result on a versioned page.
const VERSION_SWITCH = `${DIALOG} .hextra-search-version-switch button`;

async function showOtherVersions(page: Page) {
  const button = page.locator(VERSION_SWITCH);
  await expect(button, "no other-versions button after the results").toHaveText(/other versions/, { timeout: 10_000 });
  await button.click();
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

      const results = resultsList(page);
      await expect(
        results.locator('a[href*="/v2/everything/"]').first(),
        "the current version's page never showed up: the keyups that fired before " +
          "the index loaded searched an empty index and nothing re-ran afterwards",
      ).toBeVisible({ timeout: 10_000 });
      await expect(page.locator(`${DIALOG} .hextra-search-empty`)).toBeHidden();
    });

    test("results don't pop the dialog back open after the reader closed it", async ({ page }) => {
      // search() awaits the index. If the reader closes the dialog while it
      // loads, the results that land afterwards must not reopen it.
      let loaded = false;
      await page.route(SEARCH_DATA, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        await route.continue();
        loaded = true;
      });
      await page.goto(PAGE);
      await typeQuery(page, "everything");
      await page.keyboard.press("Escape");
      await expect.poll(() => loaded, { timeout: 10_000 }).toBe(true);
      // Give the pending search() time to finish and (wrongly) render.
      await page.waitForTimeout(500);

      expect(
        await page.locator(DIALOG).evaluate((d) => (d as HTMLDialogElement).open),
        "the search dialog reopened after the reader closed it",
      ).toBe(false);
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
      // The idle-time preload logs "Search index failed to load"; a load
      // started by the dialog itself is logged by search-dialog.js instead.
      const failed = page.waitForEvent(
        "console",
        (m) => m.text().includes("Search index failed to load") || m.text().includes("[hextra-search]"),
      );
      await page.goto(PAGE);
      // Wait for the failure to land before the next keystroke. A keyup that
      // fires while the failing load is still in flight awaits that same load,
      // and would leave the test with nothing to retry it.
      const input = await typeQuery(page, "everythin");
      await failed;
      await input.press("g");

      const results = resultsList(page);
      await expect(
        results.locator('a[href*="/v2/everything/"]').first(),
        "search stayed dead after one failed load of the search data",
      ).toBeVisible({ timeout: 10_000 });
      expect(requests.get(failedUrl), "the file that failed was not fetched again").toBe(2);
    });

    test("the dialog says the index is loading instead of staying empty", async ({ page }) => {
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route(SEARCH_DATA, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto(PAGE);
      await typeQuery(page, "everything");

      const results = resultsList(page);
      const loading = page.locator(`${DIALOG} .hextra-search-loading`);
      await expect(loading, "nothing told the reader the index was still loading").toBeVisible({ timeout: 5_000 });

      release();
      await expect(results.locator('a[href*="/v2/everything/"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(loading).toBeHidden();
    });

    test("the index loads when the page is idle, before the box is focused", async ({ page }) => {
      const loaded = page.waitForRequest(SEARCH_DATA, { timeout: 10_000 });
      await page.goto(PAGE);
      await loaded;
      // Nothing was focused or typed, so only the preload could have asked.
      expect(await page.locator(DIALOG).evaluate((d) => (d as HTMLDialogElement).open)).toBe(false);
    });
  });

  test.describe("scope line", () => {
    // Under the input, flexsearch.js names the version being searched, with
    // its dropdown label, and a site script can add a section
    // (window.extrasSearchScope.setSection). The fixture's v1/v2 trees read as
    // unversioned to getVersionFromURL, so only the `main` tree has a version.
    test("names the current version on a versioned page", async ({ page }) => {
      test.skip(!built(MAIN_PAGE), `${MAIN_PAGE} is not in this build`);
      await page.goto(MAIN_PAGE);
      await page.locator(".hextra-search-trigger:visible").first().click();
      const line = page.locator(`${DIALOG} .hextra-search-scope`);
      await expect(line).toBeVisible();
      await expect(line.locator('[data-scope="version"]')).toHaveText("main (dev)");
      await expect(line.locator('[data-scope="section"]')).toBeHidden();

      await page.evaluate(() => (window as unknown as { extrasSearchScope: { setSection: (s: string) => void } }).extrasSearchScope.setSection("Kubernetes"));
      await expect(line.locator('[data-scope="section"]')).toHaveText("Kubernetes");
    });

    test("names the default version on a page above the version level", async ({ page }) => {
      // The fixture has no `latest` tree, so the default is the dropdown's
      // first version with a tree, `main`.
      test.skip(!built(PAGE) || !built(MAIN_PAGE), `${PAGE} or ${MAIN_PAGE} is not in this build`);
      await page.goto(PAGE);
      await page.locator(".hextra-search-trigger:visible").first().click();
      const line = page.locator(`${DIALOG} .hextra-search-scope`);
      await expect(line).toBeVisible();
      await expect(line.locator('[data-scope="version"]')).toHaveText("main (dev)");
    });
  });

  test.describe("breadcrumbs", () => {
    type Group = { route: string; breadcrumbs: string[] };
    async function groupsFor(page: Page, query: string): Promise<Group[]> {
      return page.evaluate(async (q) => {
        const api = (window as unknown as { hextraSearch: { search: (q: string) => Promise<Group[]> } }).hextraSearch;
        return api.search(q);
      }, query);
    }

    test("a parent section with no body text still shows", async ({ page }) => {
      // /test/flatmixed/sub/ is front matter only, so it is not in the search
      // index. Breadcrumbs used to come from index lookups and skipped it; on
      // the docs hub "Global rate limiting" read only "Kubernetes".
      const SUB_PAGE = "/test/flatmixed/sub/sub-page/";
      test.skip(!built(SUB_PAGE), `${SUB_PAGE} is not in this build`);
      await page.goto(SUB_PAGE);
      const hit = (await groupsFor(page, "Flat mixed sub page")).find((g) => g.route.startsWith(SUB_PAGE));
      expect(hit, "the sub page is not in the results").toBeTruthy();
      expect(hit!.breadcrumbs).toEqual(["Flat Mixed", "Flat mixed subsection"]);
    });

    test("the space around each separator is even", async ({ page }) => {
      // Each level is `overflow: hidden` for its ellipsis, and Hextra's
      // scrollbar rule gave it `scrollbar-gutter: stable`, which reserved 11px
      // after the text: the gap before ">" was 13px and after it 2px.
      const SUB_PAGE = "/test/flatmixed/sub/sub-page/";
      test.skip(!built(SUB_PAGE), `${SUB_PAGE} is not in this build`);
      await page.goto(SUB_PAGE);
      await typeQuery(page, "Flat mixed sub page");
      const crumb = resultsList(page).locator(".hextra-search-crumb").filter({ has: page.locator("svg") }).first();
      await expect(crumb).toBeVisible({ timeout: 10_000 });
      const gaps = await crumb.evaluate((c) => {
        const kids = [...c.children];
        const textRight = (el: Element) => {
          const r = document.createRange();
          r.selectNodeContents(el);
          return r.getBoundingClientRect().right;
        };
        const out: { before: number; after: number }[] = [];
        kids.forEach((k, i) => {
          if (k.tagName.toLowerCase() !== "svg" || i === 0 || i === kids.length - 1) return;
          const sep = k.getBoundingClientRect();
          const next = kids[i + 1].getBoundingClientRect();
          out.push({ before: sep.left - textRight(kids[i - 1]), after: next.left - sep.right });
        });
        return out;
      });
      expect(gaps.length).toBeGreaterThan(0);
      for (const g of gaps) expect(Math.abs(g.before - g.after), `gap before ">" ${g.before}px, after ${g.after}px`).toBeLessThan(1.5);
    });

    test("the version root is left out", async ({ page }) => {
      // The scope line's picker names the version, and hub version roots
      // have long titles ("Solo Enterprise for agentgateway latest (Kubernetes)").
      test.skip(!built(MAIN_PAGE), `${MAIN_PAGE} is not in this build`);
      await page.goto(MAIN_PAGE);
      const hit = (await groupsFor(page, "Everything")).find((g) => g.route.startsWith(MAIN_PAGE));
      expect(hit, "the everything page is not in the results").toBeTruthy();
      expect(hit!.breadcrumbs.join(" > ")).not.toContain("main (dev)");
    });
  });

  test.describe("large index", () => {
    test.skip(!built(MAIN_PAGE), `${MAIN_PAGE} is not in this build`);

    // A word that appears in no fixture page, so only the probes match it.
    const PROBE = "zqxprobe";

    type Entry = { title: string; data: Record<string, string>; crumb?: string };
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

    // The versions of every probe page search() returns from this page. The
    // engine keeps its indexes private, so this asks it through the same API
    // the dialog uses. A tree that was never downloaded can't be listed, and
    // the download itself is checked from the network log.
    async function indexedVersions(page: Page): Promise<string[]> {
      // Any render at all means the index is built.
      await expect(
        page.locator(`${DIALOG} .hextra-search-results a, ${DIALOG} .hextra-search-empty:visible`).first(),
      ).toBeVisible({ timeout: 10_000 });
      const routes = await page.evaluate(async (q) => {
        const api = (window as unknown as { hextraSearch: { search: (q: string) => Promise<{ route: string }[]> } }).hextraSearch;
        return (await api.search(q)).map((g) => g.route);
      }, PROBE);
      return routes.map((r) => {
        const t = treeOf(r);
        return t === "_" ? "" : t;
      });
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

      const results = resultsList(page);
      // The other tree loads after the current one. Wait for it (the button
      // appears once other versions match), then show them, so the ranking is
      // checked with the crowd in the index.
      await showOtherVersions(page);
      await expect(results.locator('a[href*="/test/9.8.x/probe-"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(
        results.locator('a[href*="/test/main/probe-current"]').first(),
        "the current-version page was cut: the page search capped at maxPageResults " +
          "before it preferred the current version",
      ).toBeVisible({ timeout: 10_000 });
    });

    // Heading and title ranking (performSearch, holdsAll). FlexSearch's own
    // order for these pages is crowd, target, titled: the crowd page holds
    // both query words at the very start, the other two only after 30 filler
    // words. So each test below passes only because of the rule it names,
    // never because FlexSearch already ranked the page first.
    //
    // On docs.solo.io/kagent, "agent builder" listed the PostgreSQL page, with
    // four "Agent Substrate" headings, ahead of the Agent Builder page that
    // FlexSearch ranked first: the section search runs with `suggest`, and
    // every heading it returned counted toward the order.
    const SECOND = "zqxbuilder";
    const PAD = Array.from({ length: 30 }, (_, i) => `filler${i}`).join(" ");
    const rankCrowd: Entry = {
      title: "Crowd",
      data: {
        "s0#Overview": `${PROBE} ${SECOND}`,
        ...Object.fromEntries(Array.from({ length: 4 }, (_, i) => [`s${i + 1}#${PROBE} substrate ${i + 1}`, `${PROBE} substrate`])),
      },
    };
    // One heading that holds both words.
    const rankTarget: Entry = {
      title: "Canvas",
      data: { "intro#Introduction": `${PAD} ${PROBE} ${SECOND}`, [`open#Open the ${PROBE} ${SECOND}`]: "Open it." },
    };
    // A page title that holds both words, and no heading that does. With no
    // top section (key without `#`), the title is not in the indexed text.
    const rankTitled: Entry = { title: `${PROBE} ${SECOND}`, data: { "s0#Details": `${PAD} ${PROBE} ${SECOND}` } };

    async function rankedRoutes(page: Page, query: string, pages: Record<string, Entry>): Promise<string[]> {
      const { "/test/main/probe-crowd/": crowd, ...rest } = pages;
      await patchSearch(page, MAIN_PAGE, { before: { "/test/main/probe-crowd/": crowd }, after: rest });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, query);
      const results = resultsList(page);
      await expect(results.locator('a[href*="/test/main/probe-crowd"]').first()).toBeVisible({ timeout: 10_000 });
      const hrefs = await results.locator("li > a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
      // One entry per page group, in order.
      return [...new Set(hrefs.filter((h) => h.includes("/test/main/probe-")).map((h) => h.split("#")[0]))];
    }

    test("a heading that holds every query word outranks headings that hold one", async ({ page }) => {
      const order = await rankedRoutes(page, `${PROBE} ${SECOND}`, {
        "/test/main/probe-crowd/": rankCrowd,
        "/test/main/probe-target/": rankTarget,
      });
      expect(
        order,
        "a page whose headings each hold one query word outranked the page with a heading that holds every word",
      ).toEqual(["/test/main/probe-target/", "/test/main/probe-crowd/"]);
    });

    test("a page whose title holds the whole query is listed first", async ({ page }) => {
      const order = await rankedRoutes(page, `${PROBE} ${SECOND}`, {
        "/test/main/probe-crowd/": rankCrowd,
        "/test/main/probe-target/": rankTarget,
        "/test/main/probe-titled/": rankTitled,
      });
      expect(order[0], "the page titled with the query is not first").toBe("/test/main/probe-titled/");
    });

    test("filler words in the query don't stop a heading from counting", async ({ page }) => {
      // No heading holds "how" or "to". Counting them would leave every page
      // at zero and the order at FlexSearch's, with the crowd page first.
      const order = await rankedRoutes(page, `how to ${PROBE} ${SECOND}`, {
        "/test/main/probe-crowd/": rankCrowd,
        "/test/main/probe-target/": rankTarget,
      });
      expect(order, "a filler word kept the heading that holds the rest of the query from counting").toEqual([
        "/test/main/probe-target/",
        "/test/main/probe-crowd/",
      ]);
    });

    test("with no full match, a title that holds more query words goes first", async ({ page }) => {
      // No title or heading holds both words, so both full-match rules score
      // zero. On docs.solo.io/kagent, "access policy" then listed the
      // PostgreSQL page ahead of the Policies page, on FlexSearch's rank alone.
      const order = await rankedRoutes(page, `${PROBE} ${SECOND}`, {
        "/test/main/probe-crowd/": { title: "Crowd", data: { "s0#Overview": `${PROBE} ${SECOND}` } },
        "/test/main/probe-partial/": { title: `${SECOND} notes`, data: { "s0#Details": `${PAD} ${PROBE} ${SECOND}` } },
      });
      expect(order, "the page whose title holds one query word is not ahead of the page whose title holds none").toEqual([
        "/test/main/probe-partial/",
        "/test/main/probe-crowd/",
      ]);
    });

    test("a plural in a title holds the singular query word", async ({ page }) => {
      // "zqxpolicies" does not start with "zqxpolicy", so without the plural
      // rule the title holds one word of two and the crowd page, with a
      // heading that holds both, goes first.
      const POLICY = "zqxpolicy";
      const order = await rankedRoutes(page, `${PROBE} ${POLICY}`, {
        "/test/main/probe-crowd/": { title: "Crowd", data: { [`s0#${PROBE} ${POLICY}`]: `${PROBE} ${POLICY}` } },
        "/test/main/probe-plural/": { title: `${PROBE} zqxpolicies`, data: { "s0#Details": `${PAD} ${PROBE} ${POLICY}` } },
      });
      expect(order[0], "the page titled with the plural of a query word is not first").toBe("/test/main/probe-plural/");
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

      const results = resultsList(page);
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

    test("a page above the version level indexes every version and lists them on request", async ({ page }) => {
      // Every tree stays reachable through "All versions", so none is skipped.
      const fetched = await patchSearch(page, PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.9.x/probe-hidden/": probePage("Hidden"),
        },
      });
      await page.goto(PAGE);
      await typeQuery(page, PROBE);

      const results = resultsList(page);
      await expect(results.locator('a[href*="/test/main/probe-current"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(page.locator(VERSION_SWITCH)).toHaveText(/\(1\)/, { timeout: 10_000 });
      expect([...fetched]).toEqual(expect.arrayContaining(["main", "9.9.x"]));
      await showOtherVersions(page);
      await expect(
        results.locator('a[href*="/test/9.9.x/probe-hidden"]').first(),
        "a page from a version outside the dropdown is unreachable from a page above the version level",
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

      const results = resultsList(page);
      await expect(
        results.locator('a[href*="/test/main/probe-current"]').first(),
        "search waited for every tree instead of only the current one",
      ).toBeVisible({ timeout: 10_000 });
      await expect(results.locator('a[href*="/test/9.8.x/probe-other"]')).toHaveCount(0);

      release();
      await expect(
        page.locator(VERSION_SWITCH),
        "the open results did not pick up the other tree when it landed",
      ).toHaveText(/\(1\)/, { timeout: 10_000 });
      await showOtherVersions(page);
      await expect(results.locator('a[href*="/test/9.8.x/probe-other"]').first()).toBeVisible({ timeout: 10_000 });
      // Other-version results come after the current version's and name
      // their version first in the breadcrumb.
      const hrefs = await results.locator("li > a").evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? ""));
      expect(hrefs.findIndex((h) => h.includes("/9.8.x/"))).toBeGreaterThan(hrefs.findIndex((h) => h.includes("/main/probe-current")));
      await expect(results.locator("li", { has: page.locator('a[href*="/9.8.x/probe-other"]') }).locator(".hextra-search-crumb")).toContainText("9.8.x");
    });

    test("other versions stay out of the results until the reader asks for them", async ({ page }) => {
      // The scope line says which version is searched, so listing other
      // versions under it by default read as search ignoring the version.
      await patchSearch(page, MAIN_PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.8.x/probe-other-a/": probePage("Other A"),
          "/test/9.8.x/probe-other-b/": probePage("Other B"),
        },
        visible: ["9.8.x"],
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      const results = resultsList(page);
      const button = page.locator(VERSION_SWITCH);
      const picker = page.locator(`${DIALOG} .hextra-search-scope select[data-scope="version"]`);
      await expect(button, "the button does not count the other versions' pages").toHaveText("See results in other versions (2)", { timeout: 10_000 });
      await expect(results.locator('a[href*="/test/main/probe-current"]').first()).toBeVisible();
      await expect(results.locator('a[href*="/test/9.8.x/"]'), "other versions were listed before the reader asked").toHaveCount(0);
      await expect(picker).toHaveValue("main");
      // The button is not a result: the arrow keys never select it.
      await expect(page.locator(`${DIALOG} .hextra-search-version-switch`)).not.toHaveAttribute("role", "option");

      await button.click();
      await expect(results.locator('a[href*="/test/9.8.x/"]').first()).toBeVisible();
      await expect(button).toHaveText("Show only main (dev)");
      await expect(picker, "the picker does not say all versions are listed").toHaveValue("*");
      await expect(page.locator(`${DIALOG} .hextra-search-input`), "focus did not return to the search box").toBeFocused();

      await button.click();
      await expect(results.locator('a[href*="/test/9.8.x/"]')).toHaveCount(0);
      await expect(picker).toHaveValue("main");
    });

    test("the picker searches the version the reader picks", async ({ page }) => {
      // Nadine's ask: any version from the dialog, not only this one or all.
      await patchSearch(page, MAIN_PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.8.x/probe-a/": probePage("Eight A"),
          "/test/9.7.x/probe-b/": { ...probePage("Seven B"), crumb: "Docs > Guides > Seven B" },
        },
        visible: ["9.8.x", "9.7.x"],
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      const results = resultsList(page);
      const picker = page.locator(`${DIALOG} .hextra-search-scope select[data-scope="version"]`);
      await expect(results.locator('a[href*="/test/main/probe-current"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(picker).toHaveAccessibleName("Version to search");
      // Every dropdown version, then All versions.
      const values = await picker.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value));
      expect(values).toEqual(expect.arrayContaining(["main", "9.8.x", "9.7.x", "*"]));
      expect(values.at(-1)).toBe("*");

      await picker.selectOption("9.7.x");
      await expect(results.locator('a[href*="/test/9.7.x/probe-b"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(results.locator('a[href*="/test/main/"]'), "the page's own version stayed in the results").toHaveCount(0);
      await expect(results.locator('a[href*="/test/9.8.x/"]')).toHaveCount(0);
      // The picker names the version, so its results need no version prefix.
      await expect(
        results.locator("li", { has: page.locator('a[href*="/9.7.x/probe-b"]') }).first().locator(".hextra-search-crumb"),
      ).not.toHaveText(/9\.7\.x/);
      // The button now goes to All versions and back to 9.7.x.
      await showOtherVersions(page);
      await expect(page.locator(VERSION_SWITCH)).toHaveText(/^Show only 9\.7\.x/);
      await expect(results.locator('a[href*="/test/main/probe-current"]').first()).toBeVisible();
      await page.locator(VERSION_SWITCH).click();
      await expect(picker).toHaveValue("9.7.x");
    });

    test("picking a version that is still loading says so, then lists it", async ({ page }) => {
      await patchSearch(page, MAIN_PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.8.x/probe-other/": probePage("Other"),
        },
        visible: ["9.8.x"],
      });
      let release!: () => void;
      const held = new Promise<void>((resolve) => (release = resolve));
      await page.route("**/__probe/en.search-data.9.8.x.json", async (route) => {
        await held;
        await route.fallback();
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);
      const results = resultsList(page);
      await expect(results.locator('a[href*="/test/main/probe-current"]').first()).toBeVisible({ timeout: 10_000 });

      await page.locator(`${DIALOG} .hextra-search-scope select[data-scope="version"]`).selectOption("9.8.x");
      await expect(page.locator(`${DIALOG} .hextra-search-loading`), "no loading line while the picked version loads").toBeVisible();
      release();
      await expect(results.locator('a[href*="/test/9.8.x/probe-other"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(page.locator(`${DIALOG} .hextra-search-loading`)).toBeHidden();
    });

    test("the button shows when only other versions match", async ({ page }) => {
      // An empty current version must not hide the fact that other versions
      // have the answer.
      await patchSearch(page, MAIN_PAGE, {
        after: { "/test/9.8.x/probe-other/": probePage("Other") },
        visible: ["9.8.x"],
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);

      await showOtherVersions(page);
      await expect(resultsList(page).locator('a[href*="/test/9.8.x/probe-other"]').first()).toBeVisible();
    });

    test("an other-version breadcrumb names its version once", async ({ page }) => {
      // The version is prepended to other-version breadcrumbs, for sites whose
      // shown levels don't say it. A level that already does ("Product 9.8.x")
      // read as the version twice.
      await patchSearch(page, MAIN_PAGE, {
        after: {
          "/test/main/probe-current/": probePage("Current"),
          "/test/9.8.x/probe-named/": { ...probePage("Named"), crumb: "Docs > Product 9.8.x > Guides > Named" },
          "/test/9.8.x/probe-bare/": { ...probePage("Bare"), crumb: "Docs > Guides > Bare" },
        },
        visible: ["9.8.x"],
      });
      await page.goto(MAIN_PAGE);
      await typeQuery(page, PROBE);
      await showOtherVersions(page);

      const crumb = (href: string) =>
        resultsList(page).locator("li", { has: page.locator(`a[href*="${href}"]`) }).first().locator(".hextra-search-crumb");
      await expect(crumb("/9.8.x/probe-named/")).toHaveText(/Product 9\.8\.x/);
      expect((await crumb("/9.8.x/probe-named/").textContent())!.match(/9\.8\.x/g), "the version shows twice").toHaveLength(1);
      await expect(crumb("/9.8.x/probe-bare/"), "a breadcrumb with no version level lost its version prefix").toHaveText(/^9\.8\.x/);
    });

    test("a page above the version level searches latest", async ({ page }) => {
      // A section landing such as /docs/kubernetes/ has no version in its URL.
      // It listed every version mixed together, so a search there showed
      // whichever version's copy ranked first instead of latest.
      await patchSearch(page, PAGE, {
        after: {
          "/test/latest/probe-latest/": probePage("Latest"),
          "/test/9.8.x/probe-other/": probePage("Other"),
          "/blog/probe-unversioned/": probePage("Unversioned"),
        },
        visible: ["latest", "9.8.x"],
      });
      await page.goto(PAGE);
      await typeQuery(page, PROBE);

      const results = resultsList(page);
      await expect(results.locator('a[href*="/test/latest/probe-latest"]').first()).toBeVisible({ timeout: 10_000 });
      await expect(results.locator('a[href*="/blog/probe-unversioned"]').first(), "unversioned pages left the results").toBeVisible();
      await expect(results.locator('a[href*="/test/9.8.x/"]'), "another version was listed before the reader asked").toHaveCount(0);
      await expect(page.locator(`${DIALOG} .hextra-search-scope select[data-scope="version"]`)).toHaveValue("latest");
      await showOtherVersions(page);
      await expect(results.locator('a[href*="/test/9.8.x/probe-other"]').first()).toBeVisible();
    });
  });
});
