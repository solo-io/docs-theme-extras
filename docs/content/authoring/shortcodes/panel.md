---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/panel.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: panel
description: "A boxed section with its own h2, for a page made of a few self-contained blocks."
weight: 110
---

**Percent form only** (`{{%/* … */%}}`). The angle form would put the raw output on the page.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `title` | string | yes | — | Panel heading, rendered as an h2. |
| `id` | string | no | — | Anchor for the heading. Defaults to the anchor Hugo derives from the title. |

## Example

```markdown
{{%/* panel title="Install with Helm" id="helm" */%}}
Body in **Markdown**.
{{%/* /panel */%}}
```

{{< details title="Rendered output" >}}

{{% panel title="Install with Helm" id="helm" %}}
Body in **Markdown**.
{{% /panel %}}

{{< /details >}}

## Notes

Call it with the percent form. The heading is emitted as Markdown and
rendered with the page, which is what lists it under "On this page" and
gives it an anchor; the angle form prints the `##` literally. The blank
lines around the Markdown inside the wrapper are load-bearing: without
them Goldmark treats the whole block as raw HTML.

---

Source: [`layouts/_shortcodes/panel.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/panel.html)
