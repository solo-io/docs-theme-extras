---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/release-changelog.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: release-changelog
description: "Renders the releases in a site data file as a changelog, newest first, one h2 per release."
weight: 360
---

**Percent form only** (`{{%/* … */%}}`). The angle form would put the raw output on the page.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `data` | string | no | `releases` | Name of the data file under data/, without its extension. Same format as latest-release. |
| `prereleases` | bool | no | `false` | Also list entries marked prerelease, such as rc and alpha tags. |
| `limit` | int | no | `0` | Show at most this many releases. 0 shows all. |

## Example

> [!NOTE]
> There is no live example on this page: this shortcode cannot be rendered safely in isolation. See [Notes](#notes) for why.

## Notes

Call it with the percent form so each release heading goes through
Markdown and lands in the page's "On this page" list:

    {{%/* release-changelog */%}}
    {{%/* release-changelog prereleases="true" limit="10" */%}}

Each entry needs `tag`, `date`, `url`, `prerelease` and `html`, the
release notes as HTML. **`html` is inserted as is, without escaping.**
The file must also set `sanitized: true` at the top level, beside
`releases`, or the build fails. The key is the producer's statement that
it cleaned the HTML; the theme cannot check the HTML itself. A `url` that
is not http or https is not linked.
The site that writes the data file must sanitize it first, because
release notes carry text that any contributor writes, such as pull
request titles. Render the notes with raw HTML turned off, then clean the
result against an allowlist of tags and of http and https URLs. kagent's
scripts/sync-kagent-releases.py does this with markdown-it-py and nh3.

Store `html` on one line. The shortcode places it inside a div in the
Markdown, and Goldmark passes an HTML block through untouched only until
the first blank line. Encode newlines inside pre blocks as `&#10;`.

---

Source: [`layouts/_shortcodes/release-changelog.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/release-changelog.html)
