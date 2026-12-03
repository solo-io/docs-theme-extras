---
# GENERATED FILE — DO NOT EDIT.
#
# Written by scripts/gen-docs.mjs from layouts/_shortcodes/video.html.
# Edit that instead and re-run `npm run gen:docs`; CI runs
# `npm run gen:docs -- --check` and fails on any diff.
title: video
description: "Plays a short, silent screen recording from the assets directory"
weight: 120
---

Either call form works, and both produce identical HTML.

## Parameters

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `src` | path | yes | — | Path to the .mp4 file under assets/. |
| `title` | string | yes | — | What the video shows. Read by screen readers, and used as the link text where a video cannot play. |
| `poster` | path | no | — | Still image shown before the video plays. Defaults to the file beside src with a .jpg extension, when that file exists. |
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
{{</* video src="video/agentgateway/quickstart-http-ui.mp4" title="Add a gateway and a route in the UI" */>}}
```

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

### Versions

`src` and `poster` resolve through `utils/resolve-versioned-image.html`,
the same as `reuse-image`: a version-specific file at
`assets/<dir>/<version>/<file>` wins over the shared one. One call in
shared content can show a different recording on a version whose UI has
changed.

A `src` that does not resolve renders nothing and logs a build warning
that names the page.

In a `translation` build the call is replaced by a placeholder that
restores to the source `video` form, so the snapshot keeps the shortcode.

The example is marked `code-only`: this needs a real asset.

---

Source: [`layouts/_shortcodes/video.html`](https://github.com/solo-io/docs-theme-extras/blob/main/layouts/_shortcodes/video.html)
