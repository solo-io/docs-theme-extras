---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/tile-grid.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: tile-grid
description: "A grid of picture tiles for choices a reader can take in any order."
weight: 160
---

**Angle-bracket form only** (`{{</* … */>}}`). The percent form would re-render the output as Markdown.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `cols` | int | no | `2` | Columns on a wide screen. Narrow screens always show one column. |

## Example

> [!NOTE]
> There is no live example on this page: this shortcode cannot be rendered safely in isolation. See [Notes](#notes) for why.

## Notes

Call form, with each `page` resolved from the calling page:

    {{</* tile-grid cols="2" */>}}
      {{</* tile title="Build an agent" page="build-an-agent" text="Create your first agent." note="10 minutes" */>}}
      {{</* tile title="Add a tool" page="add-a-tool" image="img/add-a-tool.png" */>}}
    {{</* /tile-grid */>}}

The example is code-only because each tile must link to a page that
exists in the site that renders it. Wraps `tile` calls. Unlike `cards`, a tile carries a picture on top and a
footnote line, and the grid has no numbering, so it suits a set of
projects or use cases rather than a sequence. The column count is a CSS
custom property (`--tile-cols`) on the wrapper, so a site can still
change the layout from its own stylesheet.

---

Source: [`layouts/_shortcodes/tile-grid.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/tile-grid.html)
