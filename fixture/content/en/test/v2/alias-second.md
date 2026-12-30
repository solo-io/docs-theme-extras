---
title: Alias second claimer
weight: 411
description: A real page whose URL another page claims as an alias, and the second claimer of a disputed alias.
aliases:
  # Also claimed by alias-target.md, so it is ambiguous.
  - /v2/alias-old/disputed/
---

This fixture page exists for two `SHAPE_ALIAS_*` cases in
`link-hextra-shapes.md`:

- It is a real page whose URL, `/test/v2/alias-second/`, `alias-target.md`
  also lists in `aliases:`. Hugo writes this page and the alias redirect to
  the same file, and which one survives varies from build to build, so no test
  reads this page's output. Links to this path must stay as written, and
  `utils/alias-map.html` warns about the collision.
- It is the second page to claim `/v2/alias-old/disputed/`, so links to that
  path stay as written and warn.

## An anchor

A heading for the old-path links to point at.
