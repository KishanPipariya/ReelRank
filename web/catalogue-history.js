import { initialFilmLimit } from './catalogue-pagination.js';
import { entryMetadata, filmDetailUrl } from './film-navigation.js';
import { canonicalSourceLists } from './source-lists.js';
import { parseUrlState, urlForState } from './url-state.js';

// Keeps the address bar and browser history in step with the catalogue view.
export function createCatalogueHistory({ elements, state, getFilmNavigation, updateSearchScopeCount, syncControls, render }) {
  const { searchInput } = elements;
  let searchUrlTimer;
  let searchEntry;

  function updateUrlState({ replace = false, previousPosition } = {}) {
    const query = searchInput.value.trim();
    state.query = query;
    const url = urlForState(window.location.href, {
      filter: state.filter, sort: state.sort, genres: state.genres, genreMode: state.genreMode, directors: state.directors,
      sourceLists: state.sourceLists, sourceListMode: state.sourceListMode, country: state.country, language: state.language, decade: state.decade, runtime: state.runtime, view: state.view,
    }, query);
    searchInput.dataset.queryMissingFromUrl = String(Boolean(query && !url.searchParams.has('q')));
    const urlFacets = parseUrlState(url.search);
    const repeatedFacetsDiffer = ['genres', 'directors', 'sourceLists'].some((key) =>
      JSON.stringify(urlFacets[key]) !== JSON.stringify(state[key]));
    const singleFacetsDiffer = ['filter', 'country', 'language', 'runtime', 'view', 'sourceListMode', 'genreMode'].some((key) =>
      urlFacets[key] !== state[key]);
    const decadeDiffers = JSON.stringify(urlFacets.decade) !== JSON.stringify(state.decade);
    searchInput.dataset.filtersMissingFromUrl = String(repeatedFacetsDiffer || singleFacetsDiffer || decadeDiffers || urlFacets.sort !== state.sort);
    updateSearchScopeCount(Number(searchInput.dataset.searchScopeCount) || 0);
    if (url.href === window.location.href) return;
    const method = replace ? 'replaceState' : 'pushState';
    if (method === 'pushState') getFilmNavigation()?.rememberPosition(previousPosition);
    const prior = window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
    window.history[method]({ ...prior, reelrank: { ...(prior.reelrank || {}), visibleLimit: state.visibleLimit, resultWindowStart: state.resultWindowStart, scrollY: window.scrollY } }, '', url);
  }

  function currentFilmDetailUrl(film) {
    return filmDetailUrl(urlForState(window.location.href, state, searchInput.value.trim()).href, film);
  }

  function queueSearchUrlUpdate() {
    window.clearTimeout(searchUrlTimer);
    searchUrlTimer = window.setTimeout(() => updateUrlState({ replace: true }), 500);
  }

  function beginSearchEdit() {
    if (state.searchEditing) return;
    state.searchEditing = true;
    searchEntry = {
      url: window.location.href,
      query: new URL(window.location.href).searchParams.get('q') || '',
      sort: state.sort,
      metadata: entryMetadata(window.history.state, state.visibleLimit, window.scrollY, state.resultWindowStart),
    };
  }

  function commitSearchEdit() {
    window.clearTimeout(searchUrlTimer);
    if (!state.searchEditing) return;
    updateUrlState({ replace: true });
    if (searchEntry) {
      const finalUrl = window.location.href;
      const finalState = window.history.state;
      window.history.replaceState(searchEntry.metadata, '', searchEntry.url);
      if (finalUrl !== searchEntry.url && (searchInput.value.trim() !== searchEntry.query || state.sort !== searchEntry.sort)) {
        window.history.pushState(finalState, '', finalUrl);
      }
      searchEntry = null;
    }
    state.searchEditing = false;
  }

  function restoreUrlState() {
    window.clearTimeout(searchUrlTimer);
    state.searchEditing = false;
    searchEntry = null;
    Object.assign(state, parseUrlState(window.location.search));
    searchInput.value = state.query;
    state.sourceLists = canonicalSourceLists(state.sourceLists);
    const entry = window.history.state?.reelrank;
    state.visibleLimit = Number.isSafeInteger(entry?.visibleLimit) ? Math.max(initialFilmLimit, entry.visibleLimit) : initialFilmLimit;
    state.resultWindowStart = Number.isSafeInteger(entry?.resultWindowStart) && entry.resultWindowStart >= 0 ? entry.resultWindowStart : 0;
    syncControls();
    const rendered = render();
    if (Number.isFinite(entry?.scrollY)) requestAnimationFrame(() => window.scrollTo({ top: entry.scrollY, behavior: 'instant' }));
    return rendered;
  }

  function cancelPendingSearchUpdate() {
    window.clearTimeout(searchUrlTimer);
  }

  return {
    updateUrlState,
    currentFilmDetailUrl,
    queueSearchUrlUpdate,
    beginSearchEdit,
    commitSearchEdit,
    restoreUrlState,
    cancelPendingSearchUpdate,
  };
}
