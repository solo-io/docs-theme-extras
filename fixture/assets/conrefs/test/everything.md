## Alerts

### Info

{{< alert context="info" >}}MARKER_ALERT_INFO. Informational alerts use the info context.{{< /alert >}}

### Warning

{{< alert context="warning" >}}MARKER_ALERT_WARNING. Warning alerts use the warning context.{{< /alert >}}

### Danger (with nested reuse)

{{< alert context="danger" >}}MARKER_ALERT_DANGER. Danger alerts can wrap a reuse: MARKER_ALERT_WITH_REUSE → {{< reuse "conrefs/test/snippet.md" >}}{{< /alert >}}

### Success

{{< alert context="success" >}}MARKER_ALERT_SUCCESS. Success alerts use the success context.{{< /alert >}}

### With a list

A percent-form alert whose body is a markdown list. This is the case behind the
"alert body renders at one size" fix: a bare-inline-text alert (above) and a
list-bearing alert (here) must render their body text at the SAME size. Before
the fix the list-bearing one fell back to the smaller `.solo-alert` font-size,
so two consecutive alerts looked different.

{{% callout type="info" %}}
MARKER_ALERT_LIST_BODY. This alert contains a list:

- MARKER_ALERT_LIST_ITEM1 first item
- MARKER_ALERT_LIST_ITEM2 second item
{{% /callout %}}

## Anchor targets

Two other fixture pages link into this body with a `#fragment`, and this body is
what both the Everything page and the Rebased page render. The ids below are
declared here, rather than on either page, so that a fragment link resolves on
whichever of the two it is pointed at, and so that the heading counts the
`everything`/`rebased` comparison in `tests/versioning.spec.ts` relies on stay
equal. The headings carry no coverage of their own.

### A heading {#a-heading}

The two fragment shapes on the link-hextra path shapes page both target
`/everything/#a-heading`; they exist to assert that `link-hextra` does not
append a trailing slash after a fragment.

### Companion {#companion}

The fragment card on the Card path page targets `/rebased/#companion`, asserting
that the `card` shortcode's `path=` branch carries a fragment through without
gaining a trailing slash. "Companion" is what the rest of this page calls the
Rebased view.

## Callout

In the local override at `layouts/shortcodes/callout.html`, the `callout` shortcode is implemented identically to `alert` — same context-to-class map, same icon set, same DOM. The two are aliases. The fixture exercises all four canonical types so a regression that drifts one shortcode away from the other surfaces immediately.

### Info

{{% callout type="info" %}}MARKER_CALLOUT_INFO. Callouts use the same context-to-class map as alerts; this one is the info variant.{{% /callout %}}

### Warning

{{% callout type="warning" %}}MARKER_CALLOUT_WARNING. Warning callout.{{% /callout %}}

### Danger

{{% callout type="danger" %}}MARKER_CALLOUT_DANGER. Danger callout.{{% /callout %}}

### Success

{{% callout type="success" %}}MARKER_CALLOUT_SUCCESS. Success callout.{{% /callout %}}

### Callout inside a table cell

The `callout` shortcode works inside a markdown table cell: its `solo-alert` div is emitted on one logical line (body newlines → `&#10;`), so it lands inside the `<td>` instead of breaking the row. The body also carries an inline `--set` code span, so this guards that `harden-code-typography` keeps the typographer from mangling `<code>` inside a markdownified callout body that itself sits in a cell.

| Setting | Description |
| ------- | ----------- |
| `MARKER_CALLOUT_IN_CELL_KEY` | MARKER_CALLOUT_IN_CELL_DESC The names look similar but are not the same. {{< callout type="info" >}}MARKER_CALLOUT_IN_CELL_BODY. The `secrets-store.csi.x-k8s.io` API group is not the `secrets-store.csi.k8s.io` CSI driver name; pass `--set apiVersion` to override it.{{< /callout >}} |

## Callouts - Github default styling

> [!NOTE]
> Useful information that users should know, even when skimming.

> [!TIP]
> Helpful advice for doing things better or more easily.

> [!IMPORTANT]
> Key information users need to know to achieve their goal.

> [!WARNING]
> Urgent info that needs immediate user attention to avoid problems.

> [!CAUTION]
> Advises about risks or negative outcomes of certain actions.

> [!SOLO]
> Theme-shipped custom alert type — the icon and header label come from the theme, with no consumer config. (Body avoids the label text so custom-alert.spec asserts the rendered header.)

> [!SUCCESS]
> Theme-shipped custom alert type for positive/confirmation notes — GitHub has no native success type, so the theme supplies the green box and check icon. (Body avoids the label text so custom-alert.spec asserts the rendered header.)

1. Note in a list.

   > [!TIP]
   > Helpful advice for doing things better or more easily.

   > [!NOTE]
   > Helpful advice with reuse {{< reuse "conrefs/test/snippet.md" >}} for doing things better or more easily.

   And some other information below.

   1. What about in a substep?

      > [!TIP]
      > Helpful advice for doing things better or more easily.
      >
      > ```sh
      > some command
      > ```

   2. Next step should be in order.

2. and then the next in the main list.

### With a code block

A GitHub callout whose body wraps a fenced code block. The fence is continued with `>` on every line, including the blank separator line, so GitHub (and Goldmark's GFM alert extension) keep the code block inside the callout instead of terminating the blockquote early.

> [!NOTE]
> MARKER_GH_CALLOUT_CODE. This callout contains a code block:
>
> ```yaml
> # MARKER_GH_CALLOUT_CODE_FENCE
> apiVersion: v1
> kind: ConfigMap
> metadata:
>   name: gh-callout-code
> ```

### With multiple paragraphs

A GitHub callout whose body spans several paragraphs. Each paragraph is separated by a blank `>` line so the blockquote stays continuous.

> [!TIP]
> MARKER_GH_CALLOUT_PARA1. This is the first paragraph of the callout.
>
> MARKER_GH_CALLOUT_PARA2. This is the second paragraph, separated from the first by a blank quoted line.
>
> MARKER_GH_CALLOUT_PARA3. And a third paragraph confirms multi-paragraph bodies render as separate `<p>` elements inside the callout.

### With a list

A GitHub callout whose body is a markdown list. The blank `>` line before the list lets Goldmark parse the items as a list rather than as a single wrapped paragraph.

> [!IMPORTANT]
> MARKER_GH_CALLOUT_LIST_BODY. This callout contains a list:
>
> - MARKER_GH_CALLOUT_LIST_ITEM1 first item
> - MARKER_GH_CALLOUT_LIST_ITEM2 second item
> - MARKER_GH_CALLOUT_LIST_ITEM3 third item

### With reuse, version, and conditional-text shortcodes

A GitHub callout whose body embeds all three inline shortcodes: a `reuse` snippet, a `version` block (angle-bracket form), and a `conditional-text` block (percent form). Each must emit its content inline within the alert's paragraph rather than leaking a raw tag, breaking out of the blockquote, or collapsing it. The `reuse` and `conditional-text` bodies render on every page; the `version` body is v2-gated. A unique lead sentinel opens the callout body so the structural test can locate the alert independently of the (non-unique) reuse snippet text.

> [!NOTE]
> MARKER_GH_CALLOUT_SHORTCODE_LEAD. Reuse: {{< reuse "conrefs/test/snippet.md" >}} {{< version include-if="v2" >}}MARKER_VERSION_IN_GH_CALLOUT. v2-only sentence inside a GitHub-native callout.{{< /version >}} {{% conditional-text include-if="test" %}}COND_IN_GH_CALLOUT. Build-gated sentence inside a GitHub-native callout.{{% /conditional-text %}}

### Foldable

A `-` after the type renders the alert collapsed behind a toggle button, with the text after it as the title. A `+` renders it foldable but open.

> [!WARNING]- MARKER_FOLD_TITLE
> MARKER_FOLD_BODY The body stays hidden until the reader opens the alert.

### Inside a table cell

GitHub `[!NOTE]` styling can't live inside a table cell — GFM-alert syntax is block-level and a cell parses inline-only — so the in-cell "callout" is faked with `<br><br>` breaks and a bold `**Note**` lead-in. The inline `--set` code span still rides the reuse render path, so this also guards that `harden-code-typography` keeps a code span's `--` intact in a plain (non-shortcode) cell.

| Setting | Description |
| ------- | ----------- |
| `MARKER_BRNOTE_CELL_KEY` | MARKER_BRNOTE_CELL_DESC The names look similar but are not the same. <br><br>**Note**: MARKER_BRNOTE_CELL_BODY. The `secrets-store.csi.x-k8s.io` API group is not the `secrets-store.csi.k8s.io` CSI driver name; pass `--set apiVersion` to override it.|

### Reused inside a tab in a numbered list

A GitHub callout that lives in a `reuse` snippet and is pulled into a percent-form `tab` shortcode which itself sits indented inside a numbered step — the real shape in agentgateway's `agentgateway-setup.md`/`prereq.md` (reuse `kind-loadbalancer-tip.md` inside a "Cloud Provider LoadBalancer" tab). It's a double markdown render: `reuse` pre-renders the callout to HTML, then the percent-form tab runs that HTML through Goldmark again. If the alert partial emits a blank line or indents its inner `<div>`s, the second pass — offset by the list item's indent — terminates the HTML block and the body crosses CommonMark's 4-space code threshold, leaking the wrapper into a `<pre>`. The alert is emitted on one contiguous line to survive this. The reused body deliberately mixes a paragraph, a list, and a fenced code block so the guard covers multi-block bodies too. (This whole page is itself reached via `reuse` from the content page, which supplies the outer render.)

1. MARKER_REUSE_TAB_BEFORE. A step before the tabs.

   {{< tabs >}}
   {{% tab name="Cloud Provider LoadBalancer" %}}
   {{< reuse "conrefs/test/callout-reuse-tab.md" >}}

   MARKER_REUSE_TAB_TRAILING. A sentence after the callout, still inside the tab.
   {{% /tab %}}
   {{% tab name="Port-forward" %}}
   MARKER_REUSE_TAB_OTHER. The other tab.
   {{% /tab %}}
   {{< /tabs >}}

2. MARKER_REUSE_TAB_AFTER. A step after the tabs.

## Cards

{{< cards >}}
{{% version include-if="v2" %}}{{< card link="../rebased/" title="Companion view" description="The same content rendered through the alternate render path." icon="document-duplicate" >}}{{% /version %}}
{{< card link="https://github.com/solo-io/docs" title="solo-io/docs" description="Source repository for the docs framework." icon="github" >}}
{{< card link="https://imfing.github.io/hextra/" title="Hextra theme" description="Upstream theme this module overlays. Uses the code icon, which renders both as a Heroicon SVG (module) and as a Material Icon (docs); present in both maps." icon="code" >}}
{{< /cards >}}

### Card with a remote icon

The `card` shortcode hands its `icon` to Hextra's icon partial, so a remote icon works here too.

{{< cards >}}
  {{< card link="../rebased/" title="MARKER_CARD_REMOTE_ICON Lucide icon" description="A card whose icon comes from Lucide." icon="lucide:server" >}}
{{< /cards >}}

## Checklist

{{< checklist >}}
- [ ] MARKER_CHECKLIST_1. First checklist item.
- [ ] MARKER_CHECKLIST_2. Second checklist item, persisted in localStorage.
- [ ] MARKER_CHECKLIST_3. Third item to confirm three render side-by-side.
{{< /checklist >}}

## Code blocks (highlighting and language tags)

Code-block coloring, line numbers, and language detection rely on Chroma. The fixture includes one block per common language so tests can assert the `language-*` class is emitted.

### Per-language fences (yaml, sh, go)

```yaml
# MARKER_CODE_YAML
servers:
  - name: registry
    port: 8080
```

```sh
# MARKER_CODE_SH
kubectl get pods -n marker-test
```

```go
// MARKER_CODE_GO
package main

func main() {
    println("hello, fixture")
}
```

### Line numbering

A code block with line numbering — Chroma renders `linenos=true` as a sibling `<table>` of line-number cells. The fixture asserts the `lntable` / `lnt` class shows up on this block:

```yaml {linenos=true}
# MARKER_LINENOS
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: line-number-fixture
spec:
  gatewayClassName: kgateway
```

### Line highlighting

A code block with line highlighting — Chroma wraps the highlighted lines in `<span class="line hl">`. The fixture highlights lines 2 and 4:

```yaml {hl_lines=[2,4]}
# MARKER_HIGHLIGHTED
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: highlight-fixture
```

### Line numbering and highlighting combined

```yaml {linenos=true,hl_lines=[2,4]}
# MARKER_HIGHLIGHT_NUMBERED
apiVersion: gateway.networking.k8s.io/v1
kind: Gateway
metadata:
  name: numbered-and-highlighted-fixture
spec:
  gatewayClassName: kgateway
```

### Tilde fence

A tilde fence is the alternate fence syntax — useful when the code itself contains a backtick-delimited block:

~~~yaml
# MARKER_FENCE_TILDE
example: |
  ```nested
  This nested block uses backticks; the outer fence is tildes.
  ```
~~~

### Indented code (no fence)

An indented code block (4-space indentation, no fence). Goldmark's CommonMark default treats four leading spaces as a code block:

    # MARKER_FENCE_INDENTED
    indented_code: true

### Long line (horizontal scroll)

A code block with a single line wider than any reasonable viewport. The Hextra theme should render the surrounding `<pre>` with `overflow-x: auto` so readers can scroll horizontally instead of having the content wrap or get clipped. The browser-project test confirms `scrollWidth > clientWidth` on this block (i.e., it's actually overflowing) and that programmatically setting `scrollLeft` moves the viewport.

```json
{"marker":"MARKER_CODE_LONG_LINE","purpose":"deliberately long single-line JSON to verify horizontal scroll on overflowing code blocks","filler":"AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"}
```

## Conditional text by build condition

The site's `buildCondition` is `test`. The blocks below test that the conditional-text shortcode includes and excludes correctly.

### Include when matching

{{% conditional-text include-if="test" %}}COND_TEST_ONLY. This sentence is visible only when buildCondition equals test.{{% /conditional-text %}}

### Exclude when matching

{{% conditional-text exclude-if="test" %}}COND_NOT_TEST. This sentence should never appear in the rendered fixture.{{% /conditional-text %}}

## Curl URL quoting

URLs inside curl commands must be wrapped in quotes. Without quotes, shell metacharacters in the URL — `&` (background), `?` (glob), `#` (comment), `*` (glob), spaces — break the command when a reader hits the code-block copy button and pastes into a terminal. Tests assert that every `curl` command in the docs source quotes its URL.

### Double-quoted URL

Double-quoted (the common case — allows shell variable expansion inside the URL):

```sh
# MARKER_CURL_DOUBLE_QUOTED
curl -X POST "https://api.example.com/v1/things?id=42&format=json" \
  -H "Content-Type: application/json" \
  -d '{"name":"fixture"}'
```

### Single-quoted URL

Single-quoted (use when the URL must be treated as fully literal — no `$VAR` expansion):

```sh
# MARKER_CURL_SINGLE_QUOTED
curl 'https://api.example.com/v1/things?id=42&format=json'
```

### Multi-line continuation

Multi-line continuation with the URL on its own line is fine, as long as the URL itself is quoted:

```sh
# MARKER_CURL_MULTILINE
curl -sSL \
  "https://example.com/install.sh" \
  | bash
```

## Details

{{< details title="Open this details block" >}}
MARKER_DETAILS. Details bodies hide until clicked. Bodies render markdown, including **bold**, *italic*, and inline `code`.
{{< /details >}}

## GitHub embed

The `github` shortcode fetches a remote file at build time via `resources.GetRemote` and inlines it. This brings a network dependency into every CI build — kept here because production docs use it.

The shortcode behaves differently per file extension. Markdown URLs run through the page's markdown renderer; everything else is passed through as raw text and is typically wrapped in a code fence by the caller. The three subsections below exercise each branch.

### Markdown rendering

Fetching a markdown file (no fence around the call). The fetched table and links should render as proper HTML. The fixture URL points to a heading-free file so this section doesn't pollute the page TOC.

MARKER_GITHUB. The fetched content from the URL below appears inline:

{{< github url="https://raw.githubusercontent.com/agentgateway/agentgateway/refs/heads/main/controller/hack/utils/oss_compliance/osa_provided.md" >}}

### YAML in a code fence

Fetching a YAML file inside a code fence. The fetched YAML should appear as the body of a fenced code block, not as rendered markdown:

MARKER_GITHUB_YAML. The fetched YAML appears below:

```yaml
{{< github url="https://raw.githubusercontent.com/agentgateway/agentgateway/a84655a1a324afa7e8916981eab3880a07771dde/crates/agentgateway/src/types/local_tests/basic_config.yaml" >}}
```

### Plain text in a code fence

Fetching a text file (no extension match) inside a code fence. Same passthrough behavior as YAML — the file content should appear in a code block as plain text:

MARKER_GITHUB_TEXT. The fetched text appears below:

```
{{< github url="https://raw.githubusercontent.com/agentgateway/agentgateway/refs/heads/main/LICENSE" >}}
```

## GitHub table

The `github-table` shortcode is a section-extracting variant of `github` — fetches a remote markdown file and inlines only the content under a named section heading.

MARKER_GITHUB_TABLE. The extracted "Functions" section appears below:

{{% github-table url="https://raw.githubusercontent.com/agentgateway/agentgateway/refs/heads/main/schema/cel-functions.md" section="Functions" timeout="60s" %}}

## GitHub YAML

The `github-yaml` shortcode fetches a remote YAML file and emits it as a fenced code block, so the caller does not write the fence. It differs from `github` inside a fence in three ways: it strips the `# yaml-language-server:` editor directive, it captions the block with the file name and links `base_url` back to the directory, and it uses a date-stamped cache key.

It emits a markdown fence, so it must be called with the PERCENT form. The URL is pinned to a commit SHA — the file at that SHA begins with a `yaml-language-server` directive, which is what makes the strip assertion meaningful.

MARKER_GITHUB_YAML_SHORTCODE. The fetched YAML appears below:

{{% github-yaml url="https://raw.githubusercontent.com/agentgateway/agentgateway/a69d8060d5d16510dcb12be7126215b9b7e9e7f8/examples/mcp-basic/config.yaml" %}}

### Inside a numbered list step

This is the shape every real call site uses — the shortcode is indented inside an ordered-list item, not at top level. A block-level element emitted at the wrong indent terminates the list, so the step numbering after it is the assertion that matters.

1. MARKER_GHYAML_STEP_1. First step, before the embed.

1. MARKER_GHYAML_STEP_2. Second step, which contains the embed:

   {{% github-yaml url="https://raw.githubusercontent.com/agentgateway/agentgateway/a69d8060d5d16510dcb12be7126215b9b7e9e7f8/examples/mcp-basic/config.yaml" %}}

1. MARKER_GHYAML_STEP_3. Third step, after the embed. If the embed broke the list, this renders as `1.` again or falls out of the `<ol>` entirely.

## Reuse append

The `reuse-append` shortcode concatenates a base snippet and the inner content as markdown SOURCE, then renders once — so extra table rows join the base table instead of falling out of it as a stray paragraph of pipes. The base snippet is `conrefs/test/append-base-table.md`, a two-column table with one data row.

MARKER_REUSE_APPEND. The combined table appears below:

{{< reuse-append "conrefs/test/append-base-table.md" >}}
| MARKER_APPEND_EXTRA_ROW | extra-value |
{{< /reuse-append >}}

## Images

### Icon

The icon shortcode emits inline SVG: {{< icon "github" >}}

### Remote icons

A provider prefix fetches the icon at build time and inlines it as SVG: MARKER_ICON_LUCIDE {{< icon "lucide:rocket" >}}, MARKER_ICON_TABLER {{< icon "tabler:database" >}}, MARKER_ICON_SIMPLE {{< icon "simple:kubernetes" >}}, next to the built-in set, MARKER_ICON_BUILTIN {{< icon "academic-cap" >}}. MARKER_ICON_END

### Mermaid diagram

The fixture renders mermaid both fenced and as a shortcode equivalent. Hextra renders fenced ` ```mermaid ` blocks via JavaScript at load time.

```mermaid
sequenceDiagram
    participant A as Client
    participant B as Server
    A->>B: MARKER_MERMAID_REQUEST
    B-->>A: MARKER_MERMAID_RESPONSE
```

### Mermaid diagram inside a details block

A diagram that starts hidden must still render, including when the PDF build opens every block programmatically.

{{< details title="A diagram inside a closed details block" >}}
```mermaid
graph LR
    A[MARKER_MERMAID_IN_DETAILS] --> B[Rendered]
```
{{< /details >}}

### SVG diagram with link

An inline SVG with `role="img"` and `aria-label` (so screen readers announce the diagram), wrapped in an `<a>` so clicking the diagram navigates. The `link` shortcode resolves the destination URL inside the `href` attribute before markdown rendering.

<a href="{{< link path="rebased" >}}" aria-label="Open the companion page">
<svg xmlns="http://www.w3.org/2000/svg" width="240" height="80" viewBox="0 0 240 80" role="img" aria-label="MARKER_SVG_ALT. A diagram showing a Client box connected to a Server box by an arrow.">
  <title>MARKER_SVG_ALT. A diagram showing a Client box connected to a Server box by an arrow.</title>
  <defs>
    <!-- currentColor here resolves to the stroke color of the <line>
         that references this marker. The line itself uses currentColor,
         which inherits from the surrounding text color — so the arrow
         tip stays visible in both light and dark mode. -->
    <marker id="test-arrow" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
      <polygon points="0,0 10,3 0,6" fill="currentColor"/>
    </marker>
  </defs>
  <!-- Box stroke + connector line + arrow all use currentColor so they
       adapt to the page theme. Box fill stays white and the text inside
       stays dark — that contrast is intentional and works against both
       light and dark page backgrounds. -->
  <rect x="5" y="20" width="80" height="40" fill="#fff" stroke="currentColor" stroke-width="2"/>
  <text x="45" y="44" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-size="14" fill="#1a1a1a">Client</text>
  <!-- x2 stops at 152 (not 155) so the marker's arrow tip lands on the
       page background just before the right box. If the tip overlaps the
       white box, `currentColor` makes it invisible in dark mode (light
       arrow on white box). With the line geometry:
         line ends at world x=152
         marker refX=9, markerWidth=10 → tip is at world x=153
         box starts at x=155
       → 2-unit gap; tip is always on page bg, always visible. -->
  <line x1="85" y1="40" x2="152" y2="40" stroke="currentColor" stroke-width="2" marker-end="url(#test-arrow)"/>
  <rect x="155" y="20" width="80" height="40" fill="#fff" stroke="currentColor" stroke-width="2"/>
  <text x="195" y="44" text-anchor="middle" font-family="-apple-system, system-ui, sans-serif" font-size="14" fill="#1a1a1a">Server</text>
</svg>
</a>

### Image gallery (grid)

Images from the global `assets/` directory in a grid. Clicking one opens the lightbox, where the arrow keys move between images.

{{< gallery type="grid" cols="3" >}}
  {{< gallery-item src="img/test/tile-sample.png" caption="MARKER_GALLERY_GRID_1 Tile sample" >}}
  {{< gallery-item src="video/demo.jpg" caption="MARKER_GALLERY_GRID_2 Demo poster" >}}
  {{< gallery-item src="video/pair.jpg" caption="MARKER_GALLERY_GRID_3 Pair poster" >}}
{{< /gallery >}}

### Image gallery (carousel)

The carousel shows about three images at a time, so it holds five for its arrows to have somewhere to go.

{{< gallery type="carousel" >}}
  {{< gallery-item src="img/test/tile-sample.png" caption="MARKER_GALLERY_CAROUSEL_1 Tile sample" >}}
  {{< gallery-item src="video/demo.jpg" caption="MARKER_GALLERY_CAROUSEL_2 Demo poster" >}}
  {{< gallery-item src="video/pair.jpg" caption="MARKER_GALLERY_CAROUSEL_3 Pair poster" >}}
  {{< gallery-item src="video/pair-dark.jpg" caption="MARKER_GALLERY_CAROUSEL_4 Pair poster, dark" >}}
  {{< gallery-item src="img/test/tile-sample.png" caption="MARKER_GALLERY_CAROUSEL_5 Tile sample again" >}}
{{< /gallery >}}

## Internal links via the link shortcode

### link shortcode (in-product)

Use the [companion page]({{% link path="rebased" %}}) to compare. The `link` shortcode resolves the path against the current section so it stays version-correct.

The link shortcode also has a value form for inline use — the rendered URL becomes the sentinel-bearing text:

The link shortcode resolves to MARKER_LINK={{< link path="rebased" >}}.

### link-hextra shortcode (cross-product)

The `link-hextra` shortcode is the cross-product variant; it expects a product/version-prefixed URL. The fixture's URL pattern (`/test/v?/`) is not in link-hextra's auto-detect list, so the version must be passed explicitly:

The link-hextra shortcode resolves to a clickable [MARKER_LINK_HEXTRA]({{< link-hextra path="/everything/" version="v2" product="test" >}}) link.

#### link-hextra reference/api routing

`link-hextra` routes an OSS single-page `reference/api` anchor to the enterprise
reference subpages on enterprise builds, keyed off the `product` (rebase-injected
`envoy`) or the site's `currentProduct`. On OSS the anchor is left untouched. These
markers force each branch explicitly through the `product` param so the routing is
brand-independent:

- OSS single-page, untouched: [MARKER_APIREF_OSS]({{< link-hextra path="/reference/api/#TypeA" version="v2" >}})
- Enterprise (rebase `product=envoy`) routes to the kgateway subpage: [MARKER_APIREF_ENT]({{< link-hextra path="/reference/api/#TypeA" version="v2" product="envoy" >}})
- Agentgateway routes to the api subpage: [MARKER_APIREF_AGW]({{< link-hextra path="/reference/api/#TypeA" version="v2" product="agentgateway" >}})
- Already a subpage, not doubled up: [MARKER_APIREF_NODOUBLE]({{< link-hextra path="/reference/api/kgateway/#TypeA" version="v2" product="envoy" >}})
- A `reference/api-*` sibling section is not the single-page reference, so it is left alone: [MARKER_APIREF_SIBLING]({{< link-hextra path="/reference/api-kubespec/policies/#TypeA" version="v2" product="agentgateway" >}})

#### link-hextra reference/cel routing (agentgateway)

The agentgateway OSS site splits its CEL reference into `/reference/cel/variables/`
and `/reference/cel/yaml-and-examples/`; the enterprise docs serve one
`/reference/cel/` page carrying the same anchors. `link-hextra` collapses the OSS
subpage segment when the rebase-injected `product` is `agentgateway`, and leaves
the path alone otherwise:

- Agentgateway collapses the variables subpage: [MARKER_CELREF_AGW]({{< link-hextra path="/reference/cel/variables/#functions-policy-all" version="v2" product="agentgateway" >}})
- Agentgateway collapses the yaml-and-examples subpage: [MARKER_CELREF_AGW_YAML]({{< link-hextra path="/reference/cel/yaml-and-examples/#examples" version="v2" product="agentgateway" >}})
- Already the single page, unchanged: [MARKER_CELREF_AGW_PLAIN]({{< link-hextra path="/reference/cel/#functions-policy-all" version="v2" product="agentgateway" >}})
- No agentgateway signal, left untouched: [MARKER_CELREF_OSS]({{< link-hextra path="/reference/cel/variables/#functions-policy-all" version="v2" >}})

## Landing and guide components

The landing and guide components that kagent-oss-website first shipped as its own layouts: `tutorial-banner`, `landing-hero`, `landing-split`, `tile-grid` with `tile`, `panel`, `latest-release` and `release-changelog`. The banner and the hero pass `replace-title="false"` here, because by default each carries the page's h1 and hides the theme's own title row, which this page's other specs read.

{{< tutorial-banner replace-title="false" title="MARKER_TUTORIAL_BANNER" text="A banner with a call to action and a flow." cta="Read the rebased page" page="rebased" anchor="top" flow="Install::CLI or Helm|Configure|Verify::one command" >}}

{{< tutorial-banner replace-title="false" title="MARKER_TUTORIAL_BANNER_LOGO" art="logo" badge-image="img/test/split-figure.svg" badge-text="Badge" >}}

{{< landing-hero replace-title="false" title="MARKER_LANDING_HERO" ui-nav="Dashboard|Agents|Models" ui-product="Fixture" ui-text="Overview." ui-tiles="Agents::42::42 ready|Models::6" >}}

{{< landing-split figure="fixture/split-figure.html" >}}
MARKER_LANDING_SPLIT text in **Markdown**, with a [link](https://example.com).
{{< /landing-split >}}

{{< landing-split image="img/test/split-figure.svg" alt="Fixture image" >}}
MARKER_LANDING_SPLIT_IMAGE text.
{{< /landing-split >}}

{{< tile-grid cols="2" >}}
  {{< tile title="MARKER_TILE_IMAGE" page="rebased" image="img/test/tile-sample.png" text="A tile with a picture." note="5 minutes" >}}
  {{< tile title="MARKER_TILE_TEXT" page="rebased" text="A tile without one." >}}
{{< /tile-grid >}}

{{% panel title="Panel fixture" id="panel-fixture" %}}
MARKER_PANEL body in **Markdown**.
{{% /panel %}}

{{< latest-release notes="rebased" changelog="rebased" >}}

{{% release-changelog limit="1" %}}

## Lists (3-level ordered and unordered)

### Ordered (3 levels)

A 3-level ordered list — the deepest level carries `MARKER_OL_L3` so tests can assert nesting depth round-trips through goldmark:

1. Ordered level 1 (MARKER_OL_L1).
   1. Ordered level 2 (MARKER_OL_L2).
      1. Ordered level 3 (MARKER_OL_L3).
      2. Ordered level 3, second item.
   2. Ordered level 2, second item.
2. Ordered level 1, second item.

### Unordered (3 levels)

A 3-level unordered list:

- Unordered level 1 (MARKER_UL_L1).
  - Unordered level 2 (MARKER_UL_L2).
    - Unordered level 3 (MARKER_UL_L3).
    - Unordered level 3, second item.
  - Unordered level 2, second item.
- Unordered level 1, second item.

## Multi-block conditional with bullets and code (debug-gateway pattern)

This block exercises the Hugo edge case where blank lines inside a percent-form shortcode can inject extra paragraph wrappers around bullets and code blocks. Tests should confirm the bullets and the code block render as a list and a `<pre>`, not as plain `<p>` paragraphs.

{{% conditional-text include-if="test" %}}
- COND_BULLET_1. First bullet inside a conditional block.
- COND_BULLET_2. Second bullet inside a conditional block.
- COND_BULLET_3. Third bullet inside a conditional block.

```sh
# COND_CODE_INSIDE_CONDITIONAL
kubectl logs -n marker-test deploy/test-fixture
```
{{% /conditional-text %}}

## Nested conditionals (conditional-text wrapping version wrapping link)

Real product docs nest a buildCondition gate around a per-version gate around a link, so the link target differs per product *and* per version. The sentence below — sentinel, prose, and link URL — only renders on v2 with buildCondition `test`.

{{% conditional-text include-if="test" %}}{{% version include-if="v2" %}}MARKER_NESTED_LINK. See the [companion page]({{% link path="rebased" %}}) for the same content rendered through the alternate render path.{{% /version %}}{{% /conditional-text %}}

## OpenAPI rendering

The `openapi` shortcode renders a Swagger UI viewer for a local spec. The sample lives at `assets/test/openapi/sample.yaml` and contains `MARKER_OPENAPI` in the path summary so tests can assert the spec was loaded.

{{< openapi src="test/openapi/sample.yaml" >}}

## Prism syntax highlighting

The `prism` shortcode is the older highlight-with-line-targeting wrapper. It maps to Hugo Chroma the same way fenced blocks do, but uses positional/named args instead of fence attributes.

{{< prism lang="json" line="2,3" >}}
{
  "marker": "MARKER_PRISM",
  "highlighted": true,
  "explanation": "lines 2 and 3 should be highlighted"
}
{{< /prism >}}

## Read file

The `readfile` shortcode pulls an arbitrary file from the project tree. Useful when you need to surface a license, sample config, or generated artifact without copying it into Markdown.

{{< readfile file="static/test/readfile-sample.txt" markdown="false" >}}

## Reuse and snippets

### Inline reuse

Inline reuse: {{< reuse "conrefs/test/snippet.md" >}}

### Two-level reuse depth

Two-level reuse depth — `nested-snippet.md` itself reuses `snippet.md`:

{{< reuse "conrefs/test/nested-snippet.md" >}}

## Reuse images (light and dark variants)

### Light and dark variants in one call

The `reuse-image` shortcode emits both the light and dark variants in one call. The companion `reuse-image-dark` shortcode emits only the dark variant — useful when the light and dark images need to be wrapped in different containers (e.g., side-by-side comparisons).

{{< reuse-image src="img/test/light.svg" srcDark="img/test/dark.svg" alt="MARKER_IMAGE_ALT. A simple themed test image." caption="A test image with a light and dark variant." width="160" >}}

### Legacy pair (lone reuse-image + separate reuse-image-dark)

The pre-`srcDark` authoring pattern: a lone `reuse-image` (no `srcDark`, so it renders in BOTH modes) immediately followed by a separate `reuse-image-dark`. Without a defense this stacks both images in dark mode. The `.reuse-image-nodark:has(+ .toggle-light)` CSS rule hides the both-modes light image when a dark-only sibling immediately follows, so this legacy content renders correctly (one image per mode) with no content migration.

{{< reuse-image src="img/test/light.svg" alt="MARKER_LEGACY_PAIR_LIGHT. Legacy lone light image." caption="Legacy pair: light half." width="160" >}}
{{< reuse-image-dark srcDark="img/test/dark.svg" alt="MARKER_LEGACY_PAIR_DARK. Legacy dark-only sibling." caption="Legacy pair: dark half." width="160" >}}

### Dark variant only

The `reuse-image-dark` variant by itself (renders only when dark mode is active):

{{< reuse-image-dark srcDark="img/test/dark.svg" alt="MARKER_REUSE_IMAGE_DARK. Dark-only variant." caption="Visible only when dark mode is active." width="160" >}}

### Light variant only

The `reuse-image-light` variant by itself (renders only when light mode is active):

{{< reuse-image-light src="img/test/light.svg" alt="MARKER_REUSE_IMAGE_LIGHT. Light-only variant." caption="Visible only when light mode is active." width="160" >}}

### Version-gated image

A version-gated image variant (only renders on v2 after remap) — uses `reuse-image` inside a `version` block:

{{< version include-if="v2" >}}{{< reuse-image src="img/test/light.svg" srcDark="img/test/dark.svg" alt="MARKER_VERSIONED_IMAGE. v2-only image." caption="Visible only on v2." width="160" >}}{{< /version >}}

### Auto version-resolved image

A single bare `src` that resolves per version WITHOUT a `version` split: the page's version slug is spliced into the path (`img/autover.svg` → `img/<version>/autover.svg`) and used when that file exists, else the bare image is used. `img/main/autover.svg` and `img/v2/autover.svg` exist but `img/v1/autover.svg` does not — so the `main` and `v2` pages show their own override while `v1` shares the bare image. Two versions carry an override to prove the splice isn't `main`-specific. This is the "shared until it diverges" model; authors never edit this reference across releases.

{{< reuse-image src="img/autover.svg" alt="MARKER_AUTO_VERSIONED_IMAGE. Auto version-resolved image." caption="Override on main and v2, shared elsewhere." width="160" >}}

### Auto version-resolved image (nested subdir)

Same resolver, but the bare `src` sits in a nested subdir: `img/screens/autover.svg` → `img/screens/<version>/autover.svg`. Pins that the version slug is spliced before the filename (`path.Dir`/`path.Base`), not appended to the whole path. Only `img/screens/main/autover.svg` exists, so `main` shows the override and every other version shares the bare nested image.

{{< reuse-image src="img/screens/autover.svg" alt="MARKER_AUTO_VERSIONED_IMAGE_NESTED. Auto version-resolved nested image." caption="Nested override on main, shared elsewhere." width="160" >}}

### Auto version-resolved image (light-only shortcode)

The `reuse-image-light` shortcode shares the same resolver via its `src`. Uses the same `img/autover.svg` assets (override on `main` and `v2`), so this pins that the standalone light variant is wired to the resolver, not just `reuse-image`.

{{< reuse-image-light src="img/autover.svg" alt="MARKER_AUTO_VERSIONED_IMAGE_LIGHT. Auto version-resolved light-only image." caption="Light-only, override on main and v2." width="160" >}}

### Auto version-resolved image (dark-only shortcode)

The `reuse-image-dark` shortcode shares the same resolver via its `srcDark`. Uses `img/autover-dark.svg` with an override only on `main`, so this pins that the standalone dark variant resolves the `srcDark` slot through the shared resolver.

{{< reuse-image-dark srcDark="img/autover-dark.svg" alt="MARKER_AUTO_VERSIONED_IMAGE_DARK. Auto version-resolved dark-only image." caption="Dark-only, override on main." width="160" >}}

### reuse-image pair form (src + srcDark)

A single `reuse-image` call given BOTH `src` and `srcDark` must gate each variant to its mode: the light image in `.toggle-dark` (shown in light mode) and the dark image in `.toggle-light` (shown in dark mode). This is the PAIR branch of `reuse-image` itself (distinct from the standalone `reuse-image-light` / `reuse-image-dark` shortcodes), and it must NOT regress to the ungated single-image output.

{{< reuse-image src="img/test/light.svg" srcDark="img/test/dark.svg" alt="MARKER_REUSE_IMAGE_PAIR. Two-variant reuse-image, gated per mode." caption="Pair form, gated per mode." width="160" >}}

### Figure inside a conditional-text block (mixed block content)

A build-gated section that mixes a code fence, a bullet, and a `reuse-image` figure inside one `conditional-text` block — the kgateway operations/debug "Debug your gateway setup" shape. `reuse-image` emits raw block HTML (a `div` wrapping a `figure` and `img`); this case pins that it renders as a real `figure` element on the matching build rather than leaking as escaped `&lt;div&gt;` text. The markdown-leaks scan's `escaped-html` rule fails the build if a figure here ever regresses to escaped tags.

{{% conditional-text include-if="test" %}}
Port-forward the proxy admin interface:

```sh
kubectl port-forward deploy/test -n marker-test 19000
```

* [http://localhost:19000/](http://localhost:19000/)

{{< reuse-image src="img/test/light.svg" srcDark="img/test/dark.svg" alt="MARKER_FIGURE_IN_CONDITIONAL. Figure inside a conditional-text block." caption="A figure rendered inside a conditional-text block." width="160" >}}
{{% /conditional-text %}}

## Steps

The Hextra `steps` shortcode wraps an H3-headed sequence in a styled left-border container with CSS-counter step numbers. Tests can assert the `.hextra-steps` wrapper and that each step's heading and body are present.

{{% steps %}}

### MARKER_STEP_1. Install the prerequisites

Pull the latest version pin via reuse: `tag={{< reuse "conrefs/test/value.md" >}}`. The reuse resolves before Chroma runs.

### MARKER_STEP_2. Apply the configuration

Apply a small manifest:

```sh
kubectl apply -f - <<EOF
apiVersion: v1
kind: ConfigMap
metadata:
  name: marker-step-2
data:
  step: "2"
EOF
```

### MARKER_STEP_3. Verify

Confirm the resource exists, then move on.

{{% /steps %}}

## Tables

| Column A | Column B | Column C |
| -------- | -------- | -------- |
| MARKER_TABLE_ROW1A | MARKER_TABLE_ROW1B | row 1 cell C |
| row 2 cell A | row 2 cell B | row 2 cell C |

### Capped table long unbreakable token

Reproduces the agentgateway airgap `kgateway-image-versions.md` pattern: a 3+ column reference table (so render-table tags it `.table-capped`) whose cell holds a long, break-free registry token. On phone-width viewports the `overflow-wrap: anywhere` cap folded the token one character per line (vertical text) instead of letting the wrapper scroll, because `anywhere` drops the cell's intrinsic min-content width to a single glyph. The `@media (max-width: 767px)` rule in docs-theme-extras.css switches capped cells to `overflow-wrap: break-word`, which leaves min-content at the full token, so the column keeps the token's width and the wrapper scrolls. `table-display.spec.ts` probes this at 375px.

| Component | Registry | Repository |
| --- | --- | --- |
| MARKER_TABLE_CAPPED_MOBILE | us-docker.pkg.dev/solo-public/enterprise-agentgateway | agentgateway-enterprise |

### Capped table long unbreakable code token

The capped counterpart of the uncapped code-span table below, and the shape the fixture corpus was missing when the `code` arms were added to `docs-theme-extras.css`: the section above puts its long token in **bare text**, so it exercises the cell rule and never the code rule, and no other capped fixture table carried a backticked token longer than 30 characters (`gatewayParameters.image.digest`, which fits inside the 24rem cap and renders identically under either keyword). That left both `code` arms on capped tables asserting nothing. This is the ordinary Helm-values and CRD shape the cap was written for, with the dotted key backticked the way every generated reference table writes it. Two things have to hold at once here, and they pull against each other: above 767px the unconditional `th code, td code` arm must fold the key so it cannot push the Description column off the right edge, and at or below 767px the capped arm must switch it to `break-word` so the 24rem cap cannot squeeze it into a one-character-per-line vertical strip. `table-display.spec.ts` probes this at 1280px and 375px.

| Field | Type | Description |
| --- | --- | --- |
| `MARKER_TABLE_CAPPED_CODE.collector.containerSecurityContext.allowPrivilegeEscalation` | boolean | Whether the collector container may gain more privileges than its parent process. Leave this disabled unless a sidecar in the same pod needs to escalate, because the setting applies to the whole container and cannot be narrowed to one syscall. |

### Uncapped table long unbreakable code token

The case the two capped fixtures above miss, and the reason the cell-level `overflow-wrap: anywhere` rule went years without doing anything for real content. Both fixtures above put their long token in **bare text**, where the rule on `th, td` applies and the fold works. Every real docs table backticks its field paths instead, and Hextra's prose styling sets `overflow-wrap: break-word` DIRECTLY on inline code in `.content`; a direct declaration beats an inherited one, so the cell rule never reached the code span. A 2-column table gets no `.table-capped` cap either, so the token's min-content width pinned the first column open and squeezed the second to nothing. Measured on the production page for this shape at 1280px: first column 627px, Description 38px, and the Description cell folded to 44 lines. `docs-theme-extras.css` now carries a `th code, td code` arm on both the unconditional fold and the phone-width capped guard. `table-display.spec.ts` probes this at 1280px and 375px.

| Counter | Description |
| --- | --- |
| `MARKER_TABLE_UNCAPPED_CODE.solo.io.http.header_sanitization.responses_sanitized` | The number of responses that had at least one header removed. A response is counted once even when several stages remove headers from it. |

### Uncapped table prose starves key column

The OPPOSITE failure from the table above, on the same uncapped 2-column shape, and the case the `anywhere` keyword cannot fix because it is the case `anywhere` causes. The table above pairs a long token with a short description, so the token pins column 1 open and starves the prose; the guard against that is the cell-level and `code`-level `overflow-wrap: anywhere` fold, which drops column 1's intrinsic min-content width to a single glyph so the auto layout can shrink it.

That fold has no lower bound. Invert the content ratio — a SHORT backticked key against a cell holding a paragraph of prose — and `table-layout: auto` hands the width out by max-content ratio, column 1 collapses all the way to its one-glyph floor, and the key renders as a vertical ribbon one character wide. No `max-width` is involved, which is why the 3-or-more-column `.table-capped` heuristic never fires here and why the "uncapped tables have a floor because nothing caps them" reasoning does not hold: the squeeze comes from the ratio, not from a cap.

Reproduces the production kgateway 2.3.x WAF IP-filtering page, whose cells measure 47/335 and 45/1047 characters. This is the ordinary `Setting | Description` field table that follows a configuration block in every task guide, so the shape is common rather than exotic. Measured here before the fix: 76px/595px at 1280px (11% of the row, 3 characters per line over 22 lines) and 54px/273px at 375px, at one character per line over 42 lines.

Neither `overflow-wrap` keyword can fix it, because the choice is between the two failures: `anywhere` is a ceiling with no floor, `break-word` a floor with no ceiling. The fix is a `min-width` floor on uncapped cells — 8rem, raised to 12rem at 768px and up — which bounds the collapse without touching the fold, so the ceiling the table above depends on survives. A percentage floor measured identical to no rule at all, because a percentage min-width resolves against the table's own width and the auto layout ignores it. `table-display.spec.ts` probes this at 1280px and 375px.

| Setting | Description |
| --- | --- |
| `MARKER_TABLE_UNCAPPED_PROSE.httpSettings.xffNumTrustedHops: 1` | Each proxy hop in the request chain appends an IP address to the `X-Forwarded-For` request header. Because of that, the header can hold multiple IP addresses in a comma-separated list. The gateway proxy uses this header to determine the number of trusted proxies that the request passed through and the value to use for the `REMOTE_ADDR` variable. The setting defines the number of IP addresses that the gateway needs to ignore to find the value for the `REMOTE_ADDR` variable, starting from the right. For example, setting this field to `1` means that the gateway proxy ignores the right-most entry and reads the entry immediately to its left as `REMOTE_ADDR`. The example in this guide assumes that the `X-Forwarded-For` request header contains two IP addresses: the IP address of the client that sent the request, such as your local machine, and the gateway proxy. A value of 1 means that the gateway proxy ignores the gateway proxy IP address and instead uses the client IP address for the `REMOTE_ADDR` variable. |

### Capped table prose description column

The counterpart to the table above, and the reason the mobile rule must not use `white-space: nowrap`. This is the ordinary `Field | Type | Default | Description` reference shape that `.table-capped` is applied to en masse — across kgateway-oss, 25% of capped-table cells exceed 60 characters and the longest runs ~2750. Those Description cells must keep wrapping at phone width; forcing them onto one line turns a routine reference table into a multi-thousand-pixel horizontal scroll. `table-display.spec.ts` asserts at 375px that these cells still wrap and that the table stays within a sane multiple of the viewport.

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| MARKER_TABLE_CAPPED_PROSE | integer | 1 | The number of gateway proxy replicas to deploy. Increase this value to scale the data plane horizontally for higher throughput, or set it to zero to temporarily disable the proxy without deleting the resource. |
| spec.gateway.logLevel | string | info | Controls the verbosity of the proxy log stream. Raising this above info produces a large volume of output and should be reserved for short debugging sessions on a single replica. |

### Capped table header wider than its column

The kagent 1.0.x audit-prompts shape: a first column whose body cells are short backticked values, narrower than the header label. Under `overflow-wrap: anywhere` the label split mid-word (`Runtim` / `e`). `table-display.spec.ts` asserts every header word stays on one line.

| Runtime | Where the content goes | Settings |
| --- | --- | --- |
| `kagent` | The `generate_content` span of each model call, in two attributes. See the section on what a record holds for the attribute names and an example payload. | `otel.captureSensitiveContent` |
| `codex` | The runtime's own spans. | `otel.captureSensitiveContent` |
| `claude` | Prompts and tool details on spans, and assistant replies in the runtime's own log records. With raw API body capture on, the log records also carry the complete provider request and response bodies, which is a fuller record than the spans give you. | `otel.captureSensitiveContent`, `otel.logging.captureRawApiBodies` |
| `byo` | Nowhere. The controller sends this runtime no telemetry configuration. | None |

### Table matrix: network ports in wrap mode

The table matrix below copies production table shapes with varied content lengths per column, so a change to the table CSS or to render-table.html can be judged against all of them at once. `table-matrix.spec.ts` checks the same invariants on every matrix table at 1280px and 375px: no header word splits mid-word, no word in a short cell splits mid-word, and no prose cell renders as a narrow ribbon.

This first shape copies the kagent 1.0.x network architecture page: six columns in the `table` shortcode's wrap mode, an empty first header, five columns of short multi-word cells, and one column of long prose that opens with a bold label and a line break. Before a fix, the Description column measured 39px at 1280px and the table ran 34,000px tall.

{{% table %}}
|   | Port / Protocol | Source | Destination | Network | Description |
|---|-----------------|--------|-------------|---------|-------------|
| 1 | 8080 HTTP | Browser client | `kagent-ui` | Public | **UI entry point**<br> nginx serves the static bundle and proxies API paths to the controller. The Service port and target port are both 8080. |
| 2 | 443 HTTPS | Browser client | Your OIDC identity provider | Public | **Login redirect**<br> Only when `enterprise.oidc.issuer` names an external provider. If the value is empty, the bundled provider in the controller pod serves this flow instead. |
| 3 | 8085 HTTP | `kagent-ui` | `kagent-controller` | Cluster network | **Enterprise API**<br> nginx proxies `/api/`, `/a2a/`, and `/autoauth/` to the controller enterprise listener. This listener is separate from 8083 because the kagent HTTP listener serves a different set of routes. |
| 4 | 5556 HTTP | `controller` container | `idp` container | Pod-local | **Bundled identity provider**<br> Present only while `enterprise.oidc.issuer` is empty. The controller retries discovery ten times at two-second intervals while the container starts. |
{{% /table %}}

### Table matrix: network ports without the shortcode

The same content as the table above with no `table` shortcode, so render-table.html's default 3-or-more-column cap applies instead of wrap mode. The kagent 1.0.x system requirements page carries this shape and measured 38,000px tall at 1280px.

|   | Port / Protocol | Source | Destination | Network | Description |
|---|-----------------|--------|-------------|---------|-------------|
| 1 | 8080 HTTP | Browser client | `kagent-ui` | Public | **UI entry point**<br> nginx serves the static bundle and proxies API paths to the controller. The Service port and target port are both 8080. |
| 2 | 443 HTTPS | Browser client | Your OIDC identity provider | Public | **Login redirect**<br> Only when `enterprise.oidc.issuer` names an external provider. If the value is empty, the bundled provider in the controller pod serves this flow instead. |
| 3 | 8085 HTTP | `kagent-ui` | `kagent-controller` | Cluster network | **Enterprise API**<br> nginx proxies `/api/`, `/a2a/`, and `/autoauth/` to the controller enterprise listener. This listener is separate from 8083 because the kagent HTTP listener serves a different set of routes. |

### Table matrix: generated API reference

The generated CRD reference shape that every product's API reference page uses: a backticked field with an italic type link, a Description that is empty in some rows and a paragraph in others, a Default that is usually empty, and a Validation column of short `Enum` and `MinLength` values. The short Default and Validation cells pin their columns open, and on the kagent API reference the Description column measured 38px at 1280px.

| Field | Description | Default | Validation |
| --- | --- | --- | --- |
| `description` *string* | | | |
| `protocol` *[RemoteMCPServerProtocol](#table-matrix-generated-api-reference)* | Protocol is the transport the controller uses to reach the remote MCP server. Streamable HTTP is the default, and SSE is kept only for servers that predate it. | STREAMABLE_HTTP | Enum: [SSE STREAMABLE_HTTP] <br> |
| `url` *string* | URL is the address of the remote MCP server, including the scheme and the path of the MCP endpoint. The controller does not follow redirects, so the URL must point at the final endpoint. | | MinLength: 1 <br> |
| `headersFrom` *[ValueRef](#table-matrix-generated-api-reference) array* | HeadersFrom lists the headers to send with every request to the server. Each entry reads its value from a Secret or a ConfigMap in the same namespace as the resource, so credentials never appear in the resource itself. | | MaxItems: 32 <br> |
| `timeout` *Duration* | Timeout is how long the controller waits for the server to answer a single request before it gives up and reports the server as unavailable. | 30s | |

### Table matrix: concept table with lists

The agentgateway timeouts overview shape: a short linked name, a prose description, and two columns of bulleted lists whose items are short. Before a fix, the Description column measured 72px at 1280px against 269px for a list column.

| Type of timeout | Description | Configured via | Attach to |
| --- | --- | --- | --- |
| [Request timeout](#table-matrix-concept-table-with-lists) | Request timeouts configure the time the proxy allows for the entire request stream to be received from the client. | <ul><li>HTTPRoute</li><li>EnterpriseAgentgatewayPolicy</li></ul> | <ul><li>HTTPRoute</li><li>HTTPRoute rule</li><li>Gateway listener (AgentgatewayPolicy only)</li></ul> |
| [Idle timeout](#table-matrix-concept-table-with-lists) | An idle timeout is the time when the proxy terminates the connection to a downstream or upstream service if there are no active streams. | <ul><li>EnterpriseAgentgatewayPolicy</li></ul> | <ul><li>Gateway listener</li></ul> |
| [Per-try timeout](#table-matrix-concept-table-with-lists) | Set a shorter timeout for retries than the overall request timeout. | <ul><li>HTTPRoute</li><li>EnterpriseAgentgatewayPolicy</li></ul> | <ul><li>HTTPRoute</li><li>HTTPRoute rule</li><li>Gateway listener (EnterpriseAgentgatewayPolicy only)</li></ul> |

### Table matrix: wide compatibility matrix

The agentgateway compatibility matrix shape: nine columns of short version strings under multi-word headers, some with footnote markers. A table this wide legitimately scrolls sideways at phone width, but the headers must still not split mid-word. Before a fix, `Gateway API Experimental` rendered one or two letters per line.

| Solo Enterprise for agentgateway | Kubernetes* | Gateway API Standard† | Gateway API Experimental† | agentgateway OSS | MCP spec‡ | Istio | Helm | Release date |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 2026.9.0 | 1.32 - 1.36 | 1.4 - 1.6 | 1.6 | Up to this [commit ID](#table-matrix-wide-compatibility-matrix) | 2026-07-28 | 1.26 - 1.28 | 3.18+ | 2026-09-15 |
| 2026.7.1-patch.x | 1.32 - 1.36 | 1.4 - 1.6 | 1.6 | Up to this [commit ID](#table-matrix-wide-compatibility-matrix) | 2026-07-28 | 1.26 - 1.28 | 3.18+ | 2026-08-02 |
| 2.3.x | 1.31 - 1.35 | 1.3 - 1.5 | 1.5 | Up to this [commit ID](#table-matrix-wide-compatibility-matrix) | 2025-06-18 | 1.25 - 1.27 | 3.16+ | 2026-04-20 |

### Table matrix: all short cells

A control shape with every cell 30 characters or fewer, including multi-word values. Nothing here is long enough to need wrapping at 1280px, so the table must fit without scrolling and without splitting any word.

| Metric | Type | Unit | Labels |
| --- | --- | --- | --- |
| `agentgateway_requests_total` | Counter | Requests | route, status code |
| `agentgateway_request_duration` | Histogram | Seconds | route, upstream |
| `agentgateway_tokens_total` | Counter | Tokens | model, token type |

### Table matrix: all prose cells

A control shape with three columns that all hold prose of similar length. No column holds a short pinned value, so the auto layout must share the width roughly evenly and every column must stay readable.

| Option | Behavior | When to use it |
| --- | --- | --- |
| Fail open on errors from the external service and forward the request to the backend. | The proxy forwards the request unchanged when the external processor times out or returns an error, and records the failure in its metrics. | Use this option when availability matters more than the processing, for example a request logger that must never block traffic. |
| Fail closed on errors from the external service and reject the request. | The proxy rejects the request with a 500 status when the external processor times out or returns an error. | Use this option when the processing enforces a policy, for example a redaction step that must run before data reaches the backend. |

### Table matrix: role names beside a verbs column

The kagent 1.0.x security roles shape: a short resource name, three columns of hyphenated role names in code that are either short or just over 30 characters, and a Verbs column of bold labels, a line break, and a short list of verbs. Once short cells could wrap, the role columns took the freed width and the Verbs column became a ribbon that split `Reader` into `Reade` / `r`.

| Resource type | Admin role | Writer role | Reader role | Verbs |
| ------------- | ---------- | ----------- | ----------- | ----- |
| Agent | `agent-admin` | `agent-writer` | `agent-reader` | **Admin** and **writer**: create, delete, get, update. </br>**Reader**: get. |
| AgentInstance | `agent-instance-admin` | `agent-instance-writer` | `agent-instance-reader` | **Admin** and **writer**: create, delete, get, update. </br>**Reader**: get. |
| AgentInstanceAllCreators | `agent-instance-all-creators-admin` | `agent-instance-all-creators-writer` | `agent-instance-all-creators-reader` | **All three roles**: get. |
| Checkpoint | `checkpoint-admin` | `checkpoint-writer` | `checkpoint-reader` | **Admin** and **writer**: delete, get, update. </br>**Reader**: get. No role grants create. |

### Table matrix: icon before a name

The agentgateway LLM providers shape: a first column of an inline icon followed by a provider name, then many centered columns of single symbols. The icon and the name must stay on one line: once short cells could wrap, the space between them put each name under its icon.

| Provider | Chat Completions | Responses | Messages | Embeddings | Realtime | Count Tokens | Rerank |
| -------- | :--------------: | :-------: | :------: | :--------: | :------: | :----------: | :----: |
| <img src="/images/logos/solo-dark.svg" alt="Provider logo" width="20" height="20" style="vertical-align:middle;margin-right:0.4rem;"> Vertex AI | ✅ | ◇ | ✅ | ✅ | - | ✅ | - |
| <img src="/images/logos/solo-dark.svg" alt="Provider logo" width="20" height="20" style="vertical-align:middle;margin-right:0.4rem;"> Amazon Bedrock | ✅ | ✅ | ✅ | ✅ | - | ✅ | - |
| <img src="/images/logos/solo-dark.svg" alt="Provider logo" width="20" height="20" style="vertical-align:middle;margin-right:0.4rem;"> Azure OpenAI | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | - |

### Table matrix: long unbroken value beside prose

A shape with a cell longer than 30 characters that holds no spaces, a URL, beside a prose column. The URL must fold instead of pushing the prose column narrow, and the prose must stay readable.

| Provider | Endpoint | Notes |
| --- | --- | --- |
| Azure OpenAI | `https://my-resource.openai.azure.com/openai/deployments/gpt-4o/chat/completions` | The deployment name is part of the path, so each model deployment needs its own backend. Requests without the `api-version` query parameter are rejected by the service. |
| Vertex AI | `https://us-central1-aiplatform.googleapis.com/v1/projects/my-project/locations/us-central1` | The project and region are part of the path. The proxy appends the model path and the method for each request. |

### Version shortcode wrapping a table row

Reproduces the kgateway k8sgwapi-exp.md pattern: a markdown table where authors try to gate an entire row with a version shortcode. Both forms are broken — the percent form spills the row outside the table as a paragraph, and the angle-bracket form wraps the whole pipe-string in a single `<td>` cell so the cell delimiters never get parsed. Tests pin both failure shapes as fail-pending so a future fix flips them green. A third table below shows the working pattern (per-cell conditionals with pipes outside the shortcode tags).

Percent-form, inline (current behavior: gated row renders as `<p>| ... |</p>` outside the table):

| Feature | Min version |
| --- | --- |
| MARKER_TABLE_VERSION_ROW_BASELINE_FEATURE | 1.0 |
{{% version include-if="v2" %}}| MARKER_TABLE_VERSION_ROW_PERCENT_FEATURE | 2.0 |{{% /version %}}

Percent-form, multi-row (the get_cookie / get_cookie_i shape from kgateway `templating-language.md`: the opener is glued to the END of the preceding baseline row and the closer to the END of the last gated row, so the block wraps MORE than one row across lines. The table-row regex now matches a run of pipe rows, not just a single line, so both gated rows re-flow into the parent table):

| Feature | Min version |
| --- | --- |
| MARKER_TABLE_VERSION_ROW_MULTIROW_BASELINE | 1.0 |{{% version include-if="v2" %}}
| MARKER_TABLE_VERSION_ROW_MULTIROW_FEATURE1 | 2.0 |
| MARKER_TABLE_VERSION_ROW_MULTIROW_FEATURE2 | 2.0 |{{% /version %}}

Angle-bracket form, inline (current behavior: gated row renders inside the table but the whole row is a single `<td>` with literal pipes as text):

| Feature | Min version |
| --- | --- |
| MARKER_TABLE_VERSION_ROW_ANGLE_BASELINE | 1.0 |
{{< version include-if="v2" >}}| MARKER_TABLE_VERSION_ROW_ANGLE_FEATURE | 2.0 |{{< /version >}}

Angle-bracket form with `keepVersion="true"` — covers the case where the version arg needs to propagate into nested reuse calls within the cells. The table-row regex extends past the closing `"` of the include-if value to absorb any extra args before the closing `>}}`:

| Feature | Min version |
| --- | --- |
| MARKER_TABLE_VERSION_ROW_KEEPVERSION_BASELINE | 1.0 |
{{< version include-if="v2" keepVersion="true" >}}| MARKER_TABLE_VERSION_ROW_KEEPVERSION_FEATURE | 2.0 |{{< /version >}}

Per-cell conditional (works today: pipes stay outside the shortcode, version gates only the cell content; on the excluded version the row is still emitted with empty cells, so this isn't a true "conditional row" but it is the only pattern that produces two real `<td>` cells):

| Feature | Min version |
| --- | --- |
| MARKER_TABLE_VERSION_ROW_PERCELL_BASELINE | 1.0 |
| {{< version include-if="v2" >}}MARKER_TABLE_VERSION_ROW_PERCELL_FEATURE{{< /version >}} | {{< version include-if="v2" >}}2.0{{< /version >}} |

### Table shortcode wrap mode

The `table` shortcode with `mode="wrap"`: fills the body width and wraps content, no horizontal scroll. `table-display.spec.ts` targets these sections by heading id.

{{% table mode="wrap" %}}
| Setting | Description |
| ------- | ----------- |
| `timeout` | A fairly long description that should wrap within the body width rather than forcing the table wider than the page or scrolling horizontally. |
{{% /table %}}

### Table shortcode wrap mode with short cells

The real regression shape: four columns, so render-table.html also tags it `.table-capped`, and the first three columns hold cells of 30 characters or fewer, which render-table.html would otherwise stamp with an inline `white-space: nowrap`. Those cells used to hold a min-content floor that pushed the Description column off the right edge. `table-display.spec.ts` asserts zero horizontal overflow here.

{{% table mode="wrap" %}}
| Option | Type | Default Value | Description |
| ------ | ---- | ------------- | ----------- |
| `gateway.image.registryPrefix` | map[string]interface{} | quay.io/solo-io/gloo-envoy | The image registry prefix for the container that runs in the gateway proxy deployment. |
| `gateway.image.pullPolicyName` | map[string]interface{} | quay.io/solo-io/gloo-envoy | Enable the Kubernetes Gateway integration controller for this installation. |
| `gatewayParameters.image.tag` | string | | The image tag for the container that runs in the gateway proxy deployment. |
| `gatewayParameters.image.digest` | string | | The container image's hash digest, for example `sha256:12345...`, consumed when the variant is standard. If the image does not have a distroless variant, this field contains the digest for the standard image variant instead. |
{{% /table %}}

### Table shortcode nowrap mode

The `table` shortcode with `mode="nowrap"`: columns sized to content, no wrapping, wrapper scrolls when wider than the body.

{{% table mode="nowrap" %}}
| Command | Description |
| ------- | ----------- |
| `kubectl get pods -n agentgateway -o wide --show-labels --field-selector=status.phase=Running` | Sized to content, no wrapping. |
| `kubectl get pods` | Short cell. |
{{% /table %}}

### Table shortcode equal mode

The `table` shortcode with `mode="equal"`: `table-layout:fixed` with evenly divided columns.

{{% table mode="equal" %}}
| A | B | C |
| - | - | - |
| short | short | A longer cell whose content wraps inside an equal-width column. |
{{% /table %}}

### Table shortcode default mode

No `mode` argument, so this resolves to the `wrap` default with no build warning.

{{% table %}}
| Setting | Description |
| ------- | ----------- |
| `retries` | Omitted mode resolves to the wrap default. |
{{% /table %}}

### Table shortcode unknown mode

An unrecognized `mode` warns at build time (allowlisted in the fixture config) and falls back to `wrap`.

{{% table mode="bogus" %}}
| Setting | Description |
| ------- | ----------- |
| `unknown` | An unrecognized mode warns and falls back to wrap. |
{{% /table %}}

## Tabs in both shortcode forms

Tabs accept both forms. The outer tabs uses the angle-bracket form and the inner tab uses the percent form so its body renders as markdown.

{{< tabs >}}
{{% tab name="YAML" %}}
MARKER_TAB_YAML. Inside the YAML tab.

```yaml
apiVersion: v1
kind: ConfigMap
metadata:
  name: marker-tab-yaml
data:
  fixture: "MARKER_TAB_YAML"
```
{{% /tab %}}
{{% tab name="Bash" %}}
MARKER_TAB_BASH. Inside the Bash tab.

A reuse inside a code fence resolves to its snippet content before Chroma highlights the block. Real docs use this for version pins, for example `--version=$VERSION`:

```sh
echo "MARKER_TAB_BASH"
# MARKER_REUSE_IN_CODE expanded version follows:
istioctl install --set profile=demo --set tag={{< reuse "conrefs/test/value.md" >}}
```
{{% /tab %}}
{{< /tabs >}}

## Tabs inside tabs

A tabs group nested in a tab panel, reached through `{{</* reuse */>}}` rather than authored on the page — the shape a real "pick your platform, then pick your install method" procedure takes. `fixture/content/en/test/v2/tabs-nested.md` covers nesting directly; this covers it after the conref pipeline has flattened every newline to a `&#10;` entity, which is where a pattern written against `\s*` stops matching. Tests: tests/tabs-nested.spec.ts (the dedicated page) and tests/tab-flatten.spec.ts (the counting invariant, which walks every content page and therefore this one).

{{< tabs >}}
{{% tab name="Kubernetes" %}}
MARKER_REUSE_NESTTABS_OUTER_A. The outer panel's own prose, before the inner group.

{{< tabs >}}
{{% tab name="Helm" %}}
MARKER_REUSE_NESTTABS_INNER_A1. Inner tab one.
{{% /tab %}}
{{% tab name="kubectl" %}}
MARKER_REUSE_NESTTABS_INNER_A2. Inner tab two.
{{% /tab %}}
{{< /tabs >}}

MARKER_REUSE_NESTTABS_OUTER_A_TAIL. The outer panel's own prose, after the inner group.
{{% /tab %}}
{{% tab name="Standalone" %}}
MARKER_REUSE_NESTTABS_OUTER_B. The second outer panel, which has no inner group.
{{% /tab %}}
{{< /tabs >}}

## Tabs in ordered lists

A real-product pattern: a numbered procedure with a tabs block in the middle. Tests assert that the post-tab steps continue from the pre-tab count (3, 4) rather than restarting at 1, and that substep numbering inside a tab is independent.

1. MARKER_NUMBERED_BEFORE_TAB. First step before the tabs.
2. Second step before the tabs.

   {{< tabs >}}
   {{% tab name="Option A" %}}
   1. MARKER_NUMBERED_INSIDE_TAB. Substep inside Option A. The tab body has its own ordered list scope.
   2. Second substep inside Option A.
   {{% /tab %}}
   {{% tab name="Option B" %}}
   1. Substep inside Option B.
   2. Second substep inside Option B.
   {{% /tab %}}
   {{< /tabs >}}

3. MARKER_NUMBERED_AFTER_TAB. Step after the tabs (continues from 2).
4. Final step.

## Tabs in steps

Real product docs sometimes have a tabs block inside a step (e.g., "Apply via kubectl or Helm"). The CSS counter that numbers steps must continue across the tabs block, not restart, so the procedure reads as 1, 2, 3, 4 — not 1, 2 (with embedded 1, 2), 3, 4 visually counted as 1, 2, 3, 4 etc. Tests assert that all four step markers appear in source order inside one `.hextra-steps` wrapper, and that the tab markers from step 2 are nested inside that step (not outside the steps shortcode).

{{% steps %}}

### MARKER_STEPS_TABS_1. First step before the tabs

A normal step with prose only.

### MARKER_STEPS_TABS_2. Step containing a tabs block

This step body has a tabs block in the middle. Both tab panels should render, and the next step should still increment the step counter to 3.

{{< tabs >}}
{{% tab name="Option A" %}}
MARKER_STEPS_TABS_A. Inside the Option A tab body.

```sh
echo "option-a"
```
{{% /tab %}}
{{% tab name="Option B" %}}
MARKER_STEPS_TABS_B. Inside the Option B tab body.

```sh
echo "option-b"
```
{{% /tab %}}
{{< /tabs >}}

### MARKER_STEPS_TABS_3. Step after the tabs

Confirms the step after the tabs is numbered 3, not 1.

### MARKER_STEPS_TABS_4. Final step

Final step in the procedure.

{{% /steps %}}

## Tabs with blank-line code fences

Reproduces the percent-form double-markdownify bug. A percent-form tab shortcode
pre-renders its body through Markdown before `tab.html` runs. If `tabs.html` then calls
`markdownify` on that already-rendered HTML, the CommonMark HTML-block parser (Goldmark)
terminates `<pre>` at blank lines and injects `<p>` tags — breaking code blocks and the
Hextra copy button. The fixture uses a multi-group shell session (blank lines between
command groups) inside a percent-form tab: the exact pattern that broke real product
pages in the ECS integration guide.

{{< tabs >}}
{{% tab name="Shell session" %}}
MARKER_TAB_BLANKFENCE_PROSE. A percent-form tab body containing a code block with blank lines between command groups.

```sh
# MARKER_TAB_BLANKFENCE_BEFORE — first command group
kubectl apply -f manifest.yaml

# MARKER_TAB_BLANKFENCE_AFTER — second group after a blank line
kubectl get pods -n example
```
{{% /tab %}}
{{< /tabs >}}

## Hextra defaults

Several shortcodes ship with Hextra and aren't overridden by the module. The fixture exercises a representative subset so the harness catches regressions when Hextra is upgraded.

### Badge

The `badge` shortcode renders a labeled pill. Real docs use it for status indicators (deprecated, beta, enterprise-only):

{{< badge "MARKER_BADGE" >}}

### Filetree

The `filetree` shortcode is a composite of container, folder, and file. The folder `name` attribute below puts MARKER_FILETREE in the rendered tree, confirming the composite resolves end-to-end:

{{< filetree/container >}}
  {{< filetree/folder name="MARKER_FILETREE" >}}
    {{< filetree/file name="example.md" >}}
  {{< /filetree/folder >}}
{{< /filetree/container >}}

### Include

The `include` shortcode renders another content page's shortcodes inline. Distinct from the module's `reuse` shortcode, which reads from `assets/conrefs/`:

{{% include "hextra-include-target" %}}

## Versioned content

Each block below renders only when the page's section matches the version filter. Sentinels make per-version assertions trivial.

### Single-version include and exclude

{{< version include-if="v1" >}}MARKER_V1_ONLY. This sentence is visible only on v1.{{< /version >}}

{{< version include-if="v2" >}}MARKER_V2_ONLY. This sentence is visible only on v2.{{< /version >}}

{{< version include-if="main" >}}MARKER_MAIN_ONLY. This sentence is visible only on main.{{< /version >}}

{{< version exclude-if="v1" >}}MARKER_NOT_V1. This sentence is visible on every version except v1.{{< /version >}}

### Comma-separated multi-version include

Comma-separated `include-if` lets one block match multiple versions (real docs commonly use forms like `include-if="2.11.x,2.10.x,2.9.x"`):

{{< version include-if="v1,main" >}}MARKER_V1_OR_MAIN. Renders on v1 OR main, not v2.{{< /version >}}

### keepVersion flag (rebase pipeline)

`keepVersion="true"` is consumed by the rebase pipeline — it converts the angle-bracket form to a percent form with the parent version injected, so nested reuse calls inherit the correct version context. Note that `keepVersion` is processed before the OSS-to-enterprise version remap, so the strings inside `include-if` use the enterprise form directly:

{{< version include-if="v1,main" keepVersion="true" >}}MARKER_KEEP_VERSION. Renders on v1 or main; the keepVersion flag preserves the calling version for nested reuse calls when this block is read through the alternate render path.{{< /version >}}

### Multi-block version inside a nested numbered list (ambient-ecs pattern)

Reproduces the bug from solo-io/docs#2480. A version block wraps bullets and fenced code inside a level-2 numbered step, where list-item continuation sits at 6-space source indent. Without the dedent + structural-flatten in `version.html`, the bullets render as a literal `<pre><code>` (CommonMark's "4 spaces = code block" rule biting `RenderString` on the raw indented `.Inner`), and the rendered output's embedded newlines escape the surrounding `<ol>` and break out into the parent flow.

1. Outer step.
   1. Inner step that wraps a version block.
      {{< version include-if="v2" >}}
      * MARKER_VERSION_NESTED_BULLET_1. First bullet inside a version block.
      * MARKER_VERSION_NESTED_BULLET_2. Second bullet.
      * MARKER_VERSION_NESTED_BULLET_3. Third bullet.
      ```sh
      # MARKER_VERSION_NESTED_CODE
      echo "fenced code inside a version block"
      ```
      {{< /version >}}

### Version shortcode INSIDE a fenced code block (yaml comment + key)

Reproduces the ambient-manual-install-multi.md pattern: a version shortcode opens at the end of one yaml line and closes at the end of another, INSIDE a code fence. Without the no-markdown heuristic, RenderString mangles the inner yaml: the leading `#` becomes h1, `"true"` becomes curly quotes, and the rendered HTML appears as literal angle-bracket text inside the highlighted code. With the heuristic, the inner content has no markdown markers and is emitted raw, landing back inside the fence as plain text.

```yaml
env:
  MARKER_VERSION_INFENCE_KEY: "marker-before"{{< version include-if="v2" >}}
  # MARKER_VERSION_INFENCE_COMMENT
  MARKER_VERSION_INFENCE_GATED: "true"{{< /version >}}
  trailing: after-version
```

### Version shortcode INSIDE a fence with yaml placeholders

Reproduces the ambient-multi-link.md pattern: a version shortcode inside a yaml fence wraps lines containing `<placeholder>` angle-bracket tokens. Without a precise HTML-tag regex, the placeholders look like HTML opens and the heuristic falsely routes to RenderString. With the lowercase-name-terminated-by-space/slash/`>` rule, yaml placeholders don't trip the detector.

```yaml
metadata:
  labels:
    network: cluster1{{< version include-if="v2" >}}
    region: "<MARKER_VERSION_INFENCE_PLACEHOLDER_UPPER>"
    zone: "<a_MARKER_VERSION_INFENCE_PLACEHOLDER_LOWER>"{{< /version >}}
  name: marker-version-infence-placeholder
```

### Version shortcode wrap-around fence (prose + fence inside version block)

Reproduces the ambient-multi-ew-gateway.md pattern: a version shortcode opens OUTSIDE a fence, wraps prose plus an entire fenced yaml block, and closes on the same line as the closing backticks. The rendered HTML contains a pre block from Chroma — the flatten step's regex would collapse the per-line span boundaries onto one line and replace every `\` line-continuation with literal closing-span text. The pre flatten-bypass keeps the highlighted output intact.

{{< version include-if="v2" >}}
MARKER_VERSION_WRAPAROUND_BULLET: versioned Helm install — use the chart with the snippet below.

```yaml
function MARKER_VERSION_WRAPAROUND_FN() {
  context=${1:?context}
  cluster=${2:?cluster}
  helm upgrade -i fixture-chart oci://${HELM_REPO}/fixture \
    --version ${IMAGE_TAG} \
    --namespace fixture \
    --kube-context ${context} \
    -f - <<EOF
spec:
  create: true
  cluster: ${cluster}
  # MARKER_VERSION_WRAPAROUND_COMMENT yaml comment inside the fence
  network: ${cluster}
EOF
}
```{{< /version >}}

## Shortcodes in rich markdown contexts

This block matrix exercises the `version` and `conditional-text` shortcodes inside the markdown structures that real product docs nest them in. Each subsection tests a different host context. The version markers are mostly v2-gated; the conditional markers all render under buildCondition `test`. The structural-context spec asserts each marker lands inside the expected container element rather than leaking out into the surrounding flow.

### Inside callouts

A version block inside an alert and a conditional-text block inside a callout — the shortcode bodies must survive the host shortcode's inner-render pass.

{{< alert context="info" >}}Prefix text. {{< version include-if="v2" >}}MARKER_VERSION_IN_CALLOUT. v2-only sentence inside the alert.{{< /version >}}{{< /alert >}}

{{% callout type="warning" %}}Prefix text. {{% conditional-text include-if="test" %}}COND_IN_CALLOUT. Build-gated sentence inside the callout.{{% /conditional-text %}}{{% /callout %}}

### Inside an ordered list

An `alert` and a `callout` as the body of ordered-list items — the same info-alert / warning-callout pair as the "Inside callouts" subsection above, but each shortcode is now a block child of a numbered step. The shortcodes must emit their `.solo-alert` div inside the `<li>` without collapsing the list or escaping the step numbering.

1. First step, with an alert as its body.

   {{< alert context="info" >}}MARKER_ALERT_IN_OL. An alert nested inside an ordered-list item.{{< /alert >}}

2. Second step, with a callout as its body.

   {{% callout type="warning" %}}MARKER_CALLOUT_IN_OL. A callout nested inside an ordered-list item.{{% /callout %}}

### Inside a 3-level unordered list

A version block and a conditional-text block at the deepest (level 3) bullet — the shortcode rendering must not collapse the list nesting or escape the bullet wrappers.

- Outer bullet.
  - Mid bullet.
    - Deep bullet with {{< version include-if="v2" >}}MARKER_VERSION_IN_UL3 v2-only inline content{{< /version >}}.
    - Deep bullet with {{% conditional-text include-if="test" %}}COND_IN_UL3 visible inline content{{% /conditional-text %}}.

### Inside a 3-level ordered list (substep)

A version block and a conditional-text block at a level-3 numbered substep. Real docs use this in "Apply the Helm config" multi-step procedures.

1. Outer step.
   1. Mid substep.
      1. Deepest substep with {{< version include-if="v2" >}}MARKER_VERSION_IN_OL3 v2-only inline content{{< /version >}}.
      1. Deepest substep with {{% conditional-text include-if="test" %}}COND_IN_OL3 visible inline content{{% /conditional-text %}}.

### Inside table cells

Version and conditional-text bodies inside markdown pipe-table cells. The shortcodes must emit their content inline within the `<td>`, not leak out and break the row.

| Column header | Value cell |
| ------------- | ---------- |
| Version-gated row | {{< version include-if="v2" >}}MARKER_VERSION_IN_TABLE_CELL v2-only cell text{{< /version >}} |
| Build-gated row | {{% conditional-text include-if="test" %}}COND_IN_TABLE_CELL visible cell text{{% /conditional-text %}} |

### Inside tab bodies

A version block in one tab and a conditional-text block in another. Tab bodies are processed as markdown via the percent-form tab shortcode, so the inner shortcodes route through the normal render pipeline.

{{< tabs >}}
{{% tab name="Version tab" %}}
{{< version include-if="v2" >}}MARKER_VERSION_IN_TAB. v2-only sentence inside the Version tab body.{{< /version >}}
{{% /tab %}}
{{% tab name="Conditional tab" %}}
{{% conditional-text include-if="test" %}}COND_IN_TAB. Build-gated sentence inside the Conditional tab body.{{% /conditional-text %}}
{{% /tab %}}
{{< /tabs >}}

### Around inline code phrases

Run the {{% version include-if="v2" %}}`MARKER_VERSION_IN_CODEPHRASE`{{% /version %}} command on v2.

Run the {{% conditional-text include-if="test" %}}`COND_IN_CODEPHRASE`{{% /conditional-text %}} command when the build condition matches.

### Around bold text

<!-- A gate must wrap the WHOLE inline construct, never sit inside one. With the
     bold markers on the OUTSIDE and the gate within them, an excluded gate leaves
     the two asterisk pairs adjacent and CommonMark renders four literal asterisks
     — visible on the page. Guarded by tests/gate-inline-form.spec.ts and the
     empty_emphasis pattern in tests/helpers/markdown-leaks.ts.
     NOTE: do not write live shortcode syntax in a comment here. Hugo expands
     shortcodes BEFORE markdown, so they run inside HTML comments too; an
     argument-less one fails the build outright. -->
The setting {{% version include-if="v2" %}}**MARKER_VERSION_IN_BOLD**{{% /version %}} is v2-only.

The setting {{% conditional-text include-if="test" %}}**COND_IN_BOLD**{{% /conditional-text %}} is build-gated.

### Around heading text

Both shortcodes append a fragment to a heading line. On non-matching versions/builds, the heading still renders without the appended fragment.

#### MARKER_VERSION_HEADING_HOST {{% version include-if="v2" %}}MARKER_VERSION_IN_HEADING suffix{{% /version %}} {#marker-version-heading-host}

The H4 above keeps its prefix marker on every page; on v2 it also includes the version suffix.

#### COND_HEADING_HOST {{% conditional-text include-if="test" %}}COND_IN_HEADING suffix{{% /conditional-text %}} {#cond-heading-host}

The H4 above keeps its prefix marker on every page; the suffix only appears when buildCondition matches.

### Multiple sequential version blocks

A common pattern in version-spanning conrefs: one block per release, set in source order, on the same line. Only the matching block fires per page.

Sequence: {{< version include-if="v1" >}}MARKER_VERSION_SEQ_V1 v1 segment.{{< /version >}}{{< version include-if="v2" >}}MARKER_VERSION_SEQ_V2 v2 segment.{{< /version >}}{{< version include-if="main" >}}MARKER_VERSION_SEQ_MAIN main segment.{{< /version >}} (one of these should appear)

### Wrapping a markdown link's destination URL

One version block per URL — each block renders only on its own version page so the anchor's `href` becomes version-specific. The `?v=marker-*` query tag is the per-version signature the test asserts against.

See [MARKER_VERSION_LINK_DEST]({{< version include-if="v1" >}}../rebased/?v=marker-v1{{< /version >}}{{< version include-if="v2" >}}../rebased/?v=marker-v2{{< /version >}}{{< version include-if="main" >}}../rebased/?v=marker-main{{< /version >}}) for the version-specific destination.

Same idea with conditional-text. The URL is build-condition-gated; the include-if branch fires on the `test` build, the exclude-if branch never does.

See [COND_LINK_DEST]({{% conditional-text include-if="test" %}}../rebased/?build=test{{% /conditional-text %}}{{% conditional-text exclude-if="test" %}}../rebased/?build=other{{% /conditional-text %}}) for the build-condition-gated destination.

### Wrapping a markdown link's text

A version block wraps the entire `[text](url)` syntax — the no-markdown heuristic must detect the link-parentheses regex and route through RenderString so the link is parsed as a link, not emitted as raw `[…](…)`.

{{< version include-if="v2" >}}[MARKER_VERSION_LINK_TEXT companion]({{< link path="rebased" >}}){{< /version >}}

A conditional-text block wraps the entire markdown link:

{{% conditional-text include-if="test" %}}[COND_LINK_TEXT companion]({{% link path="rebased" %}}){{% /conditional-text %}}

### Conditional-text INSIDE a fenced code block

Mirror of the inside-fence version patterns, but for conditional-text. A percent-form conditional-text shortcode opens at end of one yaml line and closes inside the fence. If conditional-text routes its inner content through RenderString in inline mode without a no-markdown heuristic, the leading hash on the inner comment line becomes an h1 and the gated string becomes smart-quoted — same pathology version had pre-fix. The reader sees literal escaped h1/p tags inside the highlighted yaml.

```yaml
env:
  key: "marker-before"{{% conditional-text include-if="test" %}}
  # COND_INFENCE_COMMENT
  gated: "true"{{% /conditional-text %}}
  trailing: after-conditional
```

### Conditional-text wrap-around fence

Mirror of `MARKER_VERSION_WRAPAROUND_*`, but for conditional-text. A conditional-text block opens before a yaml fence, wraps prose and the fence, and closes on the same line as the closing backticks. The rendered HTML contains a `<pre>` from Chroma; without a flatten-bypass the per-line span boundaries would collapse and every `\` line-continuation would be replaced with literal `</span>` text.

{{% conditional-text include-if="test" %}}
* **Build-gated Helm install**: use the chart with the snippet below.
  ```yaml
  function COND_WRAPAROUND_FN() {
    context=${1:?context}
    cluster=${2:?cluster}
    helm upgrade -i fixture-chart oci://${HELM_REPO}/fixture \
      --version ${IMAGE_TAG} \
      --namespace fixture \
      --kube-context ${context} \
      -f - <<EOF
  spec:
    cluster: ${cluster}
    network: ${cluster}
  EOF
  }
  ```
{{% /conditional-text %}}

### Shortcode immediately after a closing fence

A version block and a conditional-text block both sit on the line directly after a closing fence, with no blank-line separator. Goldmark requires a blank line to terminate certain block contexts; without one, it could absorb the shortcode body into the preceding fence's content or treat the markers as plain text. The test confirms the markers land in their own paragraph element after the fence closes.

```yaml
key: above the adjacent shortcode tags
```
{{< version include-if="v2" >}}MARKER_FENCE_ADJ_AFTER_V2 v2 sentence immediately after the closing fence.{{< /version >}} {{% conditional-text include-if="test" %}}COND_FENCE_ADJ_AFTER build-gated sentence immediately after the closing fence.{{% /conditional-text %}}

### Shortcode immediately before an opening fence

Mirror of the previous pattern. A version block and a conditional-text block both close on the line directly before an opening fence, no blank-line separator. Same Goldmark fragility, just on the entry side of the fence.

{{< version include-if="v2" >}}MARKER_FENCE_ADJ_BEFORE_V2 v2 sentence immediately before the opening fence.{{< /version >}} {{% conditional-text include-if="test" %}}COND_FENCE_ADJ_BEFORE build-gated sentence immediately before the opening fence.{{% /conditional-text %}}
```yaml
key: below the adjacent shortcode tags
```

### Opening fence on the same line as the opening shortcode tag

A compactness variant of the wrap-around-fence pattern: the opening ```yaml sits directly after the opening shortcode tag on the same line, and the closing ``` sits directly before the closing shortcode tag on the same line. Real docs sometimes write this when an author tries to keep the fence "tight" against its gating shortcode. The heuristic detects the backtick character in `.Inner`, routes to RenderString, and Goldmark interprets the body as a normal fence — both versions of the pattern below render the marker as Chroma-highlighted yaml on the matching version/build, not as literal backtick text.

{{< version include-if="v2" >}}```yaml
key: MARKER_FENCE_SAMELINE_V2
inner: value
```{{< /version >}}

{{% conditional-text include-if="test" %}}```yaml
key: COND_FENCE_SAMELINE
inner: value
```{{% /conditional-text %}}

### Cards whose link attribute is itself a shortcode call

The card shortcode takes a `link` named argument. Hugo treats backtick-quoted shortcode-argument values as literal strings — the inner `{{</* link */>}}` call is not expanded by Hugo's shortcode parser. The card shortcode detects nested shortcode syntax in its `link` parameter and resolves it via `RenderString` before using the result as the `href` value. The test asserts the rendered anchor's `href` matches the version-correct URL the inner `link` shortcode resolves to (for example `/test/v2/rebased/` on v2 pages).

{{< cards >}}
{{% version include-if="v2" %}}{{< card link=`{{< link path="rebased" >}}` title="MARKER_NESTED_ARG_TITLE Nested link in card" subtitle="Card with a nested shortcode call as its link attribute." icon="document" >}}{{% /version %}}
{{% conditional-text include-if="test" %}}{{< card link=`{{< link path="rebased" >}}` title="COND_NESTED_ARG_TITLE Nested link in card" subtitle="Build-gated card with a nested shortcode call as its link attribute." icon="document" >}}{{% /conditional-text %}}
{{< /cards >}}

### Cards whose image attribute uses the asset pipeline

The card shortcode takes an optional `image` named argument. An author can write it three ways, and the rendered `src` must be correct for each. An asset-relative value (with or without a leading `assets/`) has to be resolved through Hugo's asset pipeline so the file is actually published — a bare `assets/img/x.svg` left untouched would render as a page-relative URL and 404. An external `http(s)://` value and a root-absolute `/` value are passed through verbatim. The test asserts the asset-relative cards point at a file that exists in the built output, and that the external and root-absolute cards keep their literal `src`.

{{< cards >}}
{{< card link="../rebased/" title="MARKER_CARD_IMAGE_ASSET Asset-relative with prefix" subtitle="image written as assets/img/test/light.svg; must resolve through the pipeline." image="assets/img/test/light.svg" >}}
{{< card link="../rebased/" title="MARKER_CARD_IMAGE_NOPREFIX Asset-relative no prefix" subtitle="image written as img/test/light.svg; resources.Get is already assets-relative." image="img/test/light.svg" >}}
{{< card link="../rebased/" title="MARKER_CARD_IMAGE_ROOTED Root-absolute static" subtitle="image is a published static path; passed through verbatim." image="/images/logos/logo-oss-test.svg" >}}
{{< card link="../rebased/" title="MARKER_CARD_IMAGE_HTTP External URL" subtitle="image is an absolute external URL; passed through verbatim." image="https://avatars.githubusercontent.com/u/26319377?v=4" >}}
{{< /cards >}}


### Videos from the assets directory

The video shortcode plays a short, silent recording. The first call names only `src` and `title`, so the poster comes from the `.jpg` beside the file, and the `main` version has its own recording at `video/main/demo.mp4`. The second call has no poster file and sets a caption, a width, and `loop`. The third names a path that is not under `assets/`, so it plays from the site's videos base URL. The next two have a dark recording, one under `assets/` and one in the host's index, so each renders a player per theme. The next names a video that is not in the host's index, so it renders no player. The next names a full URL and takes its poster from `assets/`. The last names a `.webm` file by a URL with an uppercase scheme, and passes `loop` without quotes. The test asserts the player markup, that each published file exists, and that the Markdown twin carries a link to the video.

{{< video src="video/demo.mp4" title="MARKER_VIDEO_DEFAULT A short demo recording" >}}

{{< video src="video/noposter.mp4" title="MARKER_VIDEO_NOPOSTER A recording with no poster" caption="MARKER_VIDEO_CAPTION with **bold** text" width="480px" loop="true" >}}

{{< video src="local.mp4" title="MARKER_VIDEO_LOCAL A local recording that hides the hosted one" >}}

{{< video src="hosted/demo.mp4" title="MARKER_VIDEO_HOSTED A recording on the videos host" >}}

{{< video src="video/pair.mp4" title="MARKER_VIDEO_PAIR A recording with a dark version beside it" >}}

{{< video src="hosted/themed.mp4" title="MARKER_VIDEO_HOSTEDPAIR A hosted recording whose dark version is in the index" >}}

{{< video src="hosted/not-recorded.mp4" title="A recording that this site has not made" >}}

{{< video src="https://videos.example.test/elsewhere/demo.mp4" title="MARKER_VIDEO_URL A recording named by its full address" poster="img/test/light.svg" >}}

{{< video src="HTTPS://videos.example.test/elsewhere/clip.webm" title="MARKER_VIDEO_WEBM A recording in another format" loop=true >}}
