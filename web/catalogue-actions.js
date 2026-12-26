import { decadeSelection, decadeValues } from './decade-selection.js';
import { initialFilmLimit } from './catalogue-pagination.js';
import { canonicalLanguageCode } from './language-label.js';
import { canonicalSourceLists } from './source-lists.js';

// Changes the catalogue view state, then refreshes the controls, the URL, and the results.
export function createCatalogueActions({ elements, state, sourceLabels, catalogueHistory, savePreferences, syncControls, render }) {
  const { searchInput } = elements;

  function commitCatalogueChange({ resetVisible = true } = {}) {
    const previousPosition = { visibleLimit: state.visibleLimit, resultWindowStart: state.resultWindowStart };
    if (resetVisible) {
      state.visibleLimit = initialFilmLimit;
      state.resultWindowStart = 0;
    }
    syncControls();
    catalogueHistory.updateUrlState({ previousPosition });
    render();
  }

  function toggleGenre(genre) {
    state.genres = state.genres.includes(genre)
      ? state.genres.filter((selected) => selected !== genre)
      : [...state.genres, genre].sort((left, right) => left.localeCompare(right));
    commitCatalogueChange();
  }

  function toggleSourceList(url) {
    state.sourceLists = state.sourceLists.includes(url)
      ? state.sourceLists.filter((selected) => selected !== url)
      : [...state.sourceLists, url].sort(sourceLabels.compareSourceListUrls);
    commitCatalogueChange();
  }

  function setSourceListMode(mode) {
    state.sourceListMode = mode === 'all' ? 'all' : 'any';
    commitCatalogueChange();
  }

  function focusCollectionTitleAfterFilter() {
    const collectionTitle = document.querySelector('#collection-title');
    collectionTitle.focus({ preventScroll: true });
    collectionTitle.scrollIntoView({ behavior: 'auto', block: 'start' });
  }

  function toggleDirector(director, { keepFocus = false } = {}) {
    state.directors = state.directors.includes(director)
      ? state.directors.filter((selected) => selected !== director)
      : [...state.directors, director].sort((left, right) => left.localeCompare(right));
    commitCatalogueChange();
    if (!keepFocus) focusCollectionTitleAfterFilter();
  }

  function setCountry(country) {
    state.country = country;
    commitCatalogueChange();
  }

  function setWatchFilter(filter) {
    catalogueHistory.cancelPendingSearchUpdate();
    state.filter = ['all', 'watched', 'unwatched'].includes(filter) ? filter : 'all';
    commitCatalogueChange();
  }

  function setLanguage(language) {
    state.language = canonicalLanguageCode(language);
    commitCatalogueChange();
  }

  function toggleLanguage(language) {
    setLanguage(state.language === language ? '' : language);
  }

  function toggleCountry(country) {
    setCountry(state.country === country ? '' : country);
    focusCollectionTitleAfterFilter();
  }

  function setDecade(decade) {
    state.decade = decadeSelection(decade);
    commitCatalogueChange();
  }

  function toggleDecade(decade) {
    const values = decadeValues(state.decade);
    const year = Number(decade);
    setDecade(decade === '' ? [] : values.includes(year) ? values.filter((value) => value !== year) : [...values, year]);
  }

  function setGenreMode(mode) {
    state.genreMode = mode === 'any' ? 'any' : 'all';
    commitCatalogueChange();
  }

  function setRuntime(runtime) {
    state.runtime = runtime;
    commitCatalogueChange();
  }

  function setView(view) {
    const nextView = view === 'ledger' ? 'ledger' : 'posters';
    if (state.view === nextView) return;
    state.view = nextView;
    savePreferences({ view: state.view });
    commitCatalogueChange({ resetVisible: false });
  }

  function captureSavedView() {
    return {
      query: searchInput.value.trim(), filter: state.filter, sort: state.sort,
      genres: [...state.genres], genreMode: state.genreMode, directors: [...state.directors], sourceLists: [...state.sourceLists], sourceListMode: state.sourceListMode,
      country: state.country, language: state.language, decade: state.decade,
      runtime: state.runtime, view: state.view,
    };
  }

  function applySavedView(view) {
    Object.assign(state, view, { sourceLists: canonicalSourceLists(view.sourceLists) });
    searchInput.value = state.query || '';
    commitCatalogueChange();
  }

  function getViewWithoutUrlOverride() {
    if (!new URLSearchParams(window.location.search).has('view')) return state.view;
  }

  function clearQuery({ focus = true } = {}) {
    catalogueHistory.beginSearchEdit();
    searchInput.value = '';
    if (state.sort === 'relevance') state.sort = 'rank';
    state.visibleLimit = initialFilmLimit;
    state.resultWindowStart = 0;
    catalogueHistory.commitSearchEdit();
    render();
    if (focus) searchInput.focus();
  }

  return {
    commitCatalogueChange,
    toggleGenre,
    toggleSourceList,
    setSourceListMode,
    toggleDirector,
    setCountry,
    setWatchFilter,
    setLanguage,
    toggleLanguage,
    toggleCountry,
    setDecade,
    toggleDecade,
    setGenreMode,
    setRuntime,
    setView,
    captureSavedView,
    applySavedView,
    getViewWithoutUrlOverride,
    focusCollectionTitleAfterFilter,
    clearQuery,
  };
}
