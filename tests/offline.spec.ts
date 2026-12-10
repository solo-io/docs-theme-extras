/**
 * `params.offline` — the build a consumer makes for readers on an air-gapped
 * network. See hugo-offline.toml (built by `make build-offline` into
 * public-offline/).
 *
 * The promise is that the THEME's own output loads nothing from another host.
 * Each check below that says "gone in the offline build" is paired with one
 * that says "present in the ordinary OSS build", so a check cannot pass just
 * because the fixture stopped exercising the feature.
 *
 * Reads the built HTML directly; skips when public-offline/ is absent, which
 * is the case on every consumer that runs this project against its own site.
 */
import { test, expect } from "@playwright/test";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const REPO = path.resolve(__dirname, "..");
const OFFLINE = path.join(REPO, "public-offline", "test");
const PUBLIC = path.join(REPO, "public-oss", "test");
const HAS_OFFLINE = fs.existsSync(path.join(OFFLINE, "v1", "everything", "index.html"));
const HAS_PUBLIC = fs.existsSync(path.join(PUBLIC, "v1", "everything", "index.html"));

// Hosts that the fixture's CONTENT names on purpose, not the theme. The theme
// cannot know whether an author's own <img src="https://…"> is reachable, so
// an offline build passes it through; a consumer whose content does this
// fixes the content. Each entry says where it comes from.
const CONTENT_HOSTS: Record<string, string> = {
  "avatars.githubusercontent.com": "a section card whose image is a full URL in fixture content",
};

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function read(root: string, rel: string): string {
  return fs.readFileSync(path.join(root, rel, "index.html"), "utf8");
}

/** Resolve a root-relative URL from a page to a file under the publish dir. */
function published(root: string, url: string): string {
  // publishDir is public-*/test and baseURL is /test, so /test/x maps to <root>/x.
  const rel = url.replace(/^\/test\//, "").split(/[?#]/)[0];
  return path.join(root, rel);
}

const ATTR_URL = /\b(?:src|href|poster|data)\s*=\s*"?((?:https?:)?\/\/[^"\s>]+)/gi;
const LOADING_TAG = /<(script|link|img|iframe|video|source|embed|object|track)\b[^>]*>/gi;

/** Every URL on another host that a page's markup asks the browser to fetch. */
function foreignLoads(html: string): Array<{ tag: string; url: string }> {
  const out: Array<{ tag: string; url: string }> = [];
  for (const m of html.matchAll(LOADING_TAG)) {
    const tag = m[1].toLowerCase();
    // A <link> fetches only for these rels; canonical/alternate are metadata.
    if (tag === "link" && !/\brel\s*=\s*"?(stylesheet|preload|modulepreload|preconnect|dns-prefetch|icon|manifest)/i.test(m[0])) continue;
    for (const u of m[0].matchAll(ATTR_URL)) out.push({ tag, url: u[1] });
  }
  for (const m of html.matchAll(/url\(\s*["']?((?:https?:)?\/\/[^"')\s]+)/gi)) out.push({ tag: "css url()", url: m[1] });
  // The openapi shortcode's viewers fetch the spec from these at page load.
  for (const m of html.matchAll(/\bdata-(?:spec|openapi)-url\s*=\s*"?((?:https?:)?\/\/[^"\s>]+)/gi)) out.push({ tag: "openapi spec", url: m[1] });
  return out;
}

function host(url: string): string {
  return new URL(url.startsWith("//") ? `https:${url}` : url).host;
}

test.describe("params.offline", () => {
  test.skip(!HAS_OFFLINE, "public-offline/ not built (make build-offline)");

  test("no page asks the browser for a file on another host", () => {
    const pages = walk(OFFLINE).filter((f) => f.endsWith(".html") && path.basename(f) !== "book.html");
    expect(pages.length, "the offline build has pages to scan").toBeGreaterThan(20);
    const hits: string[] = [];
    for (const f of pages) {
      for (const { tag, url } of foreignLoads(fs.readFileSync(f, "utf8"))) {
        if (CONTENT_HOSTS[host(url)]) continue;
        hits.push(`${path.relative(OFFLINE, f)}: <${tag}> ${url}`);
      }
    }
    expect([...new Set(hits)].slice(0, 20), "requests to another host in the offline build").toEqual([]);
  });

  test.describe("fonts", () => {
    const html = HAS_OFFLINE ? read(OFFLINE, "v1/everything") : "";

    test("no Google Fonts stylesheet or preconnect", () => {
      expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com/);
    });

    test("writes a face for Material Symbols, the brand font, and the consumer's own font", () => {
      for (const family of ["Material Symbols Outlined", "Open Sans", "Fixture Offline Sans"]) {
        expect(html, `@font-face for ${family}`).toMatch(new RegExp(`@font-face\\{font-family:"${family}"`));
      }
      // The class the Google stylesheet used to define, so icons still render
      // as glyphs and not as their ligature names.
      expect(html).toMatch(/\.material-symbols-outlined\{font-family:"Material Symbols Outlined"[^}]*font-feature-settings:"liga"/);
    });

    test("every font file a face names is published", () => {
      const urls = [...html.matchAll(/@font-face\{[^}]*src:url\("([^"]+)"\)/g)].map((m) => m[1]);
      expect(urls.length, "font URLs found").toBeGreaterThanOrEqual(4);
      for (const u of urls) {
        expect(u, "font URL is on this site").not.toMatch(/^(https?:)?\/\//);
        expect(fs.existsSync(published(OFFLINE, u)), `${u} is published`).toBe(true);
      }
    });
  });

  test.describe("Copy as Markdown menu", () => {
    const html = HAS_OFFLINE ? read(OFFLINE, "v1/everything") : "";

    test("leaves out every item that opens another host", () => {
      for (const action of ["connect-docs-mcp", "open-claude", "open-chatgpt", "open-perplexity", "download-pdf"]) {
        expect(html, `data-action="${action}"`).not.toContain(`data-action="${action}"`);
      }
    });

    test("keeps the items that work on the page itself", () => {
      for (const action of ["copy", "view", "print"]) {
        expect(html, `data-action="${action}"`).toContain(`data-action="${action}"`);
      }
    });
  });

  test("a hosted video is left out with a comment; no player points at another host", () => {
    const html = read(OFFLINE, "v1/everything");
    expect(html).toMatch(/<!-- video "[^"]+" is hosted on another site and left out of this offline build -->/);
    for (const m of html.matchAll(/<source src="([^"]+)"/g)) {
      expect(m[1], "video source is on this site").not.toMatch(/^(https?:)?\/\//);
    }
  });

  test("the render shortcode loads Showdown and jQuery from this site, byte-identical to the pinned CDN files", () => {
    const html = read(OFFLINE, "v2/changelog-render");
    const want: Record<string, string> = {
      "showdown-1.9.1.min.js": "sha512-L03kznCrNOfVxOUovR6ESfCz9Gfny7gihUX/huVbQB9zjODtYpxaVtIaAkpetoiyV2eqWbvxMH9fiSv5enX7bw==",
      "jquery-3.7.1.slim.min.js": "sha256-kmHvs0B+OpCW5GVHUNjv9rOmY0IvSIRcf7zGUDTDQM8=",
    };
    for (const [name, integrity] of Object.entries(want)) {
      const m = html.match(new RegExp(`<script[^>]*src="([^"]*${name.replace(/\./g, "\\.")})"[^>]*integrity="([^"]+)"`));
      expect(m, `<script> for ${name}`).not.toBeNull();
      const [, src, attr] = m!;
      expect(src).not.toMatch(/^(https?:)?\/\//);
      expect(attr).toBe(integrity);
      const [algo, b64] = integrity.split("-");
      const file = fs.readFileSync(published(OFFLINE, src));
      expect(crypto.createHash(algo).update(file).digest("base64"), `${name} matches its integrity value`).toBe(b64);
    }
  });
});

// The offline fixture is built on the OSS brand only, so the enterprise brand's
// font (Nunito) is never written into a page there. Check at source that every
// file the partial can name, for either brand, ships with the module: a typo
// in a slug, or a file left out of a commit, fails the enterprise consumer's
// offline build with "not found under assets/".
test.describe("params.offline font files (source)", () => {
  const PARTIAL = path.join(REPO, "layouts", "partials", "themeExtras", "offline-fonts.html");
  test.skip(!fs.existsSync(PARTIAL), "offline-fonts.html not present (consumer target)");

  test("every font file offline-fonts.html can name, on either brand, is in assets/", () => {
    const src = fs.readFileSync(PARTIAL, "utf8");
    const slugs = [...src.matchAll(/\$brandSlug = "([a-z-]+)"/g)].map((m) => m[1]);
    expect(slugs.sort(), "one font per brand").toEqual(["nunito", "open-sans"]);
    const files = [
      ...[...src.matchAll(/"path" "(fonts\/offline\/[^"%]+)"/g)].map((m) => m[1]),
      ...slugs.flatMap((s) => [`fonts/offline/${s}-latin-wght-normal.woff2`, `fonts/offline/${s}-latin-ext-wght-normal.woff2`]),
    ];
    expect(files.length).toBeGreaterThanOrEqual(5);
    for (const f of files) {
      expect(fs.existsSync(path.join(REPO, "assets", f)), `assets/${f}`).toBe(true);
    }
  });
});

// The openapi shortcode fetches its viewer assets and a `url` spec at build
// time, and an ordinary build falls back to cdnjs or the spec's host at page
// load when a fetch fails. The fixture's fetches succeed and its specs use
// `src`, so the built pages cannot show that an offline build refuses those
// fallbacks. Check at source that every fallback is guarded.
test.describe("params.offline openapi fallbacks (source)", () => {
  const SHORTCODE = path.join(REPO, "layouts", "_shortcodes", "openapi.html");
  test.skip(!fs.existsSync(SHORTCODE), "openapi.html not present (consumer target)");

  test("every CDN fallback fails an offline build instead", () => {
    const src = fs.readFileSync(SHORTCODE, "utf8");
    for (const v of ["cssUrl", "bundleUrl", "presetUrl", "scalarUrl"]) {
      expect(src, `offline errorf for $${v}`).toMatch(
        new RegExp(`\\{\\{ if site\\.Params\\.offline \\}\\}\\{\\{ errorf [^\\n]*\\$${v} \\}\\}\\{\\{ end \\}\\}`),
      );
    }
  });

  test("a `url` spec is served from the site, or the offline build fails", () => {
    const src = fs.readFileSync(SHORTCODE, "utf8");
    expect(src).toMatch(
      /\{\{ if site\.Params\.offline \}\}\s*\{\{ with \$specResource \}\}\{\{ \$url = \.RelPermalink \}\}\{\{ else \}\}\{\{ errorf /,
    );
  });
});

// The other half of every check above: with the setting off, nothing changes.
test.describe("params.offline off (the ordinary OSS build)", () => {
  test.skip(!HAS_PUBLIC || !HAS_OFFLINE, "needs both public-oss/ and public-offline/ (make build-oss build-offline)");

  test("publishes none of the offline font or script files", () => {
    const files = walk(PUBLIC).map((f) => path.basename(f));
    for (const name of ["material-symbols-outlined.woff2", "open-sans-latin-wght-normal.woff2", "showdown-1.9.1.min.js", "jquery-3.7.1.slim.min.js"]) {
      expect(files, name).not.toContain(name);
    }
  });

  test("still loads Google Fonts and still has the Open in … items", () => {
    const html = read(PUBLIC, "v1/everything");
    expect(html).toContain("fonts.googleapis.com/css2?family=Material+Symbols+Outlined");
    expect(html).not.toContain("@font-face{font-family:\"Material Symbols Outlined\"");
    for (const action of ["connect-docs-mcp", "open-claude", "open-chatgpt", "open-perplexity"]) {
      expect(html, `data-action="${action}"`).toContain(`data-action="${action}"`);
    }
  });

  test("still plays the hosted video and loads the render shortcode's scripts from their CDNs", () => {
    expect(read(PUBLIC, "v1/everything")).toMatch(/<source src="https:\/\/videos\.example\.test\//);
    const render = read(PUBLIC, "v2/changelog-render");
    expect(render).toContain("https://cdnjs.cloudflare.com/ajax/libs/showdown/1.9.1/showdown.min.js");
    expect(render).toContain("https://code.jquery.com/jquery-3.7.1.slim.min.js");
  });
});
