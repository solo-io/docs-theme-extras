---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/video.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: video
description: "Plays a short, silent screen recording from a videos host or the assets directory"
weight: 120
---

Either call form works, and both produce identical HTML.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `src` | string | yes | — | The .mp4 file. A full URL, a path under the site's videos base URL, or a path under assets/. See Notes. |
| `srcDark` | string | no | — | The recording for dark mode, in the same forms as src. Defaults to the file beside src whose name ends in -dark, when that file is known to exist. |
| `title` | string | yes | — | What the video shows. Read by screen readers, and used as the link text where a video cannot play. |
| `poster` | string | no | — | Still image shown before the video plays, as a full URL or a path under assets/. Defaults to the .jpg beside src. |
| `caption` | string | no | — | Caption rendered below the video. Supports Markdown. |
| `width` | string | no | `100%` | CSS width of the player. The player never grows wider than the content column. |
| `loop` | bool | no | `false` | Pass loop="true" to restart the video when it ends. |

## Example

> [!NOTE]
> There is no live example on this page: this shortcode cannot be rendered safely in isolation. See [Notes](#notes) for why.

## Notes

For the short recordings that open a guide: a click-through of the UI or a
run of the commands. The videos have no sound, so the player is muted and
has no volume control to explain.

```
{{</* video src="agentgateway/quickstart-http-ui.mp4" title="Add a gateway and a route in the UI" */>}}
```

### Where the file comes from

Recordings are large, and a new recording of the same steps is a different
file every time, so they are better kept outside the repository that holds
the content. `src` is resolved in this order, and the first match wins:

1. **A full URL** (`https://…`) is used as written.
2. **A file under `assets/`**, at the path as written or under
   `assets/video/`, resolved through `utils/resolve-versioned-image.html`
   the same as `reuse-image`: a version-specific file at
   `assets/<dir>/<version>/<file>` wins over the shared one.
3. **A path under the site's videos base URL**, when the site sets
   `params.videos.baseURL`. On a page of version 2026.12.0, the call
   above plays `<baseURL>/2026.12/agentgateway/quickstart-http-ui.mp4`.

Prefer the third form. Content names only the video, the host is set once
in the site config, and moving the videos to another host later is a
one-line change with no content edits. A file at
`assets/video/<src>` overrides the hosted one, which is how to try a
recording locally before it is published. Keep `assets/video/` out of git,
or a forgotten local file hides the published video.

### One call in shared content, a different recording on each site

Content that two sites share, such as upstream steps that an enterprise
site reuses, names a video once: `src="quickstart-http-ui.mp4"`. Each site
sets its own `params.videos.baseURL`, so the same call plays that site's
own recording, and a reader never sees the other product's UI.

### Each docs version has its own recordings

On the host, a video is looked up in a folder for the page's docs version:
`<baseURL>/<folder>/<src>`. The folder is the release line, `2026.12` for
version 2026.12.0 and `2.3` for a `2.3.x` tree, so a patch release keeps
its recordings and a new line starts a new folder. The number comes from
the page's version slug when the slug is a number. For a slug such as
`latest`, it comes from `releaseVersion` on the slug's `params.versions`
entry. A slug with no number behind it, such as `main`, is the folder name
as it is, and a page with no version uses `<baseURL>/<src>`.

There is no shared folder that every version falls back to, on purpose.
The current version is recorded again and again, and a page of an old
version must keep showing the UI of its own version, or nothing. Nobody has
to freeze anything: when `releaseVersion` moves to the next line, pages of
the current version look in the new folder, and the frozen tree keeps
finding the old one by its own number.

A site may not have recorded every video that the shared content names,
and an old version may have none. Set
`params.videos.index` to the list of recordings on the site's host, as a
URL or a path under `assets/`, and a video that is not on the list renders
no player and leaves an HTML comment in its place. The list is a JSON file,
`{"videos": ["2026.12/quickstart-http-ui.mp4"]}`, with paths relative to
`baseURL`, version folder included. The docs video recorder publishes one as `index.json`. With no
index, or one that cannot be read, every video is taken to be on the host.

### Light and dark recordings

A UI looks different in each theme, so a video can have two recordings.
Name the light one in `src`. The dark one is found by name:
`quickstart-http-ui.mp4` pairs with `quickstart-http-ui-dark.mp4`, which is
how the docs video recorder names them. The pair is used when the dark file
exists under `assets/`, or when the site's index lists it. Pass `srcDark`
to name a dark recording that does not follow the pattern.

With a pair, the page has two players and CSS shows the one that matches
the reader's theme, the same as `reuse-image` with `srcDark`. Neither
downloads its video until the reader presses play. With one recording, the
same player shows in both themes.

A hosted video itself is not fetched or checked at build time. The poster defaults
to the same URL with a `.jpg` extension, which is the file the docs video
recorder writes beside every recording.

### A video shows once on a page

When a page calls the same video more than once, the first call shows the
player and each later call renders an HTML comment in its place. Calls are
the same video when they resolve to the same file, whatever their `title`.

The case this covers: a page names a video above content that it reuses
from another site, and the reused content later gains a call for the same
video. Without the rule, the page would show two identical players from
the day the other site merged its change. With the rule, the page keeps
its one player, at the place of the first call, until the page's own call
is removed and the one in the reused content takes over.

### The video never plays by itself

The reader starts it with the player controls. A recording that moves
without being asked pulls attention from the steps beside it, and is a
problem for readers who are sensitive to motion. There is no autoplay
parameter for that reason.

### Nothing is downloaded until the reader presses play

With a poster, the player loads only that image (`preload="none"`), so a
page with several videos costs a reader who watches none of them a few
small images. Without a poster, the browser fetches the first frame
(`preload="metadata"`), since an empty black box says nothing about the
video.

### Where a video cannot play

The player wraps a plain link to the file, with `title` as its text. A
browser that cannot play the file shows the link, and the Markdown twin of
the page carries the link in place of the player, so an agent that reads
the `.md` still learns that the video exists and where it is.

A `src` that matches none of the three renders nothing and logs a build
warning that names the page.

In a `translation` build the call is replaced by a placeholder that
restores to the source `video` form, so the snapshot keeps the shortcode.

The example is marked `code-only`: this needs a real asset.

---

Source: [`layouts/_shortcodes/video.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/video.html)
