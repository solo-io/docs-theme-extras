import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { TEST_PRODUCT_ROOT } from "./helpers/fixture";
import { target } from "./helpers/target";

const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");

// Version gating when one linkVersion is a SUBSTRING of a page's URL segment.
//
// version.html used to compare the page's segment with each entry's linkVersion
// through Go's `in`, which is a substring test on two strings. kagent's frozen
// 1.0.x tree is the production case: "1.0.x" contains "0.x", so every 1.0.x page
// matched the 0.x entry as well as its own. When a gate failed for the 1.0.x
// entry, the loop retried it against 0.x, where it passed, so
// `exclude-if="1.0.x"` content rendered on the 1.0.x tree.
//
// The fixture reproduces the shape with v12 (segment) and v1 (substring entry).
// Each marker is asserted in its own direction, because a gate that emits
// nothing looks the same as a gate that correctly suppressed.

const PAGE = path.join(TEST_PRODUCT_ROOT, "v12/gating/index.html");
const has = (marker: string) => fs.readFileSync(PAGE, "utf8").includes(marker);

test.describe("version gating when a linkVersion is a substring of the segment", () => {
  test.skip(!IS_FIXTURE_TARGET, "fixture-only content shape");

  // Fail rather than skip when the page is missing. All four fixture configs
  // declare v12, so a missing page means the entry or the fixture was dropped,
  // and a skip would hide the lost coverage.
  test("the v12 gating page is built", () => {
    expect(fs.existsSync(PAGE), `${PAGE} was not built. Check the v12 entry in the hugo-*.toml configs.`).toBe(true);
  });

  test("include-if on the page's own version renders", () => {
    expect(
      has("SUBSTR_OWN_INCLUDED"),
      'a block gated `include-if="v12"` did not render on /test/v12/. The page no longer resolves to its own entry.',
    ).toBe(true);
  });

  test("exclude-if on the page's own version suppresses", () => {
    expect(
      has("SUBSTR_OWN_EXCLUDED_LEAK"),
      'content gated `exclude-if="v12"` LEAKED onto /test/v12/. The gate failed for v12 and was retried against v1, which has a linkVersion that is a substring of the segment.',
    ).toBe(false);
  });

  test("include-if on the substring version does not render", () => {
    expect(
      has("SUBSTR_OTHER_INCLUDED_LEAK"),
      'content gated `include-if="v1"` rendered on /test/v12/. The segment matched the v1 entry by substring.',
    ).toBe(false);
  });
});
