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
   `params.videos.baseURL`. The call above then plays
   `<baseURL>/agentgateway/quickstart-http-ui.mp4`.

Prefer the third form. Content names only the video, the host is set once
in the site config, and moving the videos to another host later is a
one-line change with no content edits. A file at
`assets/video/<src>` overrides the hosted one, which is how to try a
recording locally before it is published. Keep `assets/video/` out of git,
or a forgotten local file hides the published video.

A hosted video is not fetched or checked at build time. The poster defaults
to the same URL with a `.jpg` extension, which is the file the docs video
recorder writes beside every recording.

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
