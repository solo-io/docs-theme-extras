import { test, expect } from "@playwright/test";
import { target } from "./helpers/target";

// Features that arrived with Hextra v0.13 and need no extras code to work:
// the gallery shortcode (grid and carousel, with a PhotoSwipe lightbox),
// remote icons (`lucide:`, `tabler:`, `simple:`), and the four consumer page
// hooks the docs layouts now call. The point of this spec is that they KEEP
// working with this module's overrides in place, on every Hextra bump.
//
// This file holds the browser half; hextra-v013-features.spec.ts reads the
// build output. The fixture's everything page covers each under its own heading, next to
// related content: "Remote icons", "Image gallery (grid)" and "Image gallery
// (carousel)" under Images, and "Card with a remote icon" under Cards. Each
// carries markers. Other v0.13 behavior has its own specs:
//   - search dialog ............ search-results.spec.ts
//   - foldable alerts .......... custom-alert.spec.ts
//   - mermaid visible-only ..... mermaid-render.spec.ts

const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");
const EVERYTHING = target.pages.find((p) => /\/everything\/?$/.test(p.url))?.url ?? "";

test.describe("Hextra v0.13 features: in the browser", () => {
  test.skip(!IS_FIXTURE_TARGET || !EVERYTHING, "fixture-only: uses the everything page's gallery, remote-icon and card markers");

  test("clicking a gallery image opens the lightbox, the arrow keys move, and Escape closes it", async ({ page }) => {
    await page.goto(EVERYTHING);
    const first = page.locator(".hextra-gallery--grid a, .hextra-gallery--grid img").first();
    await first.scrollIntoViewIfNeeded();
    await first.click();
    const lightbox = page.locator(".pswp");
    await expect(lightbox, "the lightbox did not open").toBeVisible({ timeout: 10_000 });
    const counter = page.locator(".pswp__counter");
    await expect(counter).toHaveText(/^1 \/ 3$/);
    // PhotoSwipe ignores keys until its opening zoom finishes. It adds
    // `pswp--ui-visible` as the zoom STARTS, and exposes no "opened" marker in
    // the DOM, so wait out the zoom (333 ms by default) after that class shows.
    await expect(page.locator(".pswp.pswp--ui-visible")).toBeVisible({ timeout: 5_000 });
    await page.waitForTimeout(600);
    await page.keyboard.press("ArrowRight");
    await expect(counter, "ArrowRight did not move to the next image").toHaveText(/^2 \/ 3$/);
    await page.keyboard.press("Escape");
    await expect(lightbox, "Escape did not close the lightbox").toBeHidden({ timeout: 5_000 });
  });

  test("the carousel's next and previous buttons scroll it", async ({ page }) => {
    await page.goto(EVERYTHING);
    const carousel = page.locator(".hextra-gallery--carousel").first();
    await carousel.scrollIntoViewIfNeeded();
    const track = carousel.locator(".hextra-gallery__track");
    const overflow = await track.evaluate((t) => t.scrollWidth - t.clientWidth);
    test.skip(overflow <= 0, "the carousel's images all fit at this width, so there is nothing to scroll");

    await carousel.locator("[data-gallery-next]").click();
    await expect.poll(() => track.evaluate((t) => t.scrollLeft), { message: "next did not scroll the carousel" }).toBeGreaterThan(0);
    const moved = await track.evaluate((t) => t.scrollLeft);
    await carousel.locator("[data-gallery-prev]").click();
    await expect.poll(() => track.evaluate((t) => t.scrollLeft), { message: "previous did not scroll back" }).toBeLessThan(moved);
  });
});
