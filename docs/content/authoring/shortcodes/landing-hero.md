---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/landing-hero.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: landing-hero
description: "A dark hero banner for a docs landing page, with an optional drawn product UI running off its right edge."
weight: 90
---

**Angle-bracket form only** (`{{</* … */>}}`). The percent form would re-render the output as Markdown.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | string | yes | — | Headline, rendered as the page's visible h1. |
| `replace-title` | bool | no | `true` | The hero carries the page's h1, and the theme hides its own title row and description. Set false to keep them; the headline then renders as styled text, not a heading. |
| `ui-nav` | string | no | — | Items of the drawn UI's side menu, separated by a vertical bar. The first item shows as selected. The drawn UI renders only when this is set. |
| `ui-product` | string | no | `params.product` | Product name in the drawn UI's top bar. |
| `ui-heading` | string | no | `the first ui-nav item` | Heading of the drawn UI's main panel. |
| `ui-text` | string | no | — | Line under that heading. |
| `ui-tiles` | string | no | — | Stat tiles in the main panel, separated by a vertical bar. Each tile is label::value::caption, and the caption is optional. |

## Example

```markdown
{{</* landing-hero replace-title="false" title="Run AI agents on Kubernetes" ui-nav="Dashboard|Agents|Models|Tools" ui-product="Product" ui-text="Overview of agents, models, and recent activity." ui-tiles="Agents::42::42 ready|Models::6|Tools::14" */>}}
```

{{< details title="Rendered output" >}}

{{< landing-hero replace-title="false" title="Run AI agents on Kubernetes" ui-nav="Dashboard|Agents|Models|Tools" ui-product="Product" ui-text="Overview of agents, models, and recent activity." ui-tiles="Agents::42::42 ready|Models::6|Tools::14" >}}

{{< /details >}}

## Notes

The drawn UI is HTML and CSS rather than a cropped screenshot, so it stays
sharp at any size and its labels are parameters. It is an illustration,
not a capture of a real system, and it is hidden from assistive
technology. The banner is dark in both themes.

The product mark (`params.themeExtras.productMark`, an SVG under assets/)
is drawn as a faint watermark behind the headline and as the logo in the
drawn UI's top bar; both are left out when the key is unset.

By default the hero renders the page's h1, so the theme hides its own
title row and page description on that page, keyed on `data-page-title`. The theme also restyles a
`cards` row placed directly after the hero as large action buttons.

---

Source: [`layouts/_shortcodes/landing-hero.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/landing-hero.html)
