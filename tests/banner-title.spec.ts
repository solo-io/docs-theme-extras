import { test, expect } from "@playwright/test";
import { target } from "./helpers/target";

// A tutorial-banner or landing-hero with replace-title on (the default)
// carries the page's h1, so docs-theme-extras.css hides the theme's own title
// and page description. The theme's title row also holds the Copy as Markdown
// button and the page menu. Until this spec, the rule hid the whole row, and
// with it both controls, on every page that opened with a banner: the kagent
// landing page, its quickstart, and every tutorial. Nothing failed, because the
// buttons were still in the HTML, and every banner in the fixture turned
// replace-title off. Pure CSS behavior, so a real browser.

const BASE_URL = "/" + target.baseURL.replace(/^\/+|\/+$/g, "");
const PAGE = `${BASE_URL}/v2/banner-title/`;
const IS_FIXTURE_TARGET = target.name.startsWith("docs-theme-extras-fixture");

for (const width of [1280, 390]) {
  test.describe(`banner that carries the page title (${width}px)`, () => {
    test.skip(!IS_FIXTURE_TARGET, "fixture-only page (v2/banner-title, build.list=never)");
    test.use({ viewport: { width, height: 900 } });

    test("hides the theme title, keeps Copy as Markdown and the page menu", async ({ page }) => {
      await page.goto(PAGE);
      const content = page.locator("#content .content");

      // One visible h1, the banner's.
      const h1s = content.locator("h1:visible");
      await expect(h1s).toHaveCount(1);
      await expect(h1s.first()).toHaveText("MARKER_BANNER_TITLE");
      await expect(content.getByRole("heading", { level: 1, name: "MARKER_BANNER_THEME_TITLE" })).toBeHidden();
      await expect(content.locator("> .page-description")).toBeHidden();

      // The title row's controls stay, above the banner.
      const row = content.locator("> div").filter({ has: page.locator("h1", { hasText: "MARKER_BANNER_THEME_TITLE" }) });
      const copy = row.getByRole("button", { name: "Copy page as Markdown" });
      await expect(copy).toBeVisible();
      const banner = content.locator(".tutorial-banner");
      const copyBox = (await copy.boundingBox())!;
      const bannerBox = (await banner.boundingBox())!;
      expect(copyBox.y + copyBox.height, "the button sits above the banner").toBeLessThanOrEqual(bannerBox.y);
      expect(
        Math.round(copyBox.x + copyBox.width),
        "the controls align to the right edge of the content column",
      ).toBeGreaterThan(Math.round(bannerBox.x + bannerBox.width) - 80);
    });
  });
}
