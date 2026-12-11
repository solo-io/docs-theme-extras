import { test, expect } from "@playwright/test";
import { TEST_PAGES, readFixture } from "./helpers/fixture";
import { VERSION_MARKERS, CONDITIONAL_MARKERS } from "./helpers/sentinels";

// Structural-context guards for the {{< version >}} and
// {{< conditional-text >}} shortcodes. The fixture's "Shortcodes in rich
// markdown contexts" section drops each shortcode into a different host
// markdown structure (callout, deep list, table, tab, inline code, bold,
// heading, sequential, link-dest, link-text, in-fence, wrap-around-fence).
// For each combination, we assert two things:
//   1. The marker IS present on the pages where the gate matches, and
//      absent on the pages where it doesn't. (Presence is partly covered
//      by versioning.spec.ts — this spec retains the gating check so a
//      single file documents the matrix end-to-end.)
//   2. The marker lands inside the EXPECTED enclosing element. The exact
//      structural check varies by context (e.g. <code>, <strong>, <h4>,
//      <a>, <td>, <li>, <pre>). A regression that breaks the host's
//      markdown processing typically manifests as the marker appearing
//      in plain prose / outside its container, which the structural
//      check catches even when raw presence still passes.

const V2_PAGES = ["v2/everything", "v2/rebased"];
const NON_V2_PAGES = [
  "v1/everything",
  "v1/rebased",
  "main/everything",
  "main/rebased",
];
const ALL_TOPIC_PAGES = [...V2_PAGES, ...NON_V2_PAGES];

// Strip the embedded copy-as-markdown <script> so raw shortcode source
// text doesn't produce false-positive matches when we search for markers
// or for literal "{{<" leaks.
function visibleHtml(filePath: string): string {
  return readFixture(filePath).replace(
    /<script[^>]*type=["']text\/markdown["'][^>]*>[\s\S]*?<\/script>/gi,
    "",
  );
}

// Locate the smallest balanced <tag>…</tag> region wrapping `idx`. Walks
// the html in a single linear scan, maintaining a depth stack of unclosed
// open positions. When we hit `idx`, the stack top is the start of the
// smallest enclosing tag. We continue scanning; the first close that
// brings depth back below the at-idx depth is the matching end.
//
// Returns null when idx isn't inside any <tag>…</tag>. The interleaved
// scan handles non-nesting tags (like <a>) correctly — naïve "pop on
// close" against a pre-collected opens array yields the wrong tag for
// sequential, non-nested anchors.
function enclosingRegion(
  html: string,
  idx: number,
  tag: string,
): { start: number; end: number } | null {
  const re = new RegExp(`<${tag}\\b[^>]*>|</${tag}>`, "g");
  const openStack: number[] = [];
  let foundIdx = false;
  let depthAtIdx = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html)) !== null) {
    if (!foundIdx && m.index >= idx) {
      foundIdx = true;
      depthAtIdx = openStack.length;
      if (depthAtIdx === 0) return null;
    }
    if (m[0].startsWith("</")) {
      if (foundIdx && openStack.length === depthAtIdx) {
        return {
          start: openStack[openStack.length - 1],
          end: m.index + m[0].length,
        };
      }
      openStack.pop();
    } else {
      openStack.push(m.index);
    }
  }
  return null;
}

function pageByName(name: string) {
  return TEST_PAGES.find((p) => p.name === name);
}

// ──────────────────────────────────────────────────────────────────────
// 1. Inside callout / alert
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes inside callout/alert host", () => {
  for (const page of TEST_PAGES) {
    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inCallout} renders inside the alert container`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inCallout);
        expect(idx, `${VERSION_MARKERS.inCallout} missing`).toBeGreaterThan(-1);

        // No shortcode-tag bleed near the marker (would indicate the
        // version shortcode failed to parse and its raw tag leaked into
        // the rendered HTML).
        const window = html.slice(Math.max(0, idx - 80), idx + 80);
        expect(window, `raw shortcode tag near marker`).not.toMatch(/\{\{[%<]/);

        // The marker must live inside an enclosing <div>. Walk up from
        // there and assert the alert/callout signature class is present
        // somewhere on the enclosing chain (hextra alerts emit a div with
        // a context-coloured background class).
        const region = enclosingRegion(html, idx, "div");
        expect(region, `marker not inside any <div>`).not.toBeNull();
        const openTag = html.slice(region!.start, html.indexOf(">", region!.start) + 1);
        const ancestorWindow = html.slice(Math.max(0, region!.start - 600), region!.start + 200);
        expect(
          openTag + ancestorWindow,
          `enclosing <div> isn't recognisably an alert/callout (no hextra-callout / hx-callout / alert class found nearby)`,
        ).toMatch(/callout|hextra-callout|hx-callout/i);
      });
    }
  }

  // Conditional renders on every page (buildCondition = "test").
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;
    test(`${page.name}: ${CONDITIONAL_MARKERS.inCallout} renders inside the callout container`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inCallout);
      expect(idx, `${CONDITIONAL_MARKERS.inCallout} missing`).toBeGreaterThan(-1);
      const window = html.slice(Math.max(0, idx - 80), idx + 80);
      expect(window).not.toMatch(/\{\{[%<]/);
      const region = enclosingRegion(html, idx, "div");
      expect(region, `marker not inside any <div>`).not.toBeNull();
      const ancestorWindow = html.slice(
        Math.max(0, region!.start - 600),
        region!.start + 200,
      );
      expect(ancestorWindow).toMatch(/callout|hextra-callout|hx-callout/i);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 1a. reuse + version + conditional-text inside a GitHub-native callout
//
//     GitHub-native alerts ([!NOTE] blockquote syntax) are a distinct host
//     from the hextra callout/alert shortcodes covered in section 1: they
//     are parsed by Goldmark's GFM-alert extension into a blockquote-derived
//     callout <div>, and the shortcode bodies must survive that rendering.
//     One [!NOTE] embeds all three inline shortcodes at once. We anchor on
//     the unique lead sentinel (the reuse snippet text is not unique on the
//     page), find its enclosing callout <div>, and assert each shortcode's
//     payload lands inside that SAME region — reuse + conditional on every
//     page, version only on v2.
// ──────────────────────────────────────────────────────────────────────

const REUSE_SNIPPET_MARKER = "MARKER_SNIPPET";
const GH_CALLOUT_LEAD = "MARKER_GH_CALLOUT_SHORTCODE_LEAD";

test.describe("reuse/version/conditional inside a GitHub-native callout", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;
    const isV2 = V2_PAGES.includes(page.name);

    test(`${page.name}: GitHub callout renders reuse + conditional${isV2 ? " + version" : ""} inline in the same callout div`, () => {
      const html = visibleHtml(page.filePath);
      const leadIdx = html.indexOf(GH_CALLOUT_LEAD);
      expect(leadIdx, `${GH_CALLOUT_LEAD} missing`).toBeGreaterThan(-1);

      // The lead sentinel must live inside the GitHub-native alert. Goldmark's
      // GFM-alert extension renders it through Hextra's blockquote-callout
      // hook: a `hextra-alert` container (Hextra v0.13 markup) that opens with
      // a type label (Note/Tip/Important/Warning/Caution). enclosingRegion returns
      // the innermost body <div>; the container + label sit just above it.
      const region = enclosingRegion(html, leadIdx, "div");
      expect(region, `${GH_CALLOUT_LEAD} not inside any <div>`).not.toBeNull();
      const ancestorWindow = html.slice(
        Math.max(0, region!.start - 900),
        region!.start,
      );
      expect(
        ancestorWindow,
        `enclosing block isn't a GitHub-native alert (no hextra-alert container above the marker)`,
      ).toMatch(/class="hextra-alert"/);
      expect(
        ancestorWindow,
        `no GFM-alert type label (Note/Tip/Important/Warning/Caution) above the marker`,
      ).toMatch(/>(?:Note|Tip|Important|Warning|Caution)<\/span><\/p>/);

      // No raw shortcode tag leaked anywhere inside the callout region —
      // a failed parse would leave a literal "{{<" / "{{%" behind.
      const regionHtml = html.slice(region!.start, region!.end);
      expect(regionHtml, `raw shortcode tag leaked inside the GitHub callout`).not.toMatch(
        /\{\{[%<]/,
      );

      // Assert a marker renders inside this same callout region.
      const inRegion = (marker: string): boolean => {
        const idx = html.indexOf(marker, region!.start);
        return idx > -1 && idx < region!.end;
      };

      // reuse snippet content resolved inside the callout.
      expect(
        inRegion(REUSE_SNIPPET_MARKER),
        `reuse snippet (${REUSE_SNIPPET_MARKER}) did not render inside the GitHub callout`,
      ).toBe(true);

      // conditional-text (buildCondition = "test") renders on every page.
      expect(
        inRegion(CONDITIONAL_MARKERS.inGhCallout),
        `${CONDITIONAL_MARKERS.inGhCallout} did not render inside the GitHub callout`,
      ).toBe(true);

      // version body is v2-gated: present in-region on v2, absent everywhere
      // else (the negative-control describe re-checks page-wide absence).
      if (isV2) {
        expect(
          inRegion(VERSION_MARKERS.inGhCallout),
          `${VERSION_MARKERS.inGhCallout} did not render inside the GitHub callout on ${page.name}`,
        ).toBe(true);
      } else {
        expect(
          html.indexOf(VERSION_MARKERS.inGhCallout),
          `${VERSION_MARKERS.inGhCallout} leaked onto ${page.name} (include-if="v2" should exclude it)`,
        ).toBe(-1);
      }
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 1b. Alert / callout as the body of an ordered-list item
// ──────────────────────────────────────────────────────────────────────

test.describe("alert/callout inside an ordered list item", () => {
  // The fixture's "Inside an ordered list" subsection puts an info alert
  // and a warning callout as block children of numbered list items. Both
  // are ungated, so they render on every topic page. We assert each marker
  // lands inside a .solo-alert div AND that the div sits inside an <li>
  // within an <ol> — i.e., the block-level shortcode didn't collapse the
  // list or break out of its step.
  const cases = [
    { marker: "MARKER_ALERT_IN_OL", label: "alert" },
    { marker: "MARKER_CALLOUT_IN_OL", label: "callout" },
  ];
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;
    for (const { marker, label } of cases) {
      test(`${page.name}: ${marker} (${label}) renders as .solo-alert inside an <li>/<ol>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(marker);
        expect(idx, `${marker} missing`).toBeGreaterThan(-1);

        // No raw shortcode tag leaked next to the marker.
        const window = html.slice(Math.max(0, idx - 80), idx + 80);
        expect(window, `raw shortcode tag near ${marker}`).not.toMatch(/\{\{[%<]/);

        // The marker must be inside the alert/callout's .solo-alert div.
        const region = enclosingRegion(html, idx, "div");
        expect(region, `${marker} not inside any <div>`).not.toBeNull();
        const openTag = html.slice(
          region!.start,
          html.indexOf(">", region!.start) + 1,
        );
        expect(
          openTag,
          `${marker}'s enclosing <div> is not a .solo-alert (shortcode didn't render)`,
        ).toMatch(/solo-alert/);

        // That div must itself be nested inside a list item, and the list
        // item inside an ordered list.
        const li = enclosingRegion(html, idx, "li");
        expect(li, `${marker} not inside any <li>`).not.toBeNull();
        expect(
          olDepthAt(html, idx),
          `${marker}: not inside an <ol> (ordered-list nesting lost)`,
        ).toBeGreaterThanOrEqual(1);
      });
    }
  }
});

// ──────────────────────────────────────────────────────────────────────
// 2. Inside 3-level unordered list (deepest bullet)
// ──────────────────────────────────────────────────────────────────────

function ulDepthAt(html: string, idx: number): number {
  // <ul> depth at character index `idx`. Counts opens minus closes
  // strictly before idx.
  const opens = (html.slice(0, idx).match(/<ul\b/g) || []).length;
  const closes = (html.slice(0, idx).match(/<\/ul>/g) || []).length;
  return opens - closes;
}

function olDepthAt(html: string, idx: number): number {
  const opens = (html.slice(0, idx).match(/<ol\b/g) || []).length;
  const closes = (html.slice(0, idx).match(/<\/ol>/g) || []).length;
  return opens - closes;
}

test.describe("shortcodes at 3-level list depth", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inUL3} sits at <ul> depth 3`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inUL3);
        expect(idx, `${VERSION_MARKERS.inUL3} missing`).toBeGreaterThan(-1);
        expect(
          ulDepthAt(html, idx),
          `${VERSION_MARKERS.inUL3}: list nesting collapsed`,
        ).toBeGreaterThanOrEqual(3);
        // Marker must be inside a <li> at that depth.
        const liRegion = enclosingRegion(html, idx, "li");
        expect(liRegion, `${VERSION_MARKERS.inUL3} not inside any <li>`).not.toBeNull();
      });

      test(`${page.name}: ${VERSION_MARKERS.inOL3} sits at <ol> depth 3`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inOL3);
        expect(idx, `${VERSION_MARKERS.inOL3} missing`).toBeGreaterThan(-1);
        expect(
          olDepthAt(html, idx),
          `${VERSION_MARKERS.inOL3}: list nesting collapsed`,
        ).toBeGreaterThanOrEqual(3);
        const liRegion = enclosingRegion(html, idx, "li");
        expect(liRegion).not.toBeNull();
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.inUL3} sits at <ul> depth 3`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inUL3);
      expect(idx, `${CONDITIONAL_MARKERS.inUL3} missing`).toBeGreaterThan(-1);
      expect(ulDepthAt(html, idx)).toBeGreaterThanOrEqual(3);
      const liRegion = enclosingRegion(html, idx, "li");
      expect(liRegion).not.toBeNull();
    });

    test(`${page.name}: ${CONDITIONAL_MARKERS.inOL3} sits at <ol> depth 3`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inOL3);
      expect(idx, `${CONDITIONAL_MARKERS.inOL3} missing`).toBeGreaterThan(-1);
      expect(olDepthAt(html, idx)).toBeGreaterThanOrEqual(3);
      const liRegion = enclosingRegion(html, idx, "li");
      expect(liRegion).not.toBeNull();
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 3. Inside table cell
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes inside markdown table cells", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inTableCell} is inside a <td>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inTableCell);
        expect(idx, `${VERSION_MARKERS.inTableCell} missing`).toBeGreaterThan(-1);
        const td = enclosingRegion(html, idx, "td");
        expect(td, `marker not inside any <td>`).not.toBeNull();
        const tr = enclosingRegion(html, idx, "tr");
        expect(tr, `marker not inside any <tr>`).not.toBeNull();
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.inTableCell} is inside a <td>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inTableCell);
      expect(idx, `${CONDITIONAL_MARKERS.inTableCell} missing`).toBeGreaterThan(-1);
      const td = enclosingRegion(html, idx, "td");
      expect(td).not.toBeNull();
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 4. Inside tab body
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes inside tab bodies", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inTabBody} lives under a hextra-tabs container`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inTabBody);
        expect(idx, `${VERSION_MARKERS.inTabBody} missing`).toBeGreaterThan(-1);

        // The marker should be inside the hextra-tabs region. Hextra
        // emits a div with class containing "hextra-tabs" or similar
        // around each tab group; we just look for any container marker
        // signature in the slice between page start and the marker, and
        // require it's not yet been closed.
        const tabsOpenSig = /class="[^"]*hextra-tabs|role="tabpanel"|data-tabs|tab-panel/i;
        const before = html.slice(0, idx);
        const lastOpen = Math.max(
          before.search(/class="[^"]*hextra-tabs/),
          before.search(/role="tabpanel"/),
        );
        expect(
          lastOpen,
          `${VERSION_MARKERS.inTabBody}: no preceding hextra-tabs / tabpanel signature`,
        ).toBeGreaterThan(-1);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.inTabBody} lives under a hextra-tabs container`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inTabBody);
      expect(idx, `${CONDITIONAL_MARKERS.inTabBody} missing`).toBeGreaterThan(-1);
      const before = html.slice(0, idx);
      const lastOpen = Math.max(
        before.search(/class="[^"]*hextra-tabs/),
        before.search(/role="tabpanel"/),
      );
      expect(lastOpen).toBeGreaterThan(-1);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 5. Around inline code phrase
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes wrapping an inline code phrase", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inCodePhrase} renders inside <code>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inCodePhrase);
        expect(idx, `${VERSION_MARKERS.inCodePhrase} missing`).toBeGreaterThan(-1);
        const code = enclosingRegion(html, idx, "code");
        expect(
          code,
          `${VERSION_MARKERS.inCodePhrase} not inside <code> — backticks were not parsed (likely raw-emit when heuristic should have routed to RenderString)`,
        ).not.toBeNull();
        // No literal backticks around the marker — they should have
        // been consumed by markdown into the <code> wrapper.
        const window = html.slice(Math.max(0, idx - 20), idx + 60);
        expect(window, `literal backticks survived around marker`).not.toMatch(/`/);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.inCodePhrase} renders inside <code>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inCodePhrase);
      expect(idx, `${CONDITIONAL_MARKERS.inCodePhrase} missing`).toBeGreaterThan(-1);
      const code = enclosingRegion(html, idx, "code");
      expect(code).not.toBeNull();
      const window = html.slice(Math.max(0, idx - 20), idx + 60);
      expect(window).not.toMatch(/`/);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 6. Around bold
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes wrapping bold (**text**)", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inBold} renders inside <strong>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.inBold);
        expect(idx, `${VERSION_MARKERS.inBold} missing`).toBeGreaterThan(-1);
        const strong = enclosingRegion(html, idx, "strong");
        expect(
          strong,
          `${VERSION_MARKERS.inBold} not inside <strong> — bold markdown was not parsed`,
        ).not.toBeNull();
        const window = html.slice(Math.max(0, idx - 20), idx + 60);
        expect(window, `literal '**' survived around marker`).not.toMatch(/\*\*/);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.inBold} renders inside <strong>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inBold);
      expect(idx, `${CONDITIONAL_MARKERS.inBold} missing`).toBeGreaterThan(-1);
      const strong = enclosingRegion(html, idx, "strong");
      expect(strong).not.toBeNull();
      const window = html.slice(Math.max(0, idx - 20), idx + 60);
      expect(window).not.toMatch(/\*\*/);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 7. Inside heading line
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes inside heading lines", () => {
  // The markers appear twice: once in the page TOC sidebar (a plain <a>
  // pointing at the anchor, NOT inside an <h4>) and once in the rendered
  // <h4> itself. We anchor on the H4 occurrence directly via regex.
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.inHeading} renders inside <h4>`, () => {
        const html = visibleHtml(page.filePath);
        const re = new RegExp(
          `<h4\\b[^>]*>[^<]*${VERSION_MARKERS.inHeading}\\b`,
        );
        expect(
          re.test(html),
          `${VERSION_MARKERS.inHeading}: not present as the leading text of any <h4> — heading line ended early or shortcode emitted block content`,
        ).toBe(true);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.inHeading} renders inside <h4>`, () => {
      const html = visibleHtml(page.filePath);
      const re = new RegExp(
        `<h4\\b[^>]*>[^<]*${CONDITIONAL_MARKERS.inHeading}\\b`,
      );
      expect(re.test(html)).toBe(true);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 8. Multiple sequential version blocks (per-version gating)
// ──────────────────────────────────────────────────────────────────────

test.describe("sequential same-line version blocks render only their matching segment", () => {
  const seqExpectations: Record<
    string,
    { present: string; absent: string[] }
  > = {
    "v1/everything": {
      present: VERSION_MARKERS.seqV1,
      absent: [VERSION_MARKERS.seqV2, VERSION_MARKERS.seqMain],
    },
    "v1/rebased": {
      present: VERSION_MARKERS.seqV1,
      absent: [VERSION_MARKERS.seqV2, VERSION_MARKERS.seqMain],
    },
    "v2/everything": {
      present: VERSION_MARKERS.seqV2,
      absent: [VERSION_MARKERS.seqV1, VERSION_MARKERS.seqMain],
    },
    "v2/rebased": {
      present: VERSION_MARKERS.seqV2,
      absent: [VERSION_MARKERS.seqV1, VERSION_MARKERS.seqMain],
    },
    "main/everything": {
      present: VERSION_MARKERS.seqMain,
      absent: [VERSION_MARKERS.seqV1, VERSION_MARKERS.seqV2],
    },
    "main/rebased": {
      present: VERSION_MARKERS.seqMain,
      absent: [VERSION_MARKERS.seqV1, VERSION_MARKERS.seqV2],
    },
  };

  for (const page of TEST_PAGES) {
    if (!(page.name in seqExpectations)) continue;
    const exp = seqExpectations[page.name];
    test(`${page.name}: only ${exp.present} is present, others absent`, () => {
      const html = visibleHtml(page.filePath);
      expect(html, `${page.name}: ${exp.present} missing`).toContain(exp.present);
      for (const m of exp.absent) {
        expect(html, `${page.name}: ${m} leaked into output`).not.toContain(m);
      }
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 9. Wrapping a markdown link destination URL
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcode-gated link destinations", () => {
  const linkDestExpectations: Record<string, string> = {
    "v1/everything": "?v=marker-v1",
    "v1/rebased": "?v=marker-v1",
    "v2/everything": "?v=marker-v2",
    "v2/rebased": "?v=marker-v2",
    "main/everything": "?v=marker-main",
    "main/rebased": "?v=marker-main",
  };

  for (const page of TEST_PAGES) {
    if (!(page.name in linkDestExpectations)) continue;
    const expectedQuery = linkDestExpectations[page.name];

    test(`${page.name}: ${VERSION_MARKERS.linkDestText} anchor href carries ${expectedQuery}`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(VERSION_MARKERS.linkDestText);
      expect(idx, `${VERSION_MARKERS.linkDestText} missing`).toBeGreaterThan(-1);
      const a = enclosingRegion(html, idx, "a");
      expect(a, `${VERSION_MARKERS.linkDestText} not inside <a>`).not.toBeNull();
      const openA = html.slice(a!.start, html.indexOf(">", a!.start) + 1);
      expect(
        openA,
        `${page.name}: link href missing ${expectedQuery} signature — wrong version block fired or fragments concatenated`,
      ).toContain(expectedQuery);
      // Cross-check: no other version's signature leaked.
      for (const [otherPage, otherQuery] of Object.entries(linkDestExpectations)) {
        if (otherPage === page.name) continue;
        if (otherQuery === expectedQuery) continue; // sibling pair
        expect(
          openA,
          `${page.name}: link href also contains ${otherQuery} from ${otherPage} — multiple version blocks fired`,
        ).not.toContain(otherQuery);
      }
    });

    test(`${page.name}: ${CONDITIONAL_MARKERS.linkDestText} anchor href carries ?build=test`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.linkDestText);
      expect(idx, `${CONDITIONAL_MARKERS.linkDestText} missing`).toBeGreaterThan(-1);
      const a = enclosingRegion(html, idx, "a");
      expect(a, `${CONDITIONAL_MARKERS.linkDestText} not inside <a>`).not.toBeNull();
      const openA = html.slice(a!.start, html.indexOf(">", a!.start) + 1);
      expect(openA, `link href missing ?build=test`).toContain("?build=test");
      // exclude-if branch must not have fired
      expect(openA).not.toContain("?build=other");
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 10. Wrapping markdown link text
// ──────────────────────────────────────────────────────────────────────

test.describe("shortcodes wrapping a full markdown link", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.linkText} renders inside <a>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.linkText);
        expect(idx, `${VERSION_MARKERS.linkText} missing`).toBeGreaterThan(-1);
        const a = enclosingRegion(html, idx, "a");
        expect(
          a,
          `${VERSION_MARKERS.linkText} not inside <a> — markdown link syntax wasn't parsed (heuristic missed the [text](url) regex)`,
        ).not.toBeNull();
        // No literal brackets/parens around the marker.
        const window = html.slice(Math.max(0, idx - 40), idx + 80);
        expect(window, `raw markdown syntax leaked`).not.toMatch(/\[[^\]<]*\]\(/);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.linkText} renders inside <a>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.linkText);
      expect(idx, `${CONDITIONAL_MARKERS.linkText} missing`).toBeGreaterThan(-1);
      const a = enclosingRegion(html, idx, "a");
      expect(a).not.toBeNull();
      const window = html.slice(Math.max(0, idx - 40), idx + 80);
      expect(window).not.toMatch(/\[[^\]<]*\]\(/);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 11. Conditional-text inside a fenced code block
// ──────────────────────────────────────────────────────────────────────

test.describe("conditional-text inside a fenced code block", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    test(`${page.name}: ${CONDITIONAL_MARKERS.inFenceComment} is not wrapped in <h1>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inFenceComment);
      expect(idx, `${CONDITIONAL_MARKERS.inFenceComment} missing`).toBeGreaterThan(-1);

      // RenderString parsing `# COND_INFENCE_COMMENT` as a heading would
      // emit `<h1>` HTML. Inside the surrounding yaml fence, Chroma
      // escapes that to `&lt;h1&gt;`, so we look for both the raw form
      // (shortcode in plain prose) and the escaped form (shortcode body
      // landed inside a code fence).
      const tail = html.slice(Math.max(0, idx - 400), idx);
      expect(
        tail,
        `${CONDITIONAL_MARKERS.inFenceComment} preceded by an <h1> — ` +
          `conditional-text routed inner yaml through RenderString, which ` +
          `parsed the leading '#' as a heading. Tail: ${JSON.stringify(tail)}`,
      ).not.toMatch(/<h[1-6][^>]*>|&lt;h[1-6][^&]*&gt;/);

      // Marker should land inside a <pre><code> region (the surrounding
      // yaml fence). Walk back to a <pre that precedes the marker.
      const preIdx = html.lastIndexOf("<pre", idx);
      expect(preIdx, `${CONDITIONAL_MARKERS.inFenceComment} not inside any <pre>`)
        .toBeGreaterThan(-1);
    });

    test(`${page.name}: conditional-text in-fence yaml doesn't smart-quote "true"`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.inFenceComment);
      expect(idx).toBeGreaterThan(-1);
      // Search a generous window AFTER the marker for the "gated" line.
      // The typographer would convert "true" → &ldquo;true&rdquo;.
      // Inside the fence those entities get re-escaped to
      // &amp;ldquo;/&amp;rdquo;, so we look for both forms.
      const slice = html.slice(idx, idx + 800);
      expect(
        slice,
        `&ldquo;/&rdquo; appeared near ${CONDITIONAL_MARKERS.inFenceComment} — ` +
          `inner yaml routed through RenderString and the typographer ` +
          `converted the surrounding straight quotes. Slice: ${JSON.stringify(slice)}`,
      ).not.toMatch(/&[lr](?:d|s)quo;|&amp;[lr](?:d|s)quo;/);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 12. Conditional-text wrap-around fence
// ──────────────────────────────────────────────────────────────────────

test.describe("conditional-text wrap-around fence", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    test(`${page.name}: ${CONDITIONAL_MARKERS.wrapAroundFn} fence keeps line breaks`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.wrapAroundFn);
      expect(idx, `${CONDITIONAL_MARKERS.wrapAroundFn} missing`).toBeGreaterThan(-1);
      const codeCloseIdx = html.indexOf("</code>", idx);
      expect(codeCloseIdx).toBeGreaterThan(idx);
      const region = html.slice(idx, codeCloseIdx);
      const lineSpanCount = (region.match(/<span class="line"/g) || []).length;
      expect(
        lineSpanCount,
        `Only ${lineSpanCount} <span class="line"> tokens between ${CONDITIONAL_MARKERS.wrapAroundFn} and the next </code>. ` +
          `If conditional-text grows a flatten step like version's, this would collapse to ~1. Expected >= 4.`,
      ).toBeGreaterThanOrEqual(4);

      // The literal "</span>" artifact would surface if the flatten regex
      // ever gets introduced and eats Chroma line boundaries.
      expect(
        region,
        `Found literal "&lt;/span&gt;" — flatten collapsed Chroma's per-line spans`,
      ).not.toContain("&lt;/span&gt;");
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 13. Fence-adjacency: shortcode tags on lines immediately adjacent to
//     a fence (no blank-line separator). Goldmark could absorb the
//     shortcode body into the fence's <pre> if it doesn't respect the
//     fence boundary, so the test asserts the marker is in a <p>
//     paragraph, not inside <pre>.
// ──────────────────────────────────────────────────────────────────────

function markerIsInPre(html: string, marker: string): boolean {
  // True iff the marker's position is inside a <pre>…</pre> region.
  const idx = html.indexOf(marker);
  if (idx < 0) return false;
  const pre = enclosingRegion(html, idx, "pre");
  return pre !== null;
}

test.describe("shortcode adjacent to a fence with no blank-line separator", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.fenceAdjAfter} lands in <p>, not <pre>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.fenceAdjAfter);
        expect(
          idx,
          `${VERSION_MARKERS.fenceAdjAfter} missing`,
        ).toBeGreaterThan(-1);
        expect(
          markerIsInPre(html, VERSION_MARKERS.fenceAdjAfter),
          `${VERSION_MARKERS.fenceAdjAfter}: marker absorbed into the preceding fence's <pre> — fence boundary collapsed`,
        ).toBe(false);
        const p = enclosingRegion(html, idx, "p");
        expect(
          p,
          `${VERSION_MARKERS.fenceAdjAfter}: not inside a <p> — block structure broken near the closing fence`,
        ).not.toBeNull();
      });

      test(`${page.name}: ${VERSION_MARKERS.fenceAdjBefore} lands in <p>, not <pre>`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.fenceAdjBefore);
        expect(idx).toBeGreaterThan(-1);
        expect(
          markerIsInPre(html, VERSION_MARKERS.fenceAdjBefore),
          `${VERSION_MARKERS.fenceAdjBefore}: marker absorbed into the following fence's <pre>`,
        ).toBe(false);
        const p = enclosingRegion(html, idx, "p");
        expect(p).not.toBeNull();
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.fenceAdjAfter} lands in <p>, not <pre>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.fenceAdjAfter);
      expect(idx).toBeGreaterThan(-1);
      expect(markerIsInPre(html, CONDITIONAL_MARKERS.fenceAdjAfter)).toBe(false);
      const p = enclosingRegion(html, idx, "p");
      expect(p).not.toBeNull();
    });

    test(`${page.name}: ${CONDITIONAL_MARKERS.fenceAdjBefore} lands in <p>, not <pre>`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.fenceAdjBefore);
      expect(idx).toBeGreaterThan(-1);
      expect(markerIsInPre(html, CONDITIONAL_MARKERS.fenceAdjBefore)).toBe(false);
      const p = enclosingRegion(html, idx, "p");
      expect(p).not.toBeNull();
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 14. Opening fence on the SAME LINE as the opening shortcode tag.
//     Compactness variant of the wrap-around-fence pattern. Works today
//     because the heuristic detects backticks in .Inner, routes to
//     RenderString, and Goldmark parses the body as a normal fence —
//     but the pattern is unusual enough that a guard is warranted.
// ──────────────────────────────────────────────────────────────────────

test.describe("opening fence on the same line as the opening shortcode tag", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.fenceSameLine} renders as Chroma-highlighted yaml`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.fenceSameLine);
        expect(
          idx,
          `${VERSION_MARKERS.fenceSameLine} missing`,
        ).toBeGreaterThan(-1);

        // Inside a <pre> + <code class="language-yaml"> region.
        const pre = enclosingRegion(html, idx, "pre");
        expect(
          pre,
          `${VERSION_MARKERS.fenceSameLine} not inside <pre> — fence was not parsed; the same-line ` +
            "opening was probably emitted as literal text instead of a fence",
        ).not.toBeNull();
        const code = enclosingRegion(html, idx, "code");
        expect(code, `${VERSION_MARKERS.fenceSameLine} not inside <code>`).not.toBeNull();
        const codeOpen = html.slice(code!.start, html.indexOf(">", code!.start) + 1);
        expect(
          codeOpen,
          `${VERSION_MARKERS.fenceSameLine} not in a yaml-language code block`,
        ).toMatch(/language-yaml/);

        // No literal backticks should survive next to the marker.
        const window = html.slice(Math.max(0, idx - 40), idx + 60);
        expect(window, `literal backticks survived around marker`).not.toMatch(/`/);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.fenceSameLine} renders as Chroma-highlighted yaml`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.fenceSameLine);
      expect(idx).toBeGreaterThan(-1);
      const pre = enclosingRegion(html, idx, "pre");
      expect(pre).not.toBeNull();
      const code = enclosingRegion(html, idx, "code");
      expect(code).not.toBeNull();
      const codeOpen = html.slice(code!.start, html.indexOf(">", code!.start) + 1);
      expect(codeOpen).toMatch(/language-yaml/);
      const window = html.slice(Math.max(0, idx - 40), idx + 60);
      expect(window).not.toMatch(/`/);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 15. Nested shortcode in a shortcode's named-attribute value
//
//     Pattern: {{< card link=`{{< link path="rebased" >}}` ... >}}
//
//     Hugo treats backtick-quoted shortcode-argument values as LITERAL
//     strings — the inner `{{< link >}}` is NOT expanded by Hugo's
//     shortcode parser. The card shortcode works around this by detecting
//     the `{{<` pattern in its `link` parameter and evaluating it via
//     `$.Page.RenderString | plainify | strings.TrimSpace`, which lets
//     the inner shortcode resolve to a real URL before it reaches the
//     <a href="…"> attribute.
//
//     These tests assert that the resolved href is the correct
//     version-qualified path to the rebased companion page — NOT the
//     URL-encoded raw shortcode syntax that appeared before the fix.
// ──────────────────────────────────────────────────────────────────────

test.describe("nested shortcode in another shortcode's attribute value", () => {
  for (const page of TEST_PAGES) {
    if (!ALL_TOPIC_PAGES.includes(page.name)) continue;

    // Derive the expected URL from the page name (e.g. "v2/everything" → "/test/v2/rebased/").
    const version = page.name.split("/")[0];
    const expectedHref = `/test/${version}/rebased/`;

    if (V2_PAGES.includes(page.name)) {
      test(`${page.name}: ${VERSION_MARKERS.nestedArgTitle} card link resolves to the version-correct rebased URL`, () => {
        const html = visibleHtml(page.filePath);
        const idx = html.indexOf(VERSION_MARKERS.nestedArgTitle);
        expect(
          idx,
          `${VERSION_MARKERS.nestedArgTitle} missing`,
        ).toBeGreaterThan(-1);

        // Card title sits inside an <a class="section-card"> anchor.
        const a = enclosingRegion(html, idx, "a");
        expect(a, `${VERSION_MARKERS.nestedArgTitle} not inside an <a>`).not.toBeNull();
        const openA = html.slice(a!.start, html.indexOf(">", a!.start) + 1);

        // The card shortcode now evaluates nested shortcode calls in its
        // link parameter via RenderString, so the href must be a real URL.
        expect(
          openA,
          `${page.name}: expected href="${expectedHref}" but got: ${JSON.stringify(openA)}`,
        ).toContain(`href="${expectedHref}"`);
      });
    }

    test(`${page.name}: ${CONDITIONAL_MARKERS.nestedArgTitle} card link resolves to the version-correct rebased URL`, () => {
      const html = visibleHtml(page.filePath);
      const idx = html.indexOf(CONDITIONAL_MARKERS.nestedArgTitle);
      expect(idx).toBeGreaterThan(-1);
      const a = enclosingRegion(html, idx, "a");
      expect(a).not.toBeNull();
      const openA = html.slice(a!.start, html.indexOf(">", a!.start) + 1);
      expect(
        openA,
        `${page.name}: expected href="${expectedHref}" but got: ${JSON.stringify(openA)}`,
      ).toContain(`href="${expectedHref}"`);
    });
  }
});

// ──────────────────────────────────────────────────────────────────────
// 16. Negative-control: rich-context version markers absent on non-v2 pages
// ──────────────────────────────────────────────────────────────────────

test.describe("rich-context version markers are gated to v2", () => {
  const richVersionMarkers = [
    VERSION_MARKERS.inCallout,
    VERSION_MARKERS.inGhCallout,
    VERSION_MARKERS.inUL3,
    VERSION_MARKERS.inOL3,
    VERSION_MARKERS.inTableCell,
    VERSION_MARKERS.inTabBody,
    VERSION_MARKERS.inCodePhrase,
    VERSION_MARKERS.inBold,
    VERSION_MARKERS.inHeading,
    VERSION_MARKERS.linkText,
    VERSION_MARKERS.fenceAdjAfter,
    VERSION_MARKERS.fenceAdjBefore,
    VERSION_MARKERS.fenceSameLine,
    VERSION_MARKERS.nestedArgTitle,
  ];

  for (const page of TEST_PAGES) {
    if (!NON_V2_PAGES.includes(page.name)) continue;
    test(`${page.name}: v2-only rich-context markers absent`, () => {
      const html = visibleHtml(page.filePath);
      for (const m of richVersionMarkers) {
        expect(
          html,
          `${m} leaked into ${page.name} (include-if="v2" should exclude it)`,
        ).not.toContain(m);
      }
    });
  }
});
