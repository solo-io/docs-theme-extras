---
title: Changelog compare from
weight: 401
description: The changelog-compare shortcode with an explicit default "from" release line.
# Direct-path fixture like changelog-compare.md, so auto-cards.spec.ts's child
# count is unchanged; render:always keeps the page built for the spec to load.
build:
  list: never
  render: always
---

<!-- from="2.4" stands in for a page whose docs version is 2.4.x. The fixture's
     version trees are named v1/v2, not numbers, so the automatic page-version
     default can only be exercised through the same code path this parameter
     takes. The line's first STABLE release, 2.4.0, must win over 2.4.0-beta.1. -->

{{< changelog-compare from="2.4" >}}

## v2.5

### 2.5.0

* The 2.5.0 release.

## v2.4

### 2.4.1

* Fixed the 2.4.1 bug.

### 2.4.0

* Added the 2.4.0 feature.

### 2.4.0-beta.1

* The 2.4.0-beta.1 prerelease.

## v2.3

### 2.3.1

* The 2.3.1 patch.

### 2.3.0

* The 2.3.0 release.
