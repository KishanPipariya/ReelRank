import { initialFilmLimit } from './catalogue-pagination.js';
import { bindWideRails } from './wide-rails.js';
import { createBackToFilters } from './back-to-filters.js';
import { createCatalogueActions } from './catalogue-actions.js';
import { createCatalogueControls } from './catalogue-controls.js';
import { createCatalogueHistory } from './catalogue-history.js';
import { createCatalogueQuery } from './catalogue-query.js';
import { createCatalogueRenderer } from './catalogue-render.js';
import { createCatalogueStore } from './catalogue-store.js';
import { languageLabel } from './catalogue-text.js';
import { collectElements } from './dom-elements.js';
import { createFacetOptions } from './facet-options.js';
import { createDirectorFilter } from './director-filter.js';
import { createFilmDetail } from './film-detail.js';
import { createFilmFragments } from './film-fragments.js';
import { createFilterControls } from './filter-controls.js';
import { bindFilterDisclosures } from './filter-disclosures.js';
import { bindKeyboardShortcuts } from './keyboard-shortcuts.js';
import { createLocalPreferences } from './local-preferences.js';
import { createMobileFilterDialog } from './mobile-filter-dialog.js';
import { createModalScrollLock } from './modal-dialogs.js';
import { bindPageChrome } from './page-chrome.js';
import { createPosterChoices } from './poster-choices.js';
import { createProgrammeControls } from './programme-controls.js';
import { bindSavedViewControls } from './saved-views.js';
import { bindSearchInput, createSearchScope } from './search-controls.js';
import { createSnapshotLoader } from './snapshot-loader.js';
import { createSnapshotView } from './snapshot-view.js';
import { createSourceListLabels } from './source-lists.js';
import { parseUrlState } from './url-state.js';

const elements = collectElements();
bindPageChrome({ elements });
bindWideRails({
  filters: elements.catalogFilters,
  searchInput: elements.searchInput,
  clearFilters: () => catalogueControls.resetCatalogView({ focusSearch: false }),
});

const store = createCatalogueStore();
const preferences = createLocalPreferences();
const readPreferences = preferences.read;
let invalidatePreferencesUndo = () => {};
const savePreferences = (patch) => {
  const saved = preferences.save(patch);
  if (saved) invalidatePreferencesUndo();
  return saved;
};
const replacePreferences = preferences.replace;
const storedPreferences = readPreferences();
const urlParamsAtStart = new URLSearchParams(window.location.search);
const urlHasState = ['q', 'filter', 'sort', 'genre', 'genre-match', 'director', 'list', 'list-match', 'country', 'language', 'decade', 'runtime', 'view'].some((key) => urlParamsAtStart.has(key));
const state = {
  ...parseUrlState(window.location.search),
  ...(!urlHasState && ['posters', 'ledger'].includes(storedPreferences.view) ? { view: storedPreferences.view } : {}),
  visibleLimit: initialFilmLimit,
  resultWindowStart: 0,
  searchEditing: false,
};

// Several modules need each other. These helpers look up the finished module when they run.
function render(options) {
  directorFilter.update();
  return renderer.render(options);
}
function getFilmNavigation() {
  return filmDetail.filmNavigation;
}
function syncControls() {
  filterControls.syncControls();
  facetOptions.updateCountryIndexVisibility();
  facetOptions.updateLanguageIndexVisibility();
  facetOptions.updateDecadeIndexVisibility();
  facetOptions.updateGenreOptionVisibility();
  facetOptions.updateSourceListOptionVisibility();
}

const { lockModalScroll, unlockModalScroll } = createModalScrollLock();
const sourceLabels = createSourceListLabels();
const searchScope = createSearchScope({ elements });
const catalogueHistory = createCatalogueHistory({
  elements, state, getFilmNavigation, updateSearchScopeCount: searchScope.update, syncControls, render,
});
const catalogueActions = createCatalogueActions({
  elements, state, sourceLabels, catalogueHistory, savePreferences, syncControls, render,
});
const directorFilter = createDirectorFilter({
  state, store, searchInput: elements.searchInput, toggleDirector: catalogueActions.toggleDirector,
  countDirectors: (...args) => catalogueQuery.countDirectors(...args),
});
const catalogueQuery = createCatalogueQuery({ elements, state, store, sourceLabels });
const facetOptions = createFacetOptions({
  elements,
  state,
  store,
  sourceLabels,
  createCatalogueFacetCounter: catalogueQuery.createCatalogueFacetCounter,
  actions: catalogueActions,
  syncControls,
  updateUrlState: catalogueHistory.updateUrlState,
});
const filterControls = createFilterControls({
  state,
  sources: () => store.availableSourceLists,
  elements,
  actions: {
    clearQuery: catalogueActions.clearQuery,
    toggleGenre: catalogueActions.toggleGenre,
    toggleDirector: catalogueActions.toggleDirector,
    toggleSourceList: catalogueActions.toggleSourceList,
    setWatchFilter: catalogueActions.setWatchFilter,
    setCountry: catalogueActions.setCountry,
    setLanguage: catalogueActions.setLanguage,
    languageLabel,
    setDecade: catalogueActions.setDecade,
    setRuntime: catalogueActions.setRuntime,
    setCountryIndexExpanded: facetOptions.setCountryIndexExpanded,
    setLanguageIndexExpanded: facetOptions.setLanguageIndexExpanded,
  },
});

const fragments = createFilmFragments({
  state,
  store,
  sourceLabels,
  toggleGenre: catalogueActions.toggleGenre,
  toggleDirector: catalogueActions.toggleDirector,
  toggleCountry: catalogueActions.toggleCountry,
  focusCollectionTitleAfterFilter: catalogueActions.focusCollectionTitleAfterFilter,
  openFilmDetails: (film, options) => filmDetail.openFilmDetails(film, options),
  getFilmDetailUrl: catalogueHistory.currentFilmDetailUrl,
});
const programmeControls = createProgrammeControls({ elements, state, store, catalogueQuery });
const backToFilters = createBackToFilters({
  elements, state, store,
  openMobileFilters: () => {
    elements.catalogFilters.open = true;
    mobileFilterDialog.open();
  },
});
const mobileFilterDialog = createMobileFilterDialog({
  elements, state, lockModalScroll, unlockModalScroll, render, resetCatalogView: () => catalogueControls.resetCatalogView(),
});
const renderer = createCatalogueRenderer({
  elements,
  state,
  selectionActions: catalogueActions,
  store,
  catalogueQuery,
  facetOptions,
  filterControls,
  mobileFilterDialog,
  backToFilters,
  updateProgrammeShare: programmeControls.updateProgrammeShare,
  searchScope,
  fragments,
  getFilmViews: () => filmDetail.filmViews,
  getFilmDetailUrl: catalogueHistory.currentFilmDetailUrl,
  openFilmDetails: (film, options) => filmDetail.openFilmDetails(film, options),
  restoreFilmFromUrl: () => filmDetail.restoreFilmFromUrl(),
});
const posterChoices = createPosterChoices({
  state,
  store,
  readPreferences,
  savePreferences,
  getFilmViews: () => filmDetail.filmViews,
  syncControls,
  updateUrlState: catalogueHistory.updateUrlState,
  render,
});
const filmDetail = createFilmDetail({
  elements, state, store, fragments, actions: catalogueActions, posterChoices, catalogueHistory,
  lockModalScroll, unlockModalScroll,
  revealFilm: async (film) => {
    const index = store.currentMatchingFilms.indexOf(film);
    if (index < 0) return false;
    if (index < state.resultWindowStart || index >= state.resultWindowStart + state.visibleLimit) {
      state.resultWindowStart = Math.floor(index / initialFilmLimit) * initialFilmLimit;
      state.visibleLimit = initialFilmLimit;
      await render();
    }
    return true;
  },
});
const catalogueControls = createCatalogueControls({
  elements, state, actions: catalogueActions, catalogueHistory, facetOptions, render, getFilmNavigation, mobileFilterDialog,
});
const snapshotView = createSnapshotView({
  elements, store, readPreferences, searchScope, catalogueQuery, facetOptions, renderer,
});
const snapshotLoader = createSnapshotLoader({ elements, store, snapshotView });

renderer.bind();
mobileFilterDialog.bind();
invalidatePreferencesUndo = bindSavedViewControls({
  readPreferences,
  savePreferences,
  replacePreferences,
  clearPreferences: preferences.clear,
  readUndo: preferences.readUndo,
  saveUndo: preferences.saveUndo,
  clearUndo: preferences.clearUndo,
  captureSavedView: catalogueActions.captureSavedView,
  applySavedView: catalogueActions.applySavedView,
  getViewWithoutUrlOverride: catalogueActions.getViewWithoutUrlOverride,
  applyLocalPreferences: posterChoices.applyLocalPreferences,
});
snapshotView.bind();
bindFilterDisclosures({ elements, mobileFilterDialog, facetOptions, render });
catalogueControls.bind();
const searchControls = bindSearchInput({ elements, state, catalogueHistory, render });
facetOptions.bind();
programmeControls.bind();
filmDetail.bind();
backToFilters.bind();
bindKeyboardShortcuts({ elements, state, actions: catalogueActions, catalogueHistory, mobileFilterDialog, searchControls });
snapshotLoader.bind();

elements.searchInput.value = state.query;
syncControls();
snapshotLoader.loadSnapshot();
