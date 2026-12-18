---
title: Gating
weight: 10
description: Exercises version gating on a tree whose URL segment contains another version's linkVersion.
---

This page lives at `/test/v12/`. The segment `v12` contains `v1`, the
linkVersion of another entry. Asserted by
`tests/version-linkversion-substring.spec.ts`.

The markers use a `SUBSTR_` prefix rather than `MARKER_`, so
`tests/gate-containment.spec.ts` does not snapshot them. This page tests which
entry a gate is evaluated against, not where the gated block lands.

## Own version

{{% version include-if="v12" %}}
SUBSTR_OWN_INCLUDED
{{% /version %}}

## Excluded by own version

{{% version exclude-if="v12" %}}
SUBSTR_OWN_EXCLUDED_LEAK
{{% /version %}}

## Included only for the substring version

{{% version include-if="v1" %}}
SUBSTR_OTHER_INCLUDED_LEAK
{{% /version %}}
