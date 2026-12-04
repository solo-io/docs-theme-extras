---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/landing-split.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: landing-split
description: "A two-column landing block, Markdown on the left and a figure on the right, stacked on narrow screens."
weight: 100
---

**Angle-bracket form only** (`{{</* … */>}}`). The percent form would re-render the output as Markdown.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `figure` | string | no | — | Name of a partial in the consuming site that draws the figure, such as product/diagram.html. Takes precedence over image. |
| `image` | path | no | — | An image under assets/ for the figure. An SVG is inlined so it can follow the light and dark theme; any other format renders as an img. |
| `alt` | string | no | — | Text alternative for image. Leave it empty for a decorative image. |

## Example

```markdown
{{</* landing-split */>}}
Body text in **Markdown**, with a [link](https://example.com).
{{</* /landing-split */>}}
```

{{< details title="Rendered output" >}}

{{< landing-split >}}
Body text in **Markdown**, with a [link](https://example.com).
{{< /landing-split >}}

{{< /details >}}

## Notes

The inner content goes through the page's Markdown renderer as a block,
so headings, lists and links work. With neither `figure` nor `image`, the
text takes the full width.

`figure` is for a diagram drawn as an inline SVG template, which can use
the site's own resources and classes; the partial receives the calling
page as its context. A missing partial fails the build, so a typo does
not ship an empty column.

---

Source: [`layouts/_shortcodes/landing-split.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/landing-split.html)
