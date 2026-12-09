---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/tile.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: tile
description: "One picture tile of a tile-grid; the whole tile links to a page."
weight: 150
---

**Angle-bracket form only** (`{{</* … */>}}`). The percent form would re-render the output as Markdown.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | string | yes | — | Tile title. |
| `page` | path | yes | — | Target page, resolved with the calling page's GetPage, so it may be relative to that page or site-absolute. The build fails when the page does not exist. |
| `text` | string | no | — | One line about what the reader gets. |
| `note` | string | no | — | Small line at the foot of the tile, such as a duration. |
| `image` | path | no | — | Image under assets/, shown at the top and cropped to 600x250 from the top edge. Skipped when the file is missing. |

## Example

> [!NOTE]
> There is no live example on this page: this shortcode cannot be rendered safely in isolation. See [Notes](#notes) for why.

## Notes

Call it inside `tile-grid`; see that shortcode for a rendered example.
The image goes through Hugo image processing (Fill, WebP, quality 82), so
a large screenshot is fine. A tile with no image renders as a text tile.

---

Source: [`layouts/_shortcodes/tile.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/tile.html)
