---
title: MARKER_BANNER_THEME_TITLE
weight: 390
description: Regression page for a tutorial banner that carries the page's h1.
# Kept out of sidebar/section-card listings (like tabs-sync.md) so it does not
# change auto-cards.spec.ts's expected child count; render:always keeps the
# page built so banner-title.spec.ts can load it by direct path.
build:
  list: never
  render: always
---

<!--
The only fixture page whose banner keeps the default, replace-title on. The
banner then renders the page's h1, and the theme hides its own title and page
description. The Copy as Markdown button and the page menu share the title
row, and must stay visible. Every other banner and hero in the fixture passes
replace-title="false", so without this page nothing loads the hiding rule.
-->

{{< tutorial-banner title="MARKER_BANNER_TITLE" text="A banner that carries the page title." >}}

## MARKER_BANNER_BODY

Body text after the banner.
