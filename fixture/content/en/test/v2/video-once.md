---
title: A video shows once on a page
weight: 380
description: Regression page for a video that the page names and that its reused content names again.
# Kept out of sidebar/section-card listings (like callout-fence.md) so it
# doesn't change auto-cards.spec.ts's expected child count; render:always keeps
# the page built so video-shortcode.spec.ts can read it by direct path.
build:
  list: never
  render: always
---

The page names a video, and then pulls in content that names the same video. This is the shape of an enterprise page that sits above steps reused from an upstream site, on the day the upstream steps gain their own call. The page must show one player, from the page's own call. The second video in the reused content is a different file, so it shows.

{{< video src="hosted/demo.mp4" title="MARKER_VIDEO_WRAPPER The page names the video first" >}}

{{< rebase file="conrefs/test/video-once.md" >}}
