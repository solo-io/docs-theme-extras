---
title: Alias target
weight: 410
description: A moved page whose old paths survive as aliases, so link resolution can retarget old-path links here.
aliases:
  - /v2/alias-old/moved-abs/
  - alias-old-rel/
  # Also claimed by alias-second.md, so it is ambiguous.
  - /v2/alias-old/disputed/
  # The URL of a real page (alias-second.md), so both write the same file.
  - /v2/alias-second/
---

This fixture page stands in for a page that moved. Its old URLs are declared in
`aliases:`, one absolute and one relative, which is how the docs hub writes
them. Hugo resolves a relative alias against the page's parent directory, so
`alias-old-rel/` here claims `/test/v2/alias-old-rel/`. Hugo publishes each old
URL as a meta-refresh stub with no heading IDs, so a `link` to
`old-path#anchor` must be retargeted here or the anchor breaks.
`tests/link-hextra-shapes.spec.ts` asserts the retargeted hrefs, from the
`SHAPE_ALIAS_*` markers in `link-hextra-shapes.md`.

Two more aliases are deliberate mistakes. `/v2/alias-old/disputed/` is also
claimed by `alias-second.md`, so links to it stay as written and warn.
`/v2/alias-second/` is the URL of a real page, so Hugo writes that page and
this page's redirect to the same file, and `utils/alias-map.html` warns on
every build.

## An anchor

The heading above is the fragment the old-path links point at.
