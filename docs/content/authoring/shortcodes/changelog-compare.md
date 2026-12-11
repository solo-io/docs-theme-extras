---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/changelog-compare.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: changelog-compare
description: "Adds \"changes from / through\" version dropdowns that filter a Markdown changelog page"
weight: 50
---

Either call form works, and both produce identical HTML.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `from` | string | no | `the page's docs version line` | Default "Changes from" release. A release on the page (`2.4.1` or `v2.4.1`), a release line (`2.4`, `2026.7.x`) to start at that line's first stable release, or `oldest` for the oldest release on the page. |

## Example

> [!NOTE]
> There is no live example on this page: this shortcode cannot be rendered safely in isolation. See [Notes](#notes) for why.

## Notes

Place it above the changelog's version headings. The versions in both
dropdowns are read from the page's own headings in the browser on every
load, so nobody maintains a list: publish a new release heading and it
shows up.

A version heading is any h2 to h5 on the page whose whole text is a
version. If version headings sit above the shortcode, for example because
a sync script inserted a new minor section right after the front matter,
they are still included, and the toolbar moves above the first of them.
Three numeric parts (`2.4.1`, `v2026.11.0`, `1.0.0-rc2`) make a release;
two (`v2.4`, `v2026.11`) make a group heading, hidden when none of its
releases is in range. Other headings are left alone.

Choosing "Changes from A through B" shows A, B, and every release between
them, in page order. The default range is the page's docs version line:
"From" is the line's first release and "Through" its newest, so the
2026.11.1 docs open at v2026.11.0 through v2026.11.1-patch.1 and a
`latest` tree whose `releaseVersion` is 2026.12.1 opens at v2026.12.0
through v2026.12.1. Releases of a newer line are left out, because they
have docs of their own. For "From", the first STABLE release of the line
wins over its prereleases (2.4.0 over 2.4.0-beta.1), so the default is
never an rc unless the line has nothing else. A `from` parameter sets
"Through" to the newest release in that release's line. The docs
version comes from utils/book-version.html: `releaseVersion`, then
`version` of the page's params.versions entry. When that is not a number
(`main`, `v2`) or no release on the page is in that line (a component
changelog such as gloo-operator inside the istio docs), the default range
is the whole page, oldest through newest, as before.

"Show all" widens the range to every release on the page. "Reset" goes
back to the default range. Only a choice that differs from the default
is written to `?from=&to=`, so the filtered view can be shared as a link.
Both ends are written, even when only one changed. A link that names one
end, which v0.7.x wrote, reads the other end as the oldest or newest
release, as it did then.

For the `render` shortcode's JSON changelogs (Gloo Gateway, GME), use that
shortcode's own "Compare versions" view instead.

The shortcode itself outputs only an empty, hidden placeholder, so the
`.md` export and Copy as Markdown are unaffected. With JavaScript off, or
with fewer than two version headings, the page renders unfiltered.

---

Source: [`layouts/_shortcodes/changelog-compare.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/changelog-compare.html)
