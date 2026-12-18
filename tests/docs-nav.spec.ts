import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { target } from "./helpers/target";

// THE OPT-IN DOCS NAVIGATION: the product sub-nav, the grouped sidebar, the
// section selector's link mode and the home redirect.
//
// Each one changes the chrome of every page that has it, so none is set on a
// branded fixture. hugo-docs-nav.toml switches all four on as an overlay of
// hugo-oss.toml (see its header), and this spec reads that build directly. The
// branded builds are the other half: they set none of the keys, and the
// "default stays off" tests below read them to prove the features stay off.
//
// Skips wholesale when the overlay build is absent, which is the case for
// every consumer running this suite against its own site.

const REPO = path.resolve(__dirname, "..");
const ROOT = path.join(REPO, "public-docs-nav", "test");
const HAS_OVERLAY = fs.existsSync(path.join(ROOT, "v2", "everything", "index.html"));

function page(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel, "index.html"), "utf8");
}

function text(html: string): string {
  return html
    .replace(/<svg[\s\S]*?<\/svg>/g, "")
    .replace(/<[^>]+>/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** The sub-nav's links as [label, href, active]. The Home icon has no label. */
function subnav(html: string): Array<[string, string, boolean]> {
  const nav = html.match(/<nav class="product-subnav[\s\S]*?<\/nav>/);
  if (!nav) return [];
  return [...nav[0].matchAll(/<a class="product-subnav-link([^"]*)" href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map(
    (m) => [text(m[3]), m[2], m[1].includes("is-active")],
  );
}

/** The left nav's desktop tree (the first .sidebar-nav). */
function sidebar(html: string): string {
  const nav = html.match(/<nav class="sidebar-nav"[\s\S]*?<\/nav>/);
  return nav ? nav[0] : "";
}

test.describe("docs navigation opt-ins", () => {
  test.skip(!HAS_OVERLAY, "public-docs-nav/ not built (make build-docs-nav)");

  test.describe("product sub-nav", () => {
    test("links resolve under the reader's own version root", () => {
      for (const v of ["v1", "v2"]) {
        const links = subnav(page(`${v}/everything`));
        expect(links.length, `no sub-nav on ${v}/everything`).toBeGreaterThan(0);
        expect(links[0][1], "the Home icon links to the version root").toBe(`/test/${v}/`);
        const overview = links.find(([label]) => label === "Overview");
        expect(overview?.[1]).toBe(`/test/${v}/`);
      }
    });

    test("the first existing candidate path wins", () => {
      const item = subnav(page("v2/everything")).find(([l]) => l === "MARKER_SUBNAV_EVERYTHING");
      expect(item?.[1]).toBe("/test/v2/everything/");
    });

    test("an item whose target does not exist is skipped, not linked", () => {
      expect(page("v2/everything")).not.toContain("MARKER_SUBNAV_MISSING");
    });

    test("a version-limited item shows only in its versions", () => {
      expect(subnav(page("v1/everything")).map(([l]) => l)).toContain("MARKER_SUBNAV_V1_ONLY");
      expect(subnav(page("v2/everything")).map(([l]) => l)).not.toContain("MARKER_SUBNAV_V1_ONLY");
    });

    test("the deepest match is the active item, including `also` pages", () => {
      const active = (rel: string) => subnav(page(rel)).filter(([, , a]) => a).map(([l]) => l);
      expect(active("v2/everything")).toEqual(["MARKER_SUBNAV_EVERYTHING"]);
      expect(active("v2/nested/collision")).toEqual(["MARKER_SUBNAV_NESTED"]);
      expect(active("v2/nav-group/child"), "nav-group is an `also` page of the nested item").toEqual([
        "MARKER_SUBNAV_NESTED",
      ]);
      expect(active("v2"), "the root page lights up the root item only").toEqual(["Overview"]);
      expect(active("demo"), "an abs item lights up on its own pages").toEqual(["MARKER_SUBNAV_ABS"]);
    });

    test("pages outside a version tree link into defaultRoot", () => {
      const links = subnav(page("demo"));
      expect(links.find(([l]) => l === "Overview")?.[1]).toBe("/test/v2/");
    });
  });

  test.describe("grouped sidebar", () => {
    test("renders the groups in order, from the version root's front matter", () => {
      const nav = sidebar(page("v2/everything"));
      const headings = [...nav.matchAll(/<p class="sidebar-group-heading">([^<]*)<\/p>/g)].map((m) => m[1]);
      expect(headings).toEqual(["MARKER_GROUP_START", "MARKER_GROUP_DOCS"]);
    });

    test("an entry whose page does not exist is left out", () => {
      expect(sidebar(page("v2/everything"))).not.toContain("MARKER_MISSING_ENTRY");
    });

    test("a category links to its anchor, is never active, and opens for its pages", () => {
      const nav = sidebar(page("v2/card-path"));
      const cat = nav.match(/<li[^>]*>\s*<div class="sidebar-link-wrapper">\s*<a href="([^"]*)"\s*class="([^"]*)"[^>]*>\s*<span[^>]*>MARKER_CATEGORY/);
      expect(cat, "no category entry").not.toBeNull();
      expect(cat![1]).toBe("/test/v2/rebased/#top");
      expect(cat![2]).toContain("sidebar-category");
      expect(cat![2]).not.toContain("sidebar-active-item");
      expect(nav).toMatch(/data-expanded="true">\s*<div class="sidebar-link-wrapper">\s*<a href="\/test\/v2\/rebased\/#top"/);
      expect(nav).toMatch(/href="\/test\/v2\/card-path\/"\s*class="sidebar-link sidebar-active-item"/);
    });

    test("a tree entry nests the page's children and opens only below it", () => {
      const open = sidebar(page("v2/nested/collision"));
      expect(open).toMatch(/data-expanded="true">\s*<div class="sidebar-link-wrapper">\s*<a href="\/test\/v2\/nested\/"/);
      const closed = sidebar(page("v2/everything"));
      expect(closed).toMatch(/data-expanded="false">\s*<div class="sidebar-link-wrapper">\s*<a href="\/test\/v2\/nested\/"/);
    });

    test("a tree entry's `hide` list leaves pages out of that tree", () => {
      const nav = sidebar(page("v2/everything"));
      expect(nav).toContain('href="/test/v2/nav-group/"');
      expect(nav).not.toContain('href="/test/v2/nav-group/child/"');
    });

    test("a version without a `sidebar` list keeps the plain tree", () => {
      expect(sidebar(page("v1/everything"))).not.toContain("sidebar-group-heading");
    });

    // v1's root sets Hextra's own `sidebar` key, a map. Reading it as a group
    // list failed the build ("can't evaluate field group in type bool").
    test("a root with Hextra's `sidebar` map keeps the plain tree", () => {
      const nav = sidebar(page("v1"));
      expect(nav).not.toContain("sidebar-group-heading");
      expect(nav).toContain('href="/test/v1/everything/"');
    });
  });

  // Each of these inputs is missing on purpose in fixture/nav-demo/v2/_index.md.
  // A page that two sites share may name a page, a product mark or a data file
  // that only one of them has, so each case renders a fallback and warns.
  test.describe("landing shortcodes with a missing input", () => {
    const banner = (html: string, marker: string) => {
      const i = html.indexOf(`>${marker}<`);
      expect(i, `${marker} not on the page`).toBeGreaterThan(-1);
      const start = html.lastIndexOf('<div class="tutorial-banner', i);
      return html.slice(start, html.indexOf("MARKER_", i + marker.length + 2));
    };

    test("tutorial-banner: a `page` that does not exist drops the call to action", () => {
      const html = page("v2");
      expect(banner(html, "MARKER_BANNER_NO_PAGE")).not.toContain("tutorial-banner-cta");
      expect(html).not.toContain("MARKER_CTA_DROPPED");
    });

    test("tutorial-banner: art=logo without a product mark falls back to the stripes", () => {
      const b = banner(page("v2"), "MARKER_BANNER_NO_MARK");
      expect(b).toContain("tutorial-banner-stripes");
      expect(b).not.toContain("tutorial-banner-logo");
      expect(b).not.toContain("tutorial-banner-badge");
    });

    test("tile: a `page` that does not exist leaves that tile out", () => {
      const html = page("v2");
      expect(html).not.toContain("MARKER_TILE_NO_PAGE");
      expect(html).toContain("MARKER_TILE_KEPT");
    });

    test("latest-release: a missing data file renders nothing", () => {
      const html = page("v2");
      const gap = html.slice(html.indexOf("MARKER_BEFORE_NO_DATA"), html.indexOf("MARKER_AFTER_NO_DATA"));
      expect(gap).not.toContain("latest-release");
    });

    test("each missing input logs its build warning", () => {
      const log = fs.readFileSync(path.join(REPO, ".build-docs-nav.log"), "utf8");
      for (const id of ["tutorial-banner-page-missing", "tile-page-missing", "release-data-missing"]) {
        expect(log, `no ${id} warning in the build log`).toContain(id);
      }
    });
  });

  test("the section selector renders as a plain link to the configured page", () => {
    const html = page("v2/everything");
    const box = html.match(/<div class="section-dropdown[^"]*">[\s\S]*?<\/div>/);
    expect(box, "no section selector").not.toBeNull();
    expect(box![0]).toContain('class="section-dropdown-btn section-dropdown-link" href="/test/v2/"');
    expect(box![0]).not.toContain("section-dropdown-menu");
  });

  test("the home page redirects to the configured page, and no other page does", () => {
    const home = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
    expect(home).toContain('window.location.replace("/test/v2/")');
    expect(home).toContain('http-equiv="refresh" content="0; url=/test/v2/"');
    expect(page("v2/everything")).not.toContain("window.location.replace");
  });

  // Options a site served under a baseURL path (agentdesktop.dev/docs/) needs:
  // links to same-origin pages above /docs/, a theme toggle on phones, hiding
  // the docs MCP item, and a home <title> of its own.
  test.describe("consumer navbar and head options", () => {
    /** The mobile menu (below md), from its container to the end of the navbar. */
    function mobileMenu(html: string): string {
      const start = html.indexOf('id="mobile-icons-menu"');
      if (start < 0) return "";
      return html.slice(start, html.indexOf("</nav>", start));
    }

    test("a localHref entry links verbatim on the desktop bar and in the mobile menu", () => {
      const html = page("v2/everything");
      const menu = mobileMenu(html);
      expect(menu, "no mobile menu").not.toBe("");
      expect(menu, "localHref entry missing from the mobile menu").toContain('href="/marker-local-href/"');
      expect(menu).toContain("MARKER_LOCAL_HREF");
      const desktop = html.replace(menu, "");
      expect(desktop, "localHref entry missing from the desktop bar").toContain('href="/marker-local-href/"');
      // Not resolved against baseURL, which would give /test/marker-local-href/.
      expect(html).not.toContain("/test/marker-local-href/");
    });

    test("the automatic theme toggle has a mobile-menu button", () => {
      const menu = mobileMenu(page("v2/everything"));
      expect(menu, "displayToggle with no theme-toggle entry left phones without a toggle").toContain(
        "toggleMobileTheme()",
      );
    });

    test("docsMcp = false drops Connect to Docs MCP and keeps the Open in items", () => {
      const html = page("v2/everything");
      expect(html).not.toContain('data-action="connect-docs-mcp"');
      expect(html).toContain('data-action="open-claude"');
    });

    test("a site that lists markdown for the home page gets index.md", () => {
      const md = path.join(ROOT, "index.md");
      expect(fs.existsSync(md), "no home.markdown.md, so no index.md").toBe(true);
      expect(fs.readFileSync(md, "utf8")).toMatch(/^# \S/m);
    });

    test("homeTitle sets the home page's <title> only", () => {
      const home = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
      expect(home).toContain("<title>MARKER_HOME_TITLE</title>");
      expect(page("v2/everything")).not.toContain("MARKER_HOME_TITLE");
    });
  });
});

// The default side: a branded fixture sets none of the keys, so none of the
// features renders. Read from the harness target's own build.
const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");
const DEFAULT_PAGE = path.join(target.productRoot, "v2", "everything", "index.html");

test.describe("docs navigation stays off by default", () => {
  test.skip(!(IS_FIXTURE_TARGET && fs.existsSync(DEFAULT_PAGE)), "not the fixture target");

  test("no sub-nav, no grouped sidebar, the selector is a menu, no redirect", () => {
    const html = fs.readFileSync(DEFAULT_PAGE, "utf8");
    expect(html).not.toContain("product-subnav");
    expect(html).not.toContain("sidebar-group-heading");
    expect(html).not.toContain("section-dropdown-link");
    expect(html).toContain("section-dropdown-menu");
    const home = fs.readFileSync(path.join(target.productRoot, "index.html"), "utf8");
    expect(home).not.toContain("window.location.replace");
  });

  test("the docs MCP item shows and the home <title> is the site title", () => {
    const html = fs.readFileSync(DEFAULT_PAGE, "utf8");
    expect(html).toContain('data-action="connect-docs-mcp"');
    const home = fs.readFileSync(path.join(target.productRoot, "index.html"), "utf8");
    expect(home).toMatch(/<title>Docs framework test fixture \([^)]*\)<\/title>/);
  });
});
