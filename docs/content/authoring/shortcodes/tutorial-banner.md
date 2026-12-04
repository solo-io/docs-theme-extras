---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/tutorial-banner.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: tutorial-banner
description: "A dark banner that opens a page: headline, one line of text, an optional call to action and an at-a-glance flow."
weight: 170
---

**Angle-bracket form only** (`{{</* … */>}}`). The percent form would re-render the output as Markdown.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | string | no | `the page title` | Headline, rendered as the page's visible h1. |
| `text` | string | no | `the page description` | One line under the headline, rendered as Markdown. |
| `cta` | string | no | — | Link text of the call to action. No link renders without it. |
| `page` | path | no | `the calling page` | Target page of the call to action, resolved with the calling page's GetPage. The build fails when the page does not exist. |
| `anchor` | string | no | — | Anchor on the target page, without the leading #. |
| `art` | string | no | `stripes` | Decoration in the right corner. Either stripes, or logo for a large faint copy of the product mark (themeExtras.productMark). |
| `badge-image` | path | no | — | With art=logo, a small image under assets/ shown under the mark, such as the logo of a component the page is about. |
| `badge-text` | string | no | — | Label beside badge-image, also used as its alt text. |
| `replace-title` | bool | no | `true` | The banner carries the page's h1, and the theme hides its own title row and description. Set false for a banner further down a page; the headline then renders as styled text, not a heading. |
| `flow` | string | no | — | A row of boxes joined by arrows. Boxes are separated by a vertical bar, and a box can carry a caption after a double colon. See Notes. |

## Example

```markdown
{{</* tutorial-banner replace-title="false" title="Install the product" text="Set up a cluster and install in a few commands." flow="Cluster::kind or your own|Install::CLI or Helm|Verify" */>}}
```

{{< details title="Rendered output" >}}

{{< tutorial-banner replace-title="false" title="Install the product" text="Set up a cluster and install in a few commands." flow="Cluster::kind or your own|Install::CLI or Helm|Verify" >}}

{{< /details >}}

## Notes

Called with no parameters it shows the page's own title and description,
which is the common case on a section page:

    {{</* tutorial-banner */>}}

`flow` takes boxes separated by `|`, each optionally followed by `::` and
a caption, for example `flow="AgentTemplate::what it does|Harness::where it runs|Agent"`.

By default the banner renders the page's h1, so the theme hides its own
title row and page description on that page (a `:has()` rule in
docs-theme-extras.css keyed on `data-page-title`). Use it once per page,
at the top, or pass `replace-title="false"`.

`art="logo"` reads the product mark from `params.themeExtras.productMark`,
an SVG under assets/ that is inlined so it can take the banner's color.
When that key is unset or the file is missing, the banner falls back to
the stripes and leaves the badge out.

A `page` that does not resolve logs a build warning
(`tutorial-banner-page-missing`) and the call to action is left out.

---

Source: [`layouts/_shortcodes/tutorial-banner.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/tutorial-banner.html)
