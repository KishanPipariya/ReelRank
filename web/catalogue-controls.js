import { initialFilmLimit, filmBatchSize } from './catalogue-pagination.js';
// Binds the catalogue controls that change the view: watch filters, sorting, clear buttons, and more.
export function createCatalogueControls({ elements, state, actions, catalogueHistory, facetOptions, render, getFilmNavigation, mobileFilterDialog }) {
  const {
    clearQueryButton, emptyClearQuery, emptyClearFilters, emptyEditGenres, posterDisplayButton,
    ledgerDisplayButton, searchInput, loadMoreButton, sortSelect, decadeOptions, runtimeOptions, genreFilter,
    genreSearchInput, clearGenresButton, sourceListSearch, clearSourceListsButton,
    catalogFilters, catalogFilterDialog, mobileFilterCloseButton, clearSearchStateButton
  } = elements;

  function resetCatalogView({ clearQueryText = false, focusSearch = true } = {}) {
    catalogueHistory.commitSearchEdit();
    catalogueHistory.cancelPendingSearchUpdate();
    genreSearchInput.value = '';
    sourceListSearch.value = '';
    const directorSearch = document.querySelector('#director-filter-search');
    directorSearch.value = '';
    directorSearch.dispatchEvent(new Event('input', { bubbles: true }));
    facetOptions.setCountryIndexExpanded(false);
    facetOptions.setLanguageIndexExpanded(false);
    facetOptions.setDecadeIndexExpanded(false);
    facetOptions.updateSourceListOptionVisibility();
    facetOptions.updateGenreOptionVisibility();
    if (clearQueryText) {
      state.searchEditing = false;
      searchInput.value = '';
      if (state.sort === 'relevance') state.sort = 'rank';
    }
    state.filter = 'all';
    state.genres = [];
    state.directors = [];
    state.sourceLists = [];
    state.sourceListMode = 'any';
    state.country = '';
    state.language = '';
    state.decade = '';
    state.genreMode = 'all';
    state.runtime = '';
    actions.commitCatalogueChange();
    if (focusSearch) {
      if (catalogFilterDialog.open) mobileFilterCloseButton.focus({ preventScroll: true });
      else searchInput.focus();
    }
  }

  function bind() {
    document.querySelector('#genre-match').addEventListener('change', (event) => actions.setGenreMode(event.target.value));
    document.querySelector('#source-list-match').addEventListener('change', (event) => {
      actions.setSourceListMode(event.target.value);
    });
    document.querySelectorAll('.filter-button').forEach((button) => {
      button.addEventListener('click', () => {
        actions.setWatchFilter(button.dataset.filter);
      });
    });
    clearQueryButton.addEventListener('click', actions.clearQuery);
    emptyClearQuery.addEventListener('click', actions.clearQuery);
    emptyClearFilters.addEventListener('click', () => resetCatalogView());
    document.querySelector('#empty-watch-switch').addEventListener('click', (event) => {
      actions.setWatchFilter(event.currentTarget.dataset.filter);
      document.querySelector('#catalogue-results').focus();
    });
    emptyEditGenres.addEventListener('click', (event) => {
      event.stopPropagation();
      catalogFilters.open = true;
      mobileFilterDialog.open();
      genreFilter.open = true;
      genreFilter.scrollIntoView({ block: 'center' });
      genreSearchInput.focus({ preventScroll: true });
    });
    sortSelect.addEventListener('change', () => {
      catalogueHistory.cancelPendingSearchUpdate();
      const previousPosition = { visibleLimit: state.visibleLimit, resultWindowStart: state.resultWindowStart };
      state.sort = sortSelect.value;
      state.visibleLimit = initialFilmLimit;
      state.resultWindowStart = 0;
      catalogueHistory.updateUrlState({ previousPosition });
      render();
    });
    clearSearchStateButton.addEventListener('click', () => resetCatalogView({ clearQueryText: true }));
    clearGenresButton.addEventListener('click', (event) => {
      const shouldRestoreFocus = event.detail === 0 && document.activeElement === clearGenresButton;
      state.genres = [];
      actions.commitCatalogueChange();
      if (shouldRestoreFocus) genreSearchInput.focus({ preventScroll: true });
    });
    clearSourceListsButton.addEventListener('click', (event) => {
      const shouldRestoreFocus = event.detail === 0 && document.activeElement === clearSourceListsButton;
      state.sourceLists = [];
      actions.commitCatalogueChange();
      if (shouldRestoreFocus) sourceListSearch.focus({ preventScroll: true });
    });
    posterDisplayButton.addEventListener('click', () => actions.setView('posters'));
    ledgerDisplayButton.addEventListener('click', () => actions.setView('ledger'));
    decadeOptions.addEventListener('click', (event) => {
      const button = event.target.closest('[data-decade]');
      if (button) actions.toggleDecade(button.dataset.decade);
    });
    runtimeOptions.addEventListener('click', (event) => {
      const button = event.target.closest('[data-runtime]');
      if (button) actions.setRuntime(button.dataset.runtime);
    });
    document.querySelector('#return-first-results').addEventListener('click', async () => {
      state.resultWindowStart = 0;
      state.visibleLimit = initialFilmLimit;
      getFilmNavigation().rememberPosition();
      await render();
      const results = document.querySelector('#catalogue-results');
      results.focus({ preventScroll: true });
      results.scrollIntoView({ block: 'start' });
    });
    loadMoreButton.addEventListener('click', async (event) => {
      const keyboardActivation = event.detail === 0;
      const loadMoreHadFocus = document.activeElement === loadMoreButton;
      state.visibleLimit += filmBatchSize;
      getFilmNavigation().rememberPosition();
      const firstNewFilmTarget = await render({ appendResults: true });
      const focusWasNotMoved = document.activeElement === loadMoreButton || document.activeElement === document.body;
      if (keyboardActivation && loadMoreHadFocus && focusWasNotMoved && firstNewFilmTarget?.isConnected) firstNewFilmTarget.focus();
    });
  }

  return { resetCatalogView, bind };
}
