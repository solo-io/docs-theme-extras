---
title: Docs navigation and landing pages
description: >-
  The opt-in product sub-nav, grouped sidebar, section selector link, home redirect, and the accent color of the landing components.
weight: 22
---

Five opt-in features that let a product's docs read like a product site: a
sub-navigation bar of the product's top-level areas, a hand-arranged left nav
with named groups and categories, a section selector that is a plain link, a
home page that sends the reader straight to the docs, and an accent color for
the landing and guide shortcodes (`landing-hero`, `tutorial-banner`,
`tile-grid`, and the rest). kagent-oss-website shipped them first as its own
layouts.

Each one is off until a site configures it. A site that sets none of the keys
below gets the same HTML as before.

## Product sub-nav

A bar pinned under the navbar: a Home icon, then one link per item, with the
item the reader is in highlighted.

```yaml
params:
  subnav:
    defaultRoot: /kagent/latest   # where pages outside a version tree link to
    home: true                    # the Home icon; default true
    items:
      - label: Overview
        root: true                # the version root itself
      - label: Setup
        paths: [install, introduction/installation]   # first that exists wins
        also: [setup, setup/helm]                     # more pages that light it up
      - label: KMCP
        abs: /kmcp                # an absolute target, outside the version tree
        versions: ["0.x"]         # only in these version trees
      - label: Reference
        paths: [reference]
```

- **Links stay in the reader's version.** A page inside a version tree links
  into its own tree's root, found by `utils/version-root.html`. A page outside
  any tree uses `defaultRoot`.
- **Missing targets are skipped.** An item whose page does not exist in the
  reader's version is left out rather than linked to a 404. List an older
  layout's path second in `paths` so the item still resolves in an old tree.
- **The deepest match is active.** An item lights up when the page sits at or
  under its target or one of its `also` pages. When several match, the longest
  URL wins. A `root` item matches only the root page.
- **`versions`** limits an item to version trees whose last path segment is
  listed. An `abs` item also shows on its own pages, so a reader who followed
  it still sees where they are.

The bar renders from the default `docs/chrome-top.html` slot, under the
announcement banner. A site that overrides that slot calls
`{{ partial "docs/product-subnav.html" . }}` itself. The bar takes the
`--solo-tabs-height` slot so the sticky rails move down with it. The
[section tabs](../section-tabs/) band uses the same slot, so use one or the
other. Its height is `--extras-subnav-height`, 3.25rem by default.

Source: [`product-subnav.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/partials/docs/product-subnav.html).

## Grouped sidebar

A nav root can lay out its own left nav with a `sidebar` list in its front
matter. On a versioned site the nav root is the version root
(`content/<product>/<version>/_index.md`). On a version-less site it is the
section root. Pages keep their URLs; only the nav changes.

The value must be a list. Hextra reads the same key as a map (`sidebar.open`,
`sidebar.exclude`), and a map on a nav root is left to Hextra: the root keeps
the plain tree.

```yaml
sidebar:
  - group: Get started            # heading above the entries; optional
    items:
      - title: Overview           # label; defaults to the page's LinkTitle
        page: "."                 # path under the nav root; "." is the root
      - page: quickstart
  - group: Documentation
    items:
      - title: Guides
        page: guides
        items:
          - title: Use cases      # a category
            page: guides
            anchor: use-cases     # links to guides/#use-cases
            items:
              - page: guides/assistant
              - page: guides/sre
      - page: reference
        tree: true                # nest the page's own children below it
        hide: [reference/cli]     # leave pages out of that tree
```

- An entry has either `items` (hand-picked children) or `tree: true` (the
  page's own children, as the plain sidebar would show them).
- An entry with an `anchor` is a **category**. It links to a section of its
  page, groups the entries under it, and is styled as a small label. It is
  never the active entry, and it opens only for the pages listed under it.
- An entry whose page does not exist is skipped with a build warning.
- An entry opens when the reader is on its page or below it. A page reached
  through a `sidebarHidden` page, or through a page that the entry hides, does
  not open it. That page is listed somewhere else instead.

`sidebarHidden: true` in any page's front matter leaves the page out of every
sidebar tree, with or without groups. The page is still built, linked,
searchable, and listed in section cards.

Source: `render-sidebar-groups` and `render-sidebar-items` in [`sidebar.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/partials/sidebar.html).

## Collapse other sections

```yaml
params:
  sidebar:
    collapseOtherSections: true
```

By default, a sidebar section stays open for the rest of the browser tab once
the reader opens it or visits a page in it, so a reader who moves from one
section to another ends up with both open. With `collapseOtherSections`, every
top-level section that does not hold the current page starts collapsed on each
page load. Moving to another section closes the one the reader left.

- Sections inside the current one keep their saved state, so a subsection that
  the reader opened stays open while they move around its parent.
- The chevron still opens any section on the current page. The section closes
  again on the next page outside it.
- Pages that are not in the sidebar keep the default behavior.
- A hard refresh or a new tab resets the sidebar either way.

Source: the sidebar block in [`docs-init.js`](https://github.com/solo-io/docs-theme-extras/blob/main/assets/js/docs-init.js), which reads a `sidebar-collapse-other-sections` meta tag that [`themeExtras/head-end.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/partials/themeExtras/head-end.html) writes when the param is on.

## Section selector as a link

```yaml
params:
  sectionDropdown:
    link: /kagent/latest
```

The navbar's section selector becomes a plain link to that page, with the label
the button would carry and no menu. Use it when the sections are reachable
another way, for example from the product sub-nav. The sections stay registered
under `params.sections`, which the sidebar and version dropdown read.

## Home redirect

```yaml
params:
  homeRedirect: /kagent/latest
```

The home page sends the reader to that page. A script in `<head>` runs
`location.replace`, so the home page stays out of the browser history, and a
meta refresh covers readers without JavaScript. Use it when the home page has no
content of its own and the host cannot answer with an HTTP redirect.

## Accent color

The landing and guide components, the grouped sidebar, and the sub-nav take
their accent from three variables. Set them in the site's
`assets/css/custom.css`:

```css
:root {
  --extras-accent-hue: 262deg;
  --extras-accent-saturation: 83%;
  --extras-accent-lightness: 58%;
}
```

Unset, they fall back to Hextra's `--primary-hue`, `--primary-saturation`, and
`--primary-lightness`, which the brand layers set. An enterprise site that sets
nothing gets its brand color. The banners stay dark in both themes, with a
surface tinted by the accent hue.

The product mark that `landing-hero` and `tutorial-banner art="logo"` draw is
`params.themeExtras.productMark`. See [themeExtras parameters](../params/).
