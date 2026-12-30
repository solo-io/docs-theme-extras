import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { TEST_PRODUCT_ROOT, readFixture } from "./helpers/fixture";
import { target } from "./helpers/target";

// What `path` may contain, and what each shape emits.
//
// WHY THIS EXISTS. link-hextra had 16 tests across three files and not one of
// them covered its INPUT CONTRACT. The existing specs pin path REWRITING
// (`reference/api` routed to enterprise subpages, cel subpages collapsed) and
// version inference — both of which assume you already know what a valid `path`
// looks like. Nothing said whether a leading slash is required, what an anchor
// does, or what happens if you pass the wrong argument name. USAGE.md had one
// sentence about the shortcode and no parameter list.
//
// The cost of that gap, measured: two agentgateway.dev pages called
// `{{< link-hextra link="https://…" >}}`. `link` is not a parameter on any copy
// of this shortcode, so `path` was empty and the emitted href was the bare
// version root — a real page, so nothing 404'd and nobody noticed the link went
// somewhere else for months.
//
// So this spec is deliberately about SHAPES rather than routing rules, and it
// pins the broken shapes as well as the working ones. A test that only shows the
// happy path is what left the contract undiscoverable in the first place.
//
// Fixture: fixture/content/en/test/v2/link-hextra-shapes.md. Every call passes
// `version="v2"` explicitly, because the fixture's URL pattern (`/test/v2/`) has
// no segment that looks like a version, so inference would warn and
// hugo-warnings.spec.ts would fail. Inference is covered separately in
// link-hextra-lts-version.spec.ts.

const PAGE = path.join(TEST_PRODUCT_ROOT, "v2", "link-hextra-shapes", "index.html");
// Fixture-only page, deliberately not in CONFIG [[pages]].
const IS_FIXTURE_TARGET = fs.existsSync(PAGE);

/** href for a given SHAPE_* marker on the fixture page. */
function hrefFor(html: string, marker: string): string | null {
  const re = new RegExp(
    `href=["']?([^"' >]+)["']?[^>]*>${marker}\\b`,
  );
  return html.match(re)?.[1] ?? null;
}

test.describe("link-hextra path shapes", () => {
  test.skip(!IS_FIXTURE_TARGET, "fixture-only page");

  const html = () => readFixture(PAGE);

  test("the fixture page rendered and carries every marker", () => {
    const h = html();
    for (const m of [
      "SHAPE_CANONICAL", "SHAPE_NO_TRAILING", "SHAPE_NESTED",
      "SHAPE_FRAGMENT", "SHAPE_FRAGMENT_BARE", "SHAPE_EXPLICIT_V1",
      "SHAPE_NO_LEADING", "SHAPE_DOUBLE_SLASH",
      "SHAPE_ALIAS_ABS", "SHAPE_ALIAS_REL", "SHAPE_ALIAS_QUERY", "SHAPE_ALIAS_SECTION",
      "SHAPE_ALIAS_NONE", "SHAPE_ALIAS_REAL", "SHAPE_ALIAS_DISPUTED",
    ]) {
      expect(hrefFor(h, m), `${m} produced no href — the page or the marker moved`).not.toBeNull();
    }
  });

  test("an absolute path with both slashes is emitted unchanged", () => {
    expect(hrefFor(html(), "SHAPE_CANONICAL")).toBe("/test/v2/everything/");
  });

  // A trailing slash is appended so the link does not eat a 301.
  test("a missing trailing slash is added", () => {
    expect(hrefFor(html(), "SHAPE_NO_TRAILING")).toBe("/test/v2/everything/");
  });

  test("a nested path keeps its structure", () => {
    expect(hrefFor(html(), "SHAPE_NESTED")).toBe(
      "/test/v2/reference/api-kubespec/policies/",
    );
  });

  // No trailing slash is appended after a fragment — `/page/#a/` would not
  // resolve to the anchor.
  test("a fragment suppresses the trailing slash", () => {
    expect(hrefFor(html(), "SHAPE_FRAGMENT")).toBe("/test/v2/everything/#a-heading");
  });

  // Documents a real sharp edge: the slash-append is skipped for ANY path
  // containing "#", so a fragment on a slashless path stays slashless and the
  // browser takes a redirect before it can scroll. Authors should write the
  // trailing slash themselves before the "#".
  test("a fragment on a slashless path stays slashless (takes a redirect)", () => {
    expect(hrefFor(html(), "SHAPE_FRAGMENT_BARE")).toBe("/test/v2/everything#a-heading");
  });

  // This is the mechanism `rebase` uses to retarget a link into another version
  // tree; if it stopped working, cross-version links would silently follow the
  // page they are on.
  test("an explicit version overrides inference", () => {
    expect(hrefFor(html(), "SHAPE_EXPLICIT_V1")).toBe("/test/v1/everything/");
  });

  // Was PINNED AS BROKEN: `path` with no leading slash used to fuse with the
  // version segment into `/test/v2everything/`, silently. Fixed by
  // normalizing a missing leading slash in link-hextra.html — a docs-hub-wide
  // scan found dozens of real, currently-working `link path="foo/"` call
  // sites (link forwards here now) that only worked because `link`'s old
  // implementation always inserted the separator itself.
  test("a path with no leading slash is normalized, not fused", () => {
    expect(hrefFor(html(), "SHAPE_NO_LEADING")).toBe("/test/v2/everything/");
  });

  test("a doubled slash is collapsed", () => {
    expect(hrefFor(html(), "SHAPE_DOUBLE_SLASH")).toBe("/test/v2/everything/");
  });

  // Alias fallback (utils/alias-map.html). A path that is not a real page but
  // is claimed by a moved page's `aliases:` is retargeted to that page. The old
  // URL is only a meta-refresh stub with no heading IDs, so leaving the link
  // alone breaks the anchor: Lychee reports "Cannot find fragment", and a
  // browser drops the fragment on the refresh. Found on the docs hub, where
  // rebased OSS content links to moved kagent and kgateway pages.
  test("an absolute alias is retargeted to the moved page, keeping the fragment", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_ABS")).toBe("/test/v2/alias-target/#an-anchor");
  });

  test("a relative alias resolves against the moved page's directory", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_REL")).toBe("/test/v2/alias-target/#an-anchor");
  });

  test("the link shortcode gets the same fallback and keeps the query", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_QUERY")).toBe(
      "/test/v2/alias-target/?x=1#an-anchor",
    );
  });

  test("a path that is neither a page nor an alias is left as written", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_NONE")).toBe(
      "/test/v2/alias-old/nothing-here/#an-anchor",
    );
  });

  test("a relative alias on a section page resolves against the section's parent", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_SECTION")).toBe("/test/v2/nested/#an-anchor");
  });

  // The fallback's safety claim: a real page's path is never retargeted, even
  // when another page also lists that path in `aliases:`. Hugo then writes the
  // page and the stub to the same file, and either can win (it varies from
  // build to build, so nothing here reads that file). That is a content bug
  // the build warns about, not something the resolver should paper over.
  test("a real page's path is left as written, even when another page claims it", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_REAL")).toBe("/test/v2/alias-second/#an-anchor");
  });

  test("an alias that two pages claim is left as written", () => {
    expect(hrefFor(html(), "SHAPE_ALIAS_DISPUTED")).toBe(
      "/test/v2/alias-old/disputed/#an-anchor",
    );
  });

  // The fixture's alias stubs must exist where the resolver thinks they do, or
  // the tests above could pass against keys Hugo never publishes.
  test("Hugo published the alias stubs at the paths the resolver indexed", () => {
    for (const [p, to] of [
      ["v2/alias-old/moved-abs", "/test/v2/alias-target/"],
      ["v2/alias-old-rel", "/test/v2/alias-target/"],
      ["v2/nested-old", "/test/v2/nested/"],
    ]) {
      const f = path.join(TEST_PRODUCT_ROOT, p, "index.html");
      expect(fs.existsSync(f), `${f} missing`).toBe(true);
      expect(readFixture(f)).toContain(to);
    }
  });

});

// Warnings from the alias fallback, read from the build logs. The fixture
// allowlists the two deliberate ones in [allowlists].hugoWarnings, so
// hugo-warnings.spec.ts stays green; these tests make sure they still fire.
test.describe("alias fallback warnings", () => {
  test.skip(!IS_FIXTURE_TARGET, "fixture-only page");
  const log = () => {
    const f = target.buildLog;
    test.skip(!f || !fs.existsSync(f), "no build log");
    return fs.readFileSync(f!, "utf8");
  };

  test("an alias that is a real page's URL warns on every build", () => {
    expect(log()).toMatch(
      /WARN .*\/test\/v2\/alias-target\/ lists alias "\/v2\/alias-second", which is the URL of the page at \/test\/v2\/alias-second\//,
    );
  });

  test("a link to an alias that two pages claim warns, naming both", () => {
    expect(log()).toMatch(
      /WARN .*\/test\/v2\/link-hextra-shapes\/ links to \/test\/v2\/alias-old\/disputed\/, an alias claimed by \/test\/v2\/alias-(target|second)\/ and \/test\/v2\/alias-(target|second)\//,
    );
  });

  test("retargeted links are not reported unless the site opts in", () => {
    expect(log()).not.toContain("docs-theme-extras-alias-link");
  });

  // hugo-oss-prodhost.toml sets params.themeExtras.warnAliasLinks = true. It is
  // built by `make test-oss` only, so the enterprise run skips this.
  test("with warnAliasLinks on, each retargeted link is reported", () => {
    const f = path.join(__dirname, "..", ".build-oss-prodhost.log");
    test.skip(!fs.existsSync(f), "prodhost overlay not built");
    const prod = fs.readFileSync(f, "utf8");
    for (const [from, to] of [
      ["/test/v2/alias-old/moved-abs/", "/test/v2/alias-target/"],
      ["/test/v2/alias-old-rel/", "/test/v2/alias-target/"],
      ["/test/v2/nested-old/", "/test/v2/nested/"],
    ]) {
      expect(prod).toContain(
        `/test/v2/link-hextra-shapes/ links to ${from}, an alias of ${to}; link to the new path.`,
      );
    }
    expect(prod).not.toContain("links to /test/v2/alias-second/,");
  });
});

// The input contract itself, read off the shipped template. These are cheap and
// catch the "wrong argument name" class of bug that motivated the whole spec.
test.describe("link-hextra parameter contract", () => {
  test("takes exactly path, version and product — no link/url/href", () => {
    const file = path.resolve(__dirname, "../layouts/_partials/utils/resolve-link.html");
    test.skip(!fs.existsSync(file), "module-relative path only");
    const src = fs
      .readFileSync(file, "utf8")
      .replace(/\{\{-?\s*\/\*[\s\S]*?\*\/\s*-?\}\}/g, "");

    // Excludes `.Store.Get`/`.Params.Get`-style calls, which are a different
    // Hugo API (page store / params map) than the shortcode's own `.Get`
    // call-argument reader this test is scoping to.
    const params = [...src.matchAll(/(?<!Store)(?<!Params)\.Get\s+"([a-zA-Z]+)"/g)].map(
      (m) => m[1],
    );
    expect([...new Set(params)].sort()).toEqual(["path", "product", "version"]);

    // An external URL is not a supported input: there is no parameter to pass
    // one through, and there would be nothing to resolve if there were. Use a
    // plain markdown link. This assertion is what makes that discoverable.
    for (const bogus of ["link", "url", "href", "to"]) {
      expect(
        params,
        `\`${bogus}=\` looks like it would work but is not read — if it is ` +
          "being added, document it in USAGE.md at the same time",
      ).not.toContain(bogus);
    }
  });

  test("an empty path warns instead of silently emitting the version root", () => {
    const file = path.resolve(__dirname, "../layouts/_partials/utils/resolve-link.html");
    test.skip(!fs.existsSync(file), "module-relative path only");
    const src = fs.readFileSync(file, "utf8");
    expect(
      /if not \$path[\s\S]{0,400}?warnf/.test(src),
      "the empty-path warning is gone — a misspelled argument name silently " +
        "emits the version root, which is usually a real page, so the wrong " +
        "link ships unnoticed",
    ).toBe(true);
  });

  // Migration guard for the tagged-versions model (CHANGELOG [0.2.2]). There is
  // now exactly ONE versions list, site.Params.versions, and a version that
  // belongs to only some sections says so in its own `sections` field. The old
  // shape — a section carrying its own `params.sections.<x>.versions` list —
  // meant every reader had to remember to walk BOTH lists, and most did not:
  //
  //   resolve-link.html            forgot -> 311 hrefs lost their version segment
  //                                         on agentgateway.dev (v0.2.1)
  //   flexsearch.js                forgot -> visibleVersions empty, search filter
  //                                         silently inert
  //   version-noindex.html         forgot -> partial entirely inert, no robots meta
  //   warn-missing-description.html walked both (the only one that did)
  //
  // So this asserts the shape cannot come back: no active template code may read
  // a per-section versions list. Comments are stripped first, since several files
  // legitimately DESCRIBE the old shape in their migration notes.
  test("no template reads a per-section versions list (the two-list shape stays gone)", () => {
    const root = path.resolve(__dirname, "..");
    test.skip(!fs.existsSync(path.join(root, "layouts")), "module-relative path only");

    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (/\.(html|js)$/.test(e.name)) files.push(full);
      }
    };
    walk(path.join(root, "layouts"));
    const assets = path.join(root, "assets");
    if (fs.existsSync(assets)) walk(assets);

    // Strip Hugo template comments AND `//` line comments (flexsearch.js carries
    // its Hugo template code inside JS comments, so both forms matter).
    const strip = (src: string) =>
      src
        .replace(/\{\{-?\s*\/\*[\s\S]*?\*\/\s*-?\}\}/g, "")
        .split("\n")
        .filter((l) => !/^\s*\/\//.test(l) || /\{\{/.test(l))
        .join("\n");

    // The SPLIT form gets its own exact check below, not a regex here: it is
    // two statements (`$cfg := index site.Params.sections .` then
    // `$cfg.versions`), and a pattern loose enough to catch the assignment also
    // flags the LEGITIMATE registry reads — utils/resolve-sections.html reads
    // `title` and `externalURL` from exactly that lookup. Matching the
    // assignment alone therefore fails the honest callers, which is how a guard
    // gets deleted rather than fixed.
    //
    // `.versions` reached through a sections lookup, in any of the forms used
    // before the migration.
    const BAD = [
      /\(index\s+(?:\$\.)?[Ss]ite\.Params\.sections\s+\$?\w+\)\.versions/,

      /\$s\.versions/,
      /\$data\.versions/,
      /sections\.\w+\.versions/,
    ];

    const offenders: string[] = [];
    for (const f of files) {
      const src = strip(fs.readFileSync(f, "utf8"));
      if (BAD.some((re) => re.test(src))) offenders.push(path.relative(root, f));
    }
    // Exact split-form detection: find every variable assigned from the
    // sections registry, then see whether THAT variable is used with
    // `.versions` in the same file. This is what the dead remap in
    // sidebar.html looked like, and it is why that code outlived the migration.
    for (const f of files) {
      const src = strip(fs.readFileSync(f, "utf8"));
      const vars = [
        ...src.matchAll(/(\$\w+)\s*:=\s*index\s+(?:\$\.)?[Ss]ite\.Params\.sections\s/g),
      ].map((m) => m[1]);
      for (const v of vars) {
        const used = new RegExp(`\\${v}\\.versions\\b`).test(src);
        if (used) {
          const rel = path.relative(root, f);
          if (!offenders.includes(rel)) offenders.push(rel);
        }
      }
    }

    expect(
      offenders,
      "these files read a per-section versions list, which no longer exists. A " +
        "version that applies to only some sections belongs in " +
        "site.Params.versions with a `sections` field; resolve it through " +
        "utils/resolve-section-versions.html rather than reading config directly.",
    ).toEqual([]);
  });
});
