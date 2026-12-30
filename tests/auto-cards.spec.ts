import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { TEST_PRODUCT_ROOT, readFixture } from "./helpers/fixture";
import { target } from "./helpers/target";

// Section index pages auto-render <a class="section-card"> for each child
// page, populated from the child's frontmatter title and description. This
// is rendered by the theme's list.html, suppressed via Page.Store
// "hasManualCards" only when the page's own content already includes a
// {{< cards >}} block. The fixture's per-version landings (_index.md) have
// no manual cards, so auto-generation should fire.

const BASE_URL = "/" + target.baseURL.replace(/^\/+|\/+$/g, "");

type SectionCheck = {
  name: string;
  filePath: string;
  expected: { href: string; title: string; descriptionContains: string }[];
};

// Per-version expected card set on the section landing page. The two
// children ("everything", "rebased") are fixture-specific; the version
// list comes from CONFIG.
const CHILD_TOPICS = [
  {
    slug: "everything",
    title: "Everything",
    descriptionContains: "Every shortcode the framework cares about",
  },
  {
    slug: "rebased",
    title: "Rebased",
    descriptionContains: "rendered through the rebase shortcode",
  },
  {
    slug: "trailing-step",
    title: "Trailing step",
    descriptionContains: "Regression page for the percent-form version",
  },
  // enterprise-kgateway-traffic-policy is a long, single-word CRD-style title
  // added (in every version) to exercise sidebar/pager label wrapping. It has
  // no manual cards, so it also surfaces as a section card on each index.
  {
    slug: "enterprise-kgateway-traffic-policy",
    title: "EnterpriseKgatewayTrafficPolicy",
    descriptionContains: "long, unbreakable CRD-style title",
  },
];

// Spec is fixture-specific: it asserts that every version's section index
// auto-renders cards for `everything` and `rebased` (the fixture's two
// child topics). Real product content has different child topics and a
// different per-version URL shape — drop entries where the expected
// section-index file doesn't exist on disk. If all drop, the for-loop
// below generates zero tests and the spec is effectively a no-op for that
// consumer.
// block-direct is a v2-only page (block-content patterns placed directly on
// the page, no reuse/rebase). It renders a section card on the v2 index only,
// so it's appended per-version rather than added to the shared CHILD_TOPICS.
const V2_ONLY_TOPICS = [
  {
    slug: "block-direct",
    title: "Block Direct",
    descriptionContains: "placed directly on the page",
  },
  {
    slug: "cond-reuse-table",
    title: "Cond Reuse Table",
    descriptionContains: "with a nested reuse",
  },
  // redirect is a v2-only page exercising the redirect shortcode. Like
  // block-direct it's a direct page (no reuse/rebase), so it surfaces as a
  // section card on the v2 index only. tests/redirect.spec.ts covers its
  // emitted markup.
  {
    slug: "redirect",
    title: "Redirect",
    descriptionContains: "Exercises the redirect shortcode",
  },
  // nav-group is a child-bearing SECTION added so the left nav renders a
  // collapsible branch (data-sidebar-item) for sidebar-rail.spec.ts. It still
  // shows as a section card on the v2 index like any other child topic.
  {
    slug: "nav-group",
    title: "Nav group",
    descriptionContains: "collapsible branch",
  },
  // card-path is the fixture's only page using `{{< card path= >}}` (every other
  // card passes `link=`), added to cover that resolution branch — see
  // tests/card-path.spec.ts. Plain child topic, so it also gets a section card.
  {
    slug: "card-path",
    title: "Card path",
    descriptionContains: "resolves against the current version root",
  },
  // A content directory named after the registered `nested` section, sitting
  // BELOW the version segment. It exists to pin that section detection is
  // constrained by POSITION rather than name — see
  // tests/section-nested-versions.spec.ts. It is an ordinary child topic of the
  // v2 tree, so it gets an ordinary section card, and that is part of the point:
  // if it were mistaken for a section it would not behave like normal content.
  {
    slug: "nested",
    title: "Nested (name collision)",
    descriptionContains: "share a name with a registered section",
  },
  // cond-section is the NO-SECTION control for tests/conditional-section.spec.ts:
  // the same conditional-text gates as /test/nested/v2/cond-section/, but on a
  // page whose version tree hangs directly off the product. Ordinary child
  // topic of the v2 tree, so it gets an ordinary section card.
  {
    slug: "cond-section",
    title: "Section gating (no section)",
    descriptionContains: "outside any section tree",
  },
  // glossary-term is the fixture's only page calling the `gloss` shortcode, added
  // so tests/book-document.spec.ts can assert that a book keeps the TERM and
  // drops its tooltip definition — the web page hides that tooltip via
  // glossary.css, which a book document never loads. Ordinary child topic of
  // the v2 tree, so it gets an ordinary section card.
  {
    slug: "glossary-term",
    title: "Glossary term",
    descriptionContains: "gloss shortcode",
  },
  // alias-target is the moved page behind the SHAPE_ALIAS_* markers in
  // link-hextra-shapes.md (tests/link-hextra-shapes.spec.ts). It has to be a
  // LISTED page, because utils/alias-map.html indexes site.Pages, which leaves
  // out `build.list: never` pages. So it also gets a section card.
  {
    slug: "alias-target",
    title: "Alias target",
    descriptionContains: "old paths survive as aliases",
  },
  // alias-second is the real page that alias-target also claims as an alias,
  // and the second claimer of a disputed alias (SHAPE_ALIAS_REAL and
  // SHAPE_ALIAS_DISPUTED). Listed for the same reason as alias-target.
  {
    slug: "alias-second",
    title: "Alias second claimer",
    descriptionContains: "another page claims as an alias",
  },
];

// removed-feature is a v1-ONLY page: it is the fixture's only page with no
// counterpart in the current version (v2), which is what makes
// utils/version-noindex.html's "a page that exists only in an old version stays
// indexable" branch observable — see tests/version-noindex.spec.ts. Like the
// v2-only pages above it is a plain child topic, so it also surfaces as a
// section card, on the v1 index only.
const V1_ONLY_TOPICS = [
  {
    slug: "removed-feature",
    title: "Removed feature",
    descriptionContains: "old-version history stays indexable",
  },
];

const sectionPages: SectionCheck[] = target.versions
  .map((v) => ({
    name: `${v} section index`,
    filePath: path.join(TEST_PRODUCT_ROOT, v, "index.html"),
    expected: [
      ...CHILD_TOPICS,
      ...(v === "v2" ? V2_ONLY_TOPICS : []),
      ...(v === "v1" ? V1_ONLY_TOPICS : []),
    ].map(
      (t) => ({
        href: `${BASE_URL}/${v}/${t.slug}/`,
        title: t.title,
        descriptionContains: t.descriptionContains,
      }),
    ),
  }))
  .filter((s) => fs.existsSync(s.filePath));

function extractCards(
  html: string,
): { href: string; title: string; description: string }[] {
  // Each card is <a class="section-card" href="..."> ...
  //   <p class="section-card-title">TITLE</p>
  //   <p class="section-card-desc">DESC</p>
  // </a>
  const out: { href: string; title: string; description: string }[] = [];
  // A consumer that builds with `hugo --minify` strips quotes around attribute
  // values (`class=section-card` rather than `class="section-card"`). The
  // bundled fixture build (see the Makefile) does NOT minify, so locally the
  // attributes are quoted; the optional-quote matching below keeps this spec
  // correct against BOTH a minified consumer build and the quoted fixture.
  // Match each `<a>` tag, then pull class/href from its attributes with
  // optional quotes. `section-card` is an exact class (not a prefix of
  // `section-card-title`/`-desc`/`-body`), so require a non-hyphen boundary
  // after it.
  const cardRe = /<a\s+([^>]*)>([\s\S]*?)<\/a>/g;
  for (const match of html.matchAll(cardRe)) {
    const attrs = match[1];
    if (!/\bclass=("?)section-card\1(?=[\s>]|$)/.test(attrs)) continue;
    const hrefMatch = attrs.match(/\bhref=("?)([^"\s>]+)\1/);
    if (!hrefMatch) continue;
    const inner = match[2];
    const titleMatch = inner.match(
      /<p[^>]*\bclass=("?)section-card-title\1[^>]*>([\s\S]*?)<\/p>/,
    );
    const descMatch = inner.match(
      /<p[^>]*\bclass=("?)section-card-desc\1[^>]*>([\s\S]*?)<\/p>/,
    );
    // Strip any badge spans from the title: list.html appends
    // `<span class="section-card-badge ...">LABEL</span>` next to the
    // title text when the target page sets enterprise/alpha/etc. flags.
    // The badge presence is asserted separately; here we want just the
    // human-readable title text.
    const rawTitle = titleMatch?.[2] ?? "";
    // Match any badge span regardless of attribute quoting. Minify keeps
    // quotes only on multi-class values (e.g. `class="section-card-badge
    // badge-oss"`) and drops them on single-class ones (`class=section-card-badge`),
    // so match `section-card-badge` anywhere in the span's attributes.
    const titleWithoutBadges = rawTitle.replace(
      /<span\b[^>]*\bsection-card-badge[^>]*>[\s\S]*?<\/span>/g,
      "",
    );
    out.push({
      href: hrefMatch[2],
      title: titleWithoutBadges.replace(/\s+/g, " ").trim(),
      description: (descMatch?.[2] ?? "").replace(/\s+/g, " ").trim(),
    });
  }
  return out;
}

for (const section of sectionPages) {
  test.describe(`auto-generated cards: ${section.name}`, () => {
    test(`${section.filePath} exists`, () => {
      expect(fs.existsSync(section.filePath)).toBe(true);
    });

    test(`renders one section-card per child topic`, () => {
      const html = readFixture(section.filePath);
      const cards = extractCards(html);
      expect(cards.length, `expected ${section.expected.length} cards, got ${cards.length}`).toBe(
        section.expected.length,
      );
    });

    for (const exp of section.expected) {
      test(`card for ${exp.title} has correct href, title, description`, () => {
        const html = readFixture(section.filePath);
        const cards = extractCards(html);
        const card = cards.find((c) => c.title === exp.title);
        expect(card, `no auto-card with title ${exp.title}`).toBeDefined();
        expect(card!.href).toBe(exp.href);
        expect(card!.description).toContain(exp.descriptionContains);
      });

      test(`card href for ${exp.title} resolves to a built page`, () => {
        const html = readFixture(section.filePath);
        const cards = extractCards(html);
        const card = cards.find((c) => c.href === exp.href);
        expect(card, `no auto-card href ${exp.href}`).toBeDefined();
        const rel = exp.href.replace(new RegExp(`^${BASE_URL}/`), "").replace(/\/$/, "");
        const targetFile = path.join(TEST_PRODUCT_ROOT, rel, "index.html");
        expect(fs.existsSync(targetFile), `card href ${exp.href} → ${targetFile} missing`).toBe(true);
      });
    }
  });
}

// NOTE: distinguishing manual `{{< card >}}` blocks from list.html's
// auto-generated section cards is not possible from rendered HTML alone —
// they share the `.section-card` class. The "no auto-leak on everything
// pages" check that lived here was a category error; removed. Auto-card
// presence on section *index* pages (above) is the meaningful coverage.
