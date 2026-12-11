// FlexSearch data plane — SHADOWS Hextra v0.13's assets/js/flexsearch.js.
//
// Same contract as upstream: builds the indexes, runs queries, and publishes
// `window.hextraSearch = { preload, search }`. The UI is Hextra's own
// search-dialog.js, which calls only those two functions and renders the page
// groups `search()` returns:
//   [{ id, route, title, breadcrumbs: [string], matches: [{ id, route, title, content }] }]
// Keep that shape and the API when syncing with Hextra on module bumps.
//
// What this file adds over upstream, all for multi-version sites:
//   1. One search-data file per version tree (utils/search-data-by-version.html),
//      downloading only the trees a reader can list from the current page.
//   2. On a versioned page, results from the current version only. A button
//      after the last result ("See results in other versions (N)") adds the
//      other versions the dropdown shows, after the current ones, with the
//      version prepended to their breadcrumbs.
//   3. One section search per query, bucketed by page, with a high limit.
//      Upstream runs one search per page narrowed by a tag, under FlexSearch's
//      default limit of 100 applied across the WHOLE index, which returned no
//      results for common terms ("mcp", "the", "gateway") on agentgateway.dev.
//   4. Current-version pages ranked before the `maxPageResults` cap (default
//      50, upstream 20), from a candidate pool 20x larger.
//   5. Index built when the page goes idle (unless Data Saver is on or
//      `params.search.flexsearch.preload = false`), in 40 ms slices.
//   6. A 100 ms debounce and a "Loading search…" line while the index builds.

// Render the search data as JSON, one file per version tree (see
// utils/search-data-by-version.html). Unversioned routes go in
// `<lang>.search-data.unversioned.json` under the key "_".
// {{ $searchDataURLs := dict }}
// {{ range $key, $entries := partial "utils/search-data-by-version.html" . }}
//   {{ $name := printf "%s.search-data.%s.json" site.Language.Lang (cond (eq $key "_") "unversioned" $key) }}
//   {{ $file := resources.FromString $name ($entries | jsonify) }}
//   {{ if hugo.IsProduction }}{{ $file = $file | minify | fingerprint }}{{ end }}
//   {{ $searchDataURLs = merge $searchDataURLs (dict $key $file.RelPermalink) }}
// {{ end }}
// {{ $loadingSearch := (T "searchLoading") | default "Loading search…" }}
// `default` would turn an explicit `preload = false` back into true.
// {{ $preload := ne site.Params.search.flexsearch.preload false }}

// Versions visible in the version dropdown, keyed by URL SEGMENT.
//
// Two things this has to get right, both of which it got wrong before:
//
//   1. Collect every version from site.Params.versions. A version that belongs
//      to only some sections says so in its own `sections` field (CHANGELOG
//      [0.2.2]); there is no second per-section list to forget.
//   2. Key on `linkVersion`, not `version`. `getVersionFromURL` reads the URL
//      path segment, so the set has to hold segments. Where the two differ the
//      entry can never match and its results are dropped. Live example:
//      gloo-mesh-enterprise and gloo-mesh-gateway declare version
//      "2.14.x"/"2.13.x" with linkVersion "main"/"latest".
// {{ $verEntries := site.Params.versions | default slice }}
// {{ $visibleVersions := slice }}
// {{ range $verEntries }}{{ $label := .dropdown | default .version }}{{ if ne (trim $label " ") "" }}{{ $visibleVersions = $visibleVersions | append (.linkVersion | default .version) }}{{ end }}{{ end }}
// The version dropdown's label for each URL segment, for the scope line
// ("Searching 1.8 (latest)"). A version hidden from the dropdown (blank label)
// shows its `version` instead.
// {{ $versionLabels := dict }}
// {{ range $verEntries }}{{ $label := trim (.dropdown | default .version) " " }}{{ if not $label }}{{ $label = .version }}{{ end }}{{ $versionLabels = merge $versionLabels (dict (.linkVersion | default .version) $label) }}{{ end }}
// {{ $searchScope := (T "searchScope") | default "Searching" }}
// {{ $otherVersions := (T "searchOtherVersions") | default "See results in other versions" }}
// {{ $onlyVersion := (T "searchOnlyVersion") | default "Show only %s" }}
// {{ $allVersions := (T "searchAllVersions") | default "All versions" }}

(function () {
  // Version key ("_" for unversioned) -> URL of that tree's search data.
  const searchDataURLs = JSON.parse('{{ $searchDataURLs | jsonify }}');
  const loadingText = '{{ $loadingSearch | safeHTML }}';
  // Version URL segments whose dropdown label is non-empty/non-whitespace. An
  // EMPTY set disables the filter (see isListable), so a collection bug here
  // fails open and is invisible without a test.
  const visibleVersions = new Set(JSON.parse('{{ $visibleVersions | uniq | jsonify }}'));

  const SEARCH_DEBOUNCE_MS = 100;
  const MAX_CRUMBS = 3;

  let pageIndex;
  let sectionIndex;
  let pageId = 0;
  // Whether the reader asked for other versions' results (the button at the
  // end of the list), and how many other-version pages the last search found.
  let showOtherVersions = false;
  let lastOtherCount = 0;
  let lastOtherCapped = false;

  /**
   * Extracts the version segment from a path: the first segment that is
   * `main`, `latest`, `next`, or starts with `N.N`. "" when there is none.
   * Works regardless of path prefix ("/agentgateway/2.3.x/" or "/2.3.x/").
   * utils/search-data-by-version.html splits the index with the same rule.
   */
  function getVersionFromURL(pathname) {
    const parts = pathname.split('/').filter((p) => p !== '');
    for (const part of parts) {
      if (/^\d+\.\d+/.test(part) || /^(main|latest|next)$/.test(part)) return part;
    }
    return '';
  }

  const currentVersion = getVersionFromURL(window.location.pathname);

  /**
   * Whether search() can ever list a page of version `v` to a reader on a page
   * of version `current`. The index build and the result split both call this,
   * so a tree skipped at load time is exactly one that search() would drop.
   *   - On an unversioned page (blog, landing), every version is listed.
   *   - On a versioned page: the current version, plus the dropdown's versions.
   *     Unversioned pages are not listed there.
   *   - An empty visibleVersions set disables the filter.
   */
  function isListable(v, current) {
    if (!current || v === current) return true;
    return visibleVersions.size === 0 || visibleVersions.has(v);
  }

  // Resolves once the trees a reader needs FIRST are indexed: the current
  // version on a versioned page, every tree on an unversioned one. Shared, so
  // every caller waits on the same build instead of searching a half-filled
  // index. A failed build clears the cache, so the next call retries.
  let indexPromise = null;
  let indexBuilt = false;
  function preloadIndex() {
    if (indexPromise) return indexPromise;
    const wrapped = buildIndex().then(() => {
      indexBuilt = true;
    }, (err) => {
      if (indexPromise === wrapped) indexPromise = null;
      pageIndex = undefined;
      sectionIndex = undefined;
      pageId = 0;
      throw err;
    });
    indexPromise = wrapped;
    return indexPromise;
  }

  async function buildIndex() {
    const tokenize = '{{- site.Params.search.flexsearch.tokenize | default  "forward" -}}';

    // https://github.com/TryGhost/Ghost/pull/21148
    const regex = new RegExp(
      `[\u{4E00}-\u{9FFF}\u{3040}-\u{309F}\u{30A0}-\u{30FF}\u{AC00}-\u{D7A3}\u{3400}-\u{4DBF}\u{20000}-\u{2A6DF}\u{2A700}-\u{2B73F}\u{2B740}-\u{2B81F}\u{2B820}-\u{2CEAF}\u{2CEB0}-\u{2EBEF}\u{30000}-\u{3134F}\u{31350}-\u{323AF}\u{2EBF0}-\u{2EE5F}\u{F900}-\u{FAFF}\u{2F800}-\u{2FA1F}]|[0-9A-Za-zа-яÀ-ſЀ-ӿ؀-ۿঀ-৿Ḁ-ỿ֐-׿]+`,
      'mug'
    );
    const encode = (str) => { return ('' + str).toLowerCase().match(regex) ?? []; };

    pageIndex = new FlexSearch.Document({
      tokenize,
      encode,
      cache: 100,
      document: {
        id: 'id',
        store: ['title', 'breadcrumbs', 'version'],
        index: 'content'
      }
    });

    sectionIndex = new FlexSearch.Document({
      tokenize,
      encode,
      cache: 100,
      document: {
        id: 'id',
        // pageId is stored, not tagged: search() buckets one search's hits by
        // it, and nothing searches by tag.
        store: ['title', 'content', 'url', 'display', 'pageId'],
        index: 'content'
      }
    });

    // Download only the trees search() could list from this page, one file
    // per tree. On the docs hub, agentgateway's six trees came to 18 MB in one
    // file, while a `latest` page can list three of them. The current tree
    // loads first and search is usable as soon as it is in. The other listable
    // trees load after it, in the background. On an unversioned page every
    // tree is listable and all of them load before search is ready.
    const keyOf = (v) => v || '_';
    const listable = Object.keys(searchDataURLs)
      .filter((key) => isListable(key === '_' ? '' : key, currentVersion));
    const first = currentVersion
      ? listable.filter((key) => key === keyOf(currentVersion))
      : listable;
    // In dropdown order, so the versions a reader most likely wants arrive
    // first on a slow link.
    const dropdownOrder = [...visibleVersions];
    const rank = (key) => {
      const i = dropdownOrder.indexOf(key);
      return i === -1 ? dropdownOrder.length : i;
    };
    const later = listable.filter((key) => !first.includes(key)).sort((a, b) => rank(a) - rank(b));

    for (const data of await Promise.all(first.map(fetchTree))) {
      await addTree(data);
    }

    if (later.length) {
      loadLaterTrees(later).catch((err) => console.error('Search index for other versions failed to load:', err));
    }
  }

  async function fetchTree(key) {
    const url = searchDataURLs[key];
    const resp = await fetch(url);
    if (!resp.ok) throw new Error(`${url}: HTTP ${resp.status}`);
    return resp.json();
  }

  // Loaded one at a time, in the order given, re-running an open search after
  // each so other versions fill in without another keystroke.
  async function loadLaterTrees(keys) {
    for (const key of keys) {
      await addTree(await fetchTree(key));
      refreshOpenResults();
    }
  }

  // The dialog runs its search on the input's `input` event, so firing one
  // re-renders the open results through the dialog's own code path.
  function refreshOpenResults() {
    const dialog = document.getElementById('hextra-search-dialog');
    if (!dialog || !dialog.open) return;
    const input = dialog.querySelector('.hextra-search-input');
    if (!input || !input.value.trim()) return;
    input.dispatchEvent(new Event('input'));
  }

  // Hand the main thread back between chunks so typing, scrolling, and the
  // caret stay responsive while a large index builds.
  const yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

  async function addTree(data) {
    let sliceStart = performance.now();
    for (const route in data) {
      if (performance.now() - sliceStart > 40) {
        await yieldToMain();
        sliceStart = performance.now();
      }
      let pageContent = '';
      ++pageId;
      // `crumb` is built at build time against the whole index, since a parent
      // route can sit in another tree's file. It ends with the page's own
      // title, which the dialog shows separately, so that part is dropped.
      const crumbParts = (data[route].crumb || '').split(' > ').map((s) => s.trim()).filter(Boolean);
      const breadcrumbs = crumbParts.slice(0, -1);

      for (const heading in data[route].data) {
        const separator = heading.indexOf('#');
        const hash = separator === -1 ? heading : heading.slice(0, separator);
        const text = separator === -1 ? '' : heading.slice(separator + 1);
        const url = hash ? `${route}#${hash}` : route;
        const title = text || data[route].title;

        const content = data[route].data[heading] || '';
        const paragraphs = content.split('\n').filter(Boolean);

        sectionIndex.add({
          id: url,
          url,
          title,
          pageId: `page_${pageId}`,
          content: title,
          ...(paragraphs[0] && { display: paragraphs[0] })
        });

        for (let i = 0; i < paragraphs.length; i++) {
          sectionIndex.add({
            id: `${url}_${i}`,
            url,
            title,
            pageId: `page_${pageId}`,
            content: paragraphs[i]
          });
        }

        pageContent += ` ${title} ${content}`;
      }

      pageIndex.add({
        id: pageId,
        title: data[route].title,
        breadcrumbs,
        version: getVersionFromURL(route),
        content: pageContent
      });
    }
  }

  /**
   * Run the query and return page groups in the shape search-dialog.js renders.
   * @param {string} query
   */
  function performSearch(query) {
    const maxPageResults = parseInt('{{- site.Params.search.flexsearch.maxPageResults | default 50 -}}', 10);
    const maxSectionResults = parseInt('{{- site.Params.search.flexsearch.maxSectionResults | default 10 -}}', 10);

    // Rank current-version pages ahead of other versions BEFORE the cap. When
    // several version trees hold the same pages, the top `maxPageResults` hits
    // are otherwise whichever copies FlexSearch met first, and the current
    // version's pages never make the cut.
    // Other versions get their own cap, so the "other versions" button can say
    // how many there are even when the current version fills the list.
    const candidates = pageIndex.search(query, { limit: maxPageResults * 20, enrich: true, suggest: true })[0]?.result || [];
    const otherCandidates = currentVersion
      ? candidates.filter((r) => r.doc.version !== currentVersion && isListable(r.doc.version, currentVersion))
      : [];
    lastOtherCapped = otherCandidates.length > maxPageResults;
    const pageResults = currentVersion
      ? candidates.filter((r) => r.doc.version === currentVersion).slice(0, maxPageResults)
          .concat(otherCandidates.slice(0, maxPageResults))
      : candidates.slice(0, maxPageResults);

    // One section search for the whole query, bucketed by page, rather than
    // one search per page narrowed by the pageId tag. `limit` must be high
    // either way: FlexSearch applies it across the WHOLE index before a tag
    // narrows it. Run per page, that high limit cost up to `maxPageResults`
    // full searches per keystroke (about 4 s of main thread on
    // agentgateway.dev for "how to configure the gateway").
    const wanted = new Set(pageResults.map((r) => `page_${r.id}`));
    const sectionsByPage = new Map();
    const sectionHits = sectionIndex.search(query, { limit: 100000, enrich: true, suggest: true })[0]?.result || [];
    for (const hit of sectionHits) {
      const key = hit.doc.pageId;
      if (!wanted.has(key)) continue;
      if (!sectionsByPage.has(key)) sectionsByPage.set(key, []);
      sectionsByPage.get(key).push(hit);
    }

    const groups = [];
    const pageTitleMatches = {};

    for (let i = 0; i < pageResults.length; i++) {
      const result = pageResults[i];
      pageTitleMatches[i] = 0;

      const sectionResults = sectionsByPage.get(`page_${result.id}`) || [];
      const occurred = {};
      const version = result.doc.version || '';
      const isOther = Boolean(currentVersion) && version !== currentVersion;
      // Only the last MAX_CRUMBS levels, with no marker for the cut ones (an
      // ellipsis took up room and told the reader nothing). Multi-section,
      // multi-version sites have 5-6 levels ("Docs > Agentgateway on
      // Kubernetes > Version 1.8.x > Documentation > ..."), which squeezed
      // every level onto two lines in the dialog's one-row breadcrumb, and
      // the levels nearest the page are the ones that tell results apart.
      const fullCrumbs = result.doc.breadcrumbs || [];
      const breadcrumbs = fullCrumbs.slice(-MAX_CRUMBS);
      // Other-version results say which version they are from, first, unless
      // a level that is still shown already names it ("Kgateway 2.1.x",
      // "Version 1.7.x", "Main (in dev)"), which read as the version twice.
      const names = [version, versionLabels[version]].filter(Boolean).map((s) => s.toLowerCase());
      const named = breadcrumbs.some((c) => names.some((n) => c.toLowerCase().includes(n)));
      const group = {
        _page_rk: i,
        _other: isOther,
        route: '',
        title: result.doc.title,
        breadcrumbs: isOther && version && !named ? [version, ...breadcrumbs] : breadcrumbs,
        matches: []
      };

      const nResults = Math.min(sectionResults.length, maxSectionResults);
      for (let j = 0; j < nResults; j++) {
        const { doc } = sectionResults[j];
        if (doc.display !== undefined) pageTitleMatches[i]++;
        const { url, title } = doc;
        const content = doc.display || doc.content;

        // One row per section heading, with its best-matching paragraph.
        // Every paragraph is indexed on its own, so keying on url + content
        // (as upstream does) listed the same heading once per matching
        // paragraph ("Supported Annotations" four times in a row).
        if (occurred[url]) continue;
        occurred[url] = true;
        if (!group.route) group.route = url.split('#')[0];
        group.matches.push({ route: url, title, content });
      }

      if (group.matches.length) groups.push(group);
    }

    // On a versioned page, other versions stay out of the list until the
    // reader asks for them with the button at the end of the results.
    lastOtherCount = groups.filter((g) => g._other).length;
    const shown = showOtherVersions ? groups : groups.filter((g) => !g._other);

    let optionId = 0;
    return shown
      .sort((a, b) => {
        // Current version first, then upstream's order: pages whose headings
        // matched the query, then FlexSearch's page rank.
        if (a._other !== b._other) return a._other ? 1 : -1;
        if (pageTitleMatches[a._page_rk] !== pageTitleMatches[b._page_rk]) {
          return pageTitleMatches[b._page_rk] - pageTitleMatches[a._page_rk];
        }
        return a._page_rk - b._page_rk;
      })
      .map((res) => ({
        id: `hextra-search-opt-${optionId++}`,
        route: res.route,
        title: res.title,
        breadcrumbs: res.breadcrumbs,
        matches: res.matches.map((match) => ({
          id: `hextra-search-opt-${optionId++}`,
          route: match.route,
          title: match.title,
          content: match.content
        }))
      }));
  }

  // "Loading search…" line, shown under the input while the first trees are
  // still being indexed. An empty dialog with no feedback read as search being
  // broken on large sites. Hextra's dialog has no loading state of its own.
  function loadingLine(show) {
    const dialog = document.getElementById('hextra-search-dialog');
    if (!dialog) return;
    let line = dialog.querySelector('.hextra-search-loading');
    if (!line && show) {
      line = document.createElement('div');
      line.className = 'hextra-search-loading';
      line.textContent = loadingText;
      const viewport = dialog.querySelector('[data-search-viewport]');
      if (viewport) viewport.before(line);
      else dialog.querySelector('.hextra-search')?.appendChild(line);
    }
    if (line) line.hidden = !show;
  }

  // Scope line under the input: which version (and, when a site script sets
  // one, which section) the results come from. Results from the current
  // version are listed first, so a reader on an older version should not have
  // to guess which version a result belongs to. Hidden when there is nothing
  // to say (an unversioned page with no section set).
  const versionLabels = JSON.parse('{{ $versionLabels | jsonify }}');
  const scopeText = '{{ $searchScope | safeHTML }}';
  const scope = { section: '', version: currentVersion ? (versionLabels[currentVersion] || currentVersion) : '' };
  function renderScope() {
    const dialog = document.getElementById('hextra-search-dialog');
    if (!dialog) return;
    let line = dialog.querySelector('.hextra-search-scope');
    if (!line) {
      line = document.createElement('div');
      line.className = 'hextra-search-scope';
      const lead = document.createElement('span');
      lead.className = 'hextra-search-scope-lead';
      lead.textContent = scopeText;
      line.appendChild(lead);
      for (const key of ['section', 'version']) {
        const chip = document.createElement('span');
        chip.className = 'hextra-search-scope-chip';
        chip.dataset.scope = key;
        line.appendChild(chip);
      }
      const wrapper = dialog.querySelector('.hextra-search-input-wrapper');
      if (wrapper) wrapper.after(line);
      else dialog.querySelector('.hextra-search')?.prepend(line);
    }
    for (const key of ['section', 'version']) {
      const chip = line.querySelector(`[data-scope="${key}"]`);
      chip.textContent = key === 'version' && scope.version && showOtherVersions ? allVersionsText : scope[key];
      chip.hidden = !scope[key];
    }
    line.hidden = !scope.section && !scope.version;
  }

  // "See results in other versions (N)": a button after the last result on a
  // versioned page, shown only when other versions have matches. Readers expect
  // search to stay in the version they are reading, as the scope line says, so
  // other versions are opt-in. Pressed, it lists them after the current
  // version (each names its version first in the breadcrumb) and turns into
  // "Show only <version>". The choice lasts until the page changes.
  // Hextra rebuilds the list on every search, so an observer puts the button
  // back after each render. It is not a role="option" row, so the arrow keys
  // and Enter skip it.
  const otherVersionsText = '{{ $otherVersions | safeHTML }}';
  const onlyVersionText = '{{ $onlyVersion | safeHTML }}';
  const allVersionsText = '{{ $allVersions | safeHTML }}';
  function renderVersionSwitch() {
    const dialog = document.getElementById('hextra-search-dialog');
    const list = dialog && dialog.querySelector('.hextra-search-results');
    if (!list) return;
    const input = dialog.querySelector('.hextra-search-input');
    let row = list.querySelector('.hextra-search-version-switch');
    if (!currentVersion || !input || !input.value.trim() || !lastOtherCount) {
      if (row) row.remove();
      return;
    }
    if (!row) {
      row = document.createElement('li');
      row.className = 'hextra-search-version-switch';
      row.setAttribute('role', 'presentation');
      const button = document.createElement('button');
      button.type = 'button';
      button.addEventListener('click', () => {
        showOtherVersions = !showOtherVersions;
        renderScope();
        refreshOpenResults();
        // The button is at the end of the list: show the new results from the
        // top, and give focus back to the box so typing and Enter still work.
        const scroller = list.closest('[data-search-viewport]') || list.parentElement;
        if (scroller) scroller.scrollTop = 0;
        list.scrollTop = 0;
        input.focus({ preventScroll: true });
      });
      row.appendChild(button);
      list.appendChild(row);
    }
    const label = showOtherVersions
      ? onlyVersionText.replace('%s', scope.version)
      : `${otherVersionsText} (${lastOtherCount}${lastOtherCapped ? '+' : ''})`;
    const button = row.firstChild;
    if (button.textContent !== label) button.textContent = label;
    button.setAttribute('aria-pressed', showOtherVersions ? 'true' : 'false');
  }
  function watchResults() {
    const list = document.querySelector('#hextra-search-dialog .hextra-search-results');
    if (!list || !currentVersion) return;
    new MutationObserver(renderVersionSwitch).observe(list, { childList: true });
  }

  function initDialogExtras() {
    renderScope();
    watchResults();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initDialogExtras, { once: true });
  else initDialogExtras();

  let searchSeq = 0;
  async function search(query) {
    // Debounce: calls closer together than SEARCH_DEBOUNCE_MS do the work
    // once, for the last of them. Earlier calls return nothing; the dialog
    // drops their results anyway, because the input has moved on.
    const seq = ++searchSeq;
    await new Promise((resolve) => setTimeout(resolve, SEARCH_DEBOUNCE_MS));
    if (seq !== searchSeq) return [];

    if (!indexBuilt) loadingLine(true);
    try {
      await preloadIndex();
    } finally {
      loadingLine(false);
    }
    // Also after the dialog renders these results: with no current-version
    // matches it shows its empty state, and clearing an already-empty list
    // fires no mutation for the observer to catch.
    setTimeout(renderVersionSwitch, 0);
    return performSearch(query);
  }

  // Build the index once the page is idle, so it is usually ready by the time
  // a reader opens search. On the docs hub the agentgateway index took about
  // 3.5 s to first results when it waited for focus, which read as search
  // being broken. Skipped when the reader asked the browser to save data;
  // opening the dialog still loads it then.
  // {{ if $preload }}
  (function schedulePreload() {
    if (navigator.connection && navigator.connection.saveData) return;
    const start = () => preloadIndex().catch((err) => console.error('Search index failed to load:', err));
    const whenIdle = () => {
      if ('requestIdleCallback' in window) {
        requestIdleCallback(start, { timeout: 3000 });
      } else {
        setTimeout(start, 1000);
      }
    };
    if (document.readyState === 'complete') {
      whenIdle();
    } else {
      window.addEventListener('load', whenIdle, { once: true });
    }
  })();
  // {{ end }}

  window.hextraSearch = {
    preload: preloadIndex,
    search,
  };

  // For site scripts that narrow results by section (agentgateway's
  // search-section-priority.js): name the section in the scope line.
  window.extrasSearchScope = {
    setSection(label) {
      scope.section = label || '';
      renderScope();
    },
  };
})();
