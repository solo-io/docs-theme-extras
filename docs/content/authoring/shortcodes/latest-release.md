---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/latest-release.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: latest-release
description: "A one-line callout naming the newest stable release from a site data file, with optional links to the notes and the changelog."
weight: 330
---

**Angle-bracket form only** (`{{</* … */>}}`). The percent form would re-render the output as Markdown.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `data` | string | no | `releases` | Name of the data file under data/, without its extension. See Notes for the format. |
| `notes` | path | no | — | Release notes page, resolved with the calling page's GetPage. Linked after the release when it exists. |
| `changelog` | path | no | — | Changelog page, resolved the same way and linked after the notes. |

## Example

> [!NOTE]
> There is no live example on this page: this shortcode cannot be rendered safely in isolation. See [Notes](#notes) for why.

## Notes

Reads `releases`, a list ordered newest first, from the data file. Each
entry has `tag`, `date` (YYYY-MM-DD), `url` (the release page), and
`prerelease` (bool). The first entry with `prerelease` false is the one
shown. Renders nothing when the file holds no stable release. A missing
file also renders nothing and logs a build warning
(`release-data-missing`), because the page then has a gap that nobody
asked for. A site that shares the page and has no release data can
silence it with `ignoreLogs`.

The same file feeds `release-changelog`. The theme does not fetch it: a
consuming site writes it, for example from the GitHub releases API in a
script, and commits it, so the build never calls the network.

Code-only because it needs a data file in the rendering site:

    {{</* latest-release notes="1.0" changelog="changelog" */>}}

---

Source: [`layouts/_shortcodes/latest-release.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/latest-release.html)
