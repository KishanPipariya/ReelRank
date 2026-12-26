import { decadeDescription } from './decade-selection.js';
import { filmBatchSize } from './catalogue-pagination.js';
import { updateWideRails } from './wide-rails.js';
import { bestRelevanceFilmInChunks, filmYearFor, relevanceScore, sortFilmsByRelevanceInChunks, sortFilmsInChunks } from './catalog.js';
import { languageNameFor, programmeHeadingFor, programmeNoteFor } from './catalogue-text.js';
import { createDirectorFilmography } from './director-filmography.js';
import { cardFor as createFilmCard, updateFilmCard } from './film-components.js';
import { makeLink } from './film-fragments.js';
import { safeUrl } from './safe-url.js';
import { sourceListLabel } from './source-list-label.js';

// Renders the catalogue: matches, sort order, results, counts, and status messages.
export function createCatalogueRenderer({
  elements, state, store, catalogueQuery, facetOptions, filterControls, mobileFilterDialog, backToFilters,
  updateProgrammeShare, searchScope, fragments, getFilmViews, getFilmDetailUrl, openFilmDetails, restoreFilmFromUrl, selectionActions,
}) {
  const {
    clearQueryButton, emptyResultActions, emptyClearQuery, emptyClearFilters, emptyEditGenres, selectionEnd,
    grid, filmLedgerView, filmLedgerRows, topBilled, topBilledFeature, topBilledGrid, statusMessage,
    statusMessageCopy, programmeNote, programmeNoteCopy, searchInput, searchResultPreview,
    searchResultPreviewFilm, searchResultPreviewCount, loadMoreButton, sortSelect, catalogFilters,
    catalogFilterDialog, matchingFilmsCount, topBilledEyebrow, topBilledTitle, clearSearchStateButton
  } = elements;
  const {
    directorCreditFor, countryRuntimeMetaFor, scoreMeterFor, genreChipFor, filmDetailButtonFor, filmAppearanceCountFor,
  } = fragments;
  const largeCatalogueThreshold = 5000;
  let catalogueRenderRequest = 0;
  let renderedCatalogue = null;
  let searchPreviewFilm = null;
  let lastSearchPreview = null;
  let currentLargeMatch = null;
  let currentLargeFacetKey = '';
  let currentLargeSortedFilms = [];
  let currentLargeSortedKey = '';
  let snapshotFilmRestorePending = false;

  const directorFilmography = createDirectorFilmography({
    container: document.querySelector('#director-filmography'),
    compareByTitle: (left, right) => catalogueQuery.compareFilms(left, right, 'title'),
    openFilm: openFilmDetails,
  });

  function updateWatchFilterCounts({ watchedCount, unwatchedCount }) {
    document.querySelector('#unwatched-tab-count').textContent = unwatchedCount.toLocaleString('en-US');
    document.querySelector('#watched-tab-count').textContent = watchedCount.toLocaleString('en-US');
    document.querySelector('#all-tab-count').textContent = (watchedCount + unwatchedCount).toLocaleString('en-US');
  }

  function cardFor(film, index) {
    let card = store.filmCardByFilm.get(film);
    if (!card) {
      card = createFilmCard(film, index, {
        rankByFilm: store.rankByFilm, state, safeUrl, makeLink, directorCreditFor, countryRuntimeMetaFor,
        scoreMeterFor, genreChipFor, filmDetailButtonFor, filmAppearanceCountFor,
        getFilmDetailUrl,
        openFilmDetails,
      });
      store.filmCardByFilm.set(film, card);
    }
    updateFilmCard(card, film, index, state, store.rankByFilm.get(film) + 1, store.currentHighestScore, getFilmDetailUrl, genreChipFor);
    return card;
  }

  function posterGridItemsFor(shownFilms, { previousYear = null, startIndex = 0 } = {}) {
    const items = [];
    const groupByYear = state.sort === 'year-newest' || state.sort === 'year-oldest';
    shownFilms.forEach((film, offset) => {
      const year = filmYearFor(film) || 'Year unknown';
      if (groupByYear && year !== previousYear) {
        const divider = document.createElement('h3');
        divider.className = 'film-year-divider';
        const label = document.createElement('span');
        label.textContent = 'Release year';
        const value = document.createElement('strong');
        value.textContent = year;
        divider.append(label, value);
        items.push(divider);
        previousYear = year;
      }
      const card = cardFor(film, startIndex + offset);
      items.push(card);
    });
    return items;
  }

  function renderCatalogueResults(shown, highlighted, appendResults) {
    const key = JSON.stringify([catalogueQuery.largeCatalogueMatchKey(searchInput.value.trim()), state.sort, state.view]);
    const previous = renderedCatalogue;
    let firstNewFilmTarget = null;
    const append = appendResults && previous?.catalogue === store.films && previous.key === key
      && previous.shown.length > 0 && previous.shown.length < shown.length
      && previous.shown.every((film, index) => film === shown[index]);
    if (append) {
      const start = previous.shown.length;
      const next = shown.slice(start);
      const previousYear = filmYearFor(shown[start - 1]) || 'Year unknown';
      if (state.view === 'ledger') {
        const nextRows = getFilmViews().ledgerRowsFor(next, previousYear);
        filmLedgerRows.append(...nextRows);
        firstNewFilmTarget = nextRows
          .find((row) => row.querySelector('.film-detail-trigger'))
          ?.querySelector('.film-detail-trigger') || null;
      } else {
        const nextItems = posterGridItemsFor(next, {
          previousYear,
          startIndex: start - highlighted.length,
        });
        grid.append(...nextItems);
        firstNewFilmTarget = nextItems
          .find((item) => item.classList.contains('film-card'))
          ?.querySelector('.film-detail-trigger') || null;
      }
    } else if (state.view === 'ledger') {
      filmLedgerRows.replaceChildren(...getFilmViews().ledgerRowsFor(shown));
    } else {
      if (state.sort === 'rank') {
        topBilledFeature.replaceChildren(...(highlighted.length ? [getFilmViews().featuredFilmFor(highlighted[0])] : []));
        topBilledGrid.replaceChildren(...highlighted.slice(1).map((film, index) => cardFor(film, index)));
      }
      grid.replaceChildren(...posterGridItemsFor(shown.slice(highlighted.length)));
    }
    renderedCatalogue = { catalogue: store.films, key, shown };
    return firstNewFilmTarget;
  }

  function applyFacetCounts(counts) {
    facetOptions.updateFacetOptionCounts(counts);
    facetOptions.updateLanguageOptionCounts(counts.languages);
  }

  async function render({ sortGenresOnOpen = false, appendResults = false } = {}) {
    const requestId = ++catalogueRenderRequest;
    const isCurrentRequest = () => requestId === catalogueRenderRequest;
    if (catalogFilterDialog.open) mobileFilterDialog.setCountPending();
    updateProgrammeShare();
    const query = searchInput.value.trim().toLocaleLowerCase();
    document.querySelector('#collection').classList.toggle('has-search-query', Boolean(query));
    searchResultPreview.hidden = true;
    searchPreviewFilm = null;
    const largeCatalogue = store.films.length > largeCatalogueThreshold;
    const relevanceOption = sortSelect.querySelector('option[value="relevance"]');
    if (relevanceOption) relevanceOption.disabled = !query;
    sortSelect.value = state.sort;
    clearQueryButton.hidden = !query;
    filterControls.renderActiveViewFilters();
    let selection;
    let sortKey = '';
    if (largeCatalogue) {
      const matchKey = catalogueQuery.largeCatalogueMatchKey(query);
      sortKey = JSON.stringify([matchKey, state.sort]);
      const needsLargeFacetCounts = catalogFilters.open && currentLargeFacetKey !== matchKey;
      document.querySelector('.catalogue-results').setAttribute('aria-busy', 'true');
      if (catalogFilters.open) facetOptions.setFilterCountsUpdating(needsLargeFacetCounts);
      if (matchKey === currentLargeMatch?.key) {
        selection = currentLargeMatch.selection;
      } else {
        matchingFilmsCount.textContent = `Searching ${store.films.length.toLocaleString('en-US')} films…`;
        document.querySelector('#results-announcement').textContent = `Searching ${store.films.length.toLocaleString('en-US')} films.`;
        selection = await catalogueQuery.findLargeCatalogueMatches(query, isCurrentRequest);
        if (!selection || requestId !== catalogueRenderRequest) return;
        currentLargeMatch = { key: matchKey, selection };
        updateWatchFilterCounts(selection);
      }
      if (catalogFilters.open && currentLargeFacetKey !== matchKey) {
        if (!await catalogueQuery.updateLargeFacetCounts(query, isCurrentRequest, applyFacetCounts) || requestId !== catalogueRenderRequest) return;
        currentLargeFacetKey = matchKey;
      }
      if (sortGenresOnOpen) facetOptions.sortGenreOptionsByCurrentCount();
      if (needsLargeFacetCounts) facetOptions.setFilterCountsUpdating(false);
      document.querySelector('.catalogue-results').removeAttribute('aria-busy');
    } else {
      const { counts, addFilm } = catalogueQuery.createCatalogueFacetCounter(query);
      store.films.forEach(addFilm);
      facetOptions.renderLanguageOptions(counts.languages);
      const collector = catalogueQuery.createCatalogueSelectionFor(query);
      store.films.forEach(collector.addFilm);
      selection = collector.selection;
      updateWatchFilterCounts(selection);
      facetOptions.updateFacetOptionCounts(counts);
      if (sortGenresOnOpen) facetOptions.sortGenreOptionsByCurrentCount();
    }
    let { matching } = selection;
    if (largeCatalogue && sortKey === currentLargeSortedKey) matching = currentLargeSortedFilms;
    else {
      if (state.sort === 'relevance' && query) {
        matching = await sortFilmsByRelevanceInChunks(matching, query, store.rankByFilm, () => requestId !== catalogueRenderRequest);
        if (!matching || requestId !== catalogueRenderRequest) return;
      }
      else if (largeCatalogue && state.sort !== 'rank') {
        matching = await sortFilmsInChunks(matching, (left, right) => catalogueQuery.compareFilms(left, right), () => requestId !== catalogueRenderRequest);
        if (!matching || requestId !== catalogueRenderRequest) return;
      } else matching.sort((left, right) => catalogueQuery.compareFilms(left, right));
      if (largeCatalogue) {
        currentLargeSortedFilms = matching;
        currentLargeSortedKey = sortKey;
      }
    }
    store.currentMatchingFilms = matching;
    mobileFilterDialog.setResultCount(matching.length, requestId === catalogueRenderRequest);
    if (!query) {
      searchPreviewFilm = null;
      lastSearchPreview = null;
    } else if (state.sort === 'relevance') {
      searchPreviewFilm = matching[0] || null;
      lastSearchPreview = { matching, query, film: searchPreviewFilm };
    } else if (lastSearchPreview?.matching === matching && lastSearchPreview.query === query) {
      searchPreviewFilm = lastSearchPreview.film;
    } else {
      searchPreviewFilm = await bestRelevanceFilmInChunks(matching, query, store.rankByFilm, () => requestId !== catalogueRenderRequest);
      if (requestId !== catalogueRenderRequest) return;
      lastSearchPreview = { matching, query, film: searchPreviewFilm };
    }
    searchResultPreview.hidden = !searchPreviewFilm;
    searchResultPreview.dataset.strongMatch = String(Boolean(searchPreviewFilm && relevanceScore(searchPreviewFilm, query) <= 1));
    if (searchPreviewFilm) {
      const title = [searchPreviewFilm.title, filmYearFor(searchPreviewFilm)].filter(Boolean).join(' · ');
      searchResultPreviewFilm.textContent = title;
      searchResultPreviewFilm.setAttribute('aria-label', `Open top search match: ${title}`);
      searchResultPreviewCount.textContent = `${matching.length.toLocaleString('en-US')} ${matching.length === 1 ? 'match' : 'matches'}`;
    }
    directorFilmography.update({
      director: state.directors.length === 1 ? state.directors[0] : null,
      films: store.films,
      matchingFilms: matching,
    });
    searchScope.update(selection.searchScopeCount);
    const hasActiveSelection = Boolean(query) || state.filter !== 'all' || state.genres.length > 0 || state.directors.length > 0 || state.sourceLists.length > 0 || Boolean(state.country) || Boolean(state.language) || state.decade !== '' || Boolean(state.runtime);
    programmeNote.hidden = matching.length === 0 || !hasActiveSelection;
    programmeNoteCopy.textContent = programmeNoteFor(matching, state.genres);
    store.currentHighestScore = selection.highestScore;
    const ledgerView = state.view === 'ledger';
    const rankedPosterView = !ledgerView && state.sort === 'rank';
    // The top-billed films count toward the visible limit, so the wall and the table show the same number of films.
    const highlighted = rankedPosterView && !query && !state.resultWindowStart ? matching.slice(0, 3) : [];
    updateWideRails({ state, query, matchingCount: matching.length, sources: store.availableSourceLists, hasActiveSelection, hasTopFilms: highlighted.length > 0, films: store.films, actions: selectionActions });
    const start = Math.min(state.resultWindowStart || 0, matching.length);
    const shown = matching.slice(start, start + state.visibleLimit);
    document.querySelector('#return-first-results').hidden = !start;
    store.currentShownCount = shown.length;
    store.currentMatchCount = matching.length;
    matchingFilmsCount.textContent = `Showing ${start && shown.length ? `${(start + 1).toLocaleString('en-US')}–${(start + shown.length).toLocaleString('en-US')}` : shown.length.toLocaleString('en-US')} of ${matching.length.toLocaleString('en-US')} ${matching.length === 1 ? 'film' : 'films'}`;
    topBilled.hidden = !rankedPosterView || highlighted.length === 0;
    grid.hidden = ledgerView;
    filmLedgerView.hidden = !ledgerView;
    const programmeHeading = programmeHeadingFor({ state, query, matching, searchText: searchInput.value, sourceLists: store.availableSourceLists });
    topBilledEyebrow.textContent = programmeHeading.eyebrow;
    topBilledTitle.textContent = programmeHeading.title;
    const firstNewFilmTarget = renderCatalogueResults(shown, highlighted, appendResults);
    backToFilters.updateLedgerOverflowHint();
    statusMessage.classList.toggle('is-visible', matching.length === 0);
    const hasFacetFilters = state.genres.length > 0 || state.directors.length > 0 || state.sourceLists.length > 0 || Boolean(state.country) || Boolean(state.language) || state.decade !== '' || Boolean(state.runtime);
    const emptyContext = query && hasFacetFilters
      ? 'this search and the selected filters'
      : query ? 'this search' : 'the selected filters';
    if (store.films.length === 0) statusMessageCopy.textContent = 'No films are available in this snapshot yet.';
    else if (matching.length === 0 && state.filter === 'unwatched') {
      statusMessageCopy.textContent = query || hasFacetFilters
        ? `No unwatched films match ${emptyContext}.`
        : 'No unwatched films in this snapshot.';
    } else if (matching.length === 0 && state.filter === 'watched') {
      statusMessageCopy.textContent = query || hasFacetFilters
        ? `No watched films match ${emptyContext}.`
        : 'No watched films in this snapshot.';
    } else if (matching.length === 0 && query && hasFacetFilters) {
      statusMessageCopy.textContent = 'No films match this search and the selected filters. Clear the search or remove a filter.';
    } else if (matching.length === 0 && query) {
      statusMessageCopy.textContent = 'No films match that search. Try another title.';
    } else if (matching.length === 0 && hasFacetFilters) {
      statusMessageCopy.textContent = 'No films match the selected filters. Remove a filter to see more films.';
    } else if (matching.length === 0) {
      statusMessageCopy.textContent = 'No films match the current view.';
    }
    const canClearFilters = hasFacetFilters || state.filter !== 'all';
    clearSearchStateButton.hidden = !canClearFilters;
    emptyResultActions.hidden = matching.length !== 0 || (!query && !canClearFilters);
    emptyClearQuery.hidden = !query;
    emptyClearFilters.hidden = !canClearFilters;
    emptyEditGenres.hidden = matching.length !== 0 || state.genres.length === 0;
    const watchSwitch = document.querySelector('#empty-watch-switch');
    const alternateCount = state.filter === 'watched' ? selection.unwatchedCount
      : state.filter === 'unwatched' ? selection.watchedCount : 0;
    watchSwitch.hidden = matching.length !== 0 || !alternateCount;
    if (!watchSwitch.hidden) {
      const alternate = state.filter === 'watched' ? 'unwatched' : 'watched';
      watchSwitch.dataset.filter = alternate;
      watchSwitch.textContent = `Show ${alternateCount.toLocaleString('en-US')} ${alternate} ${alternateCount === 1 ? 'film' : 'films'}`;
      emptyResultActions.hidden = false;
    }
    selectionEnd.hidden = matching.length === 0 || start + shown.length < matching.length;
    selectionEnd.textContent = `End of this selection · ${matching.length} ${matching.length === 1 ? 'film' : 'films'}`;
    loadMoreButton.hidden = matching.length <= start + shown.length;
    if (!loadMoreButton.hidden) {
      const remaining = matching.length - start - shown.length;
      const nextBatch = Math.min(filmBatchSize, remaining);
      loadMoreButton.textContent = `Show ${nextBatch} more ${nextBatch === 1 ? 'film' : 'films'} · ${new Intl.NumberFormat('en-US').format(remaining)} left`;
    }
    backToFilters.updateBackToFiltersVisibility();
    backToFilters.updateBackToFiltersLabel();
    const resultAnnouncement = document.querySelector('#results-announcement');
    const filterDescription = [state.filter === 'all' ? '' : `${state.filter} only`, state.genres.length ? `genres: ${state.genres.join(state.genreMode === 'any' ? ' or ' : ' and ')}` : '', state.directors.length ? `directors: ${state.directors.join(' or ')}` : '', state.sourceLists.length ? `source lists: ${state.sourceLists.map((url) => sourceListLabel(url, store.availableSourceLists)).join(state.sourceListMode === 'all' ? ' and ' : ' or ')}` : '', state.country ? `country: ${state.country}` : '', state.language ? `original language: ${state.language === 'unknown' ? 'unknown' : languageNameFor(state.language)}` : '', state.decade !== '' ? `decades: ${decadeDescription(state.decade)}` : '', state.runtime ? `runtime: ${state.runtime === 'under-90' ? 'under 90 minutes' : state.runtime === '90-120' ? '90 to 120 minutes' : 'over 120 minutes'}` : ''].filter(Boolean).join(', ');
    const sortDescription = state.sort === 'rank' ? '' : `, sorted by ${sortSelect.options[sortSelect.selectedIndex].text}`;
    const announcedRange = start && shown.length ? `${start + 1} to ${start + shown.length}` : shown.length;
    resultAnnouncement.textContent = `Showing ${announcedRange} of ${matching.length} matching ${matching.length === 1 ? 'film' : 'films'}${filterDescription ? `, ${filterDescription}` : ''}${sortDescription}${query ? ` for ${searchInput.value.trim()}` : ''}.`;
    getFilmViews().refreshFilmNavigation();
    document.dispatchEvent(new Event('catalogue:rendered'));
    if (snapshotFilmRestorePending) {
      snapshotFilmRestorePending = false;
      restoreFilmFromUrl();
    }
    return firstNewFilmTarget;
  }

  // Drops the cached large-catalogue matches. Call this when the loaded films change.
  function resetLargeCatalogueCache() {
    currentLargeMatch = null;
    currentLargeFacetKey = '';
    currentLargeSortedFilms = [];
    currentLargeSortedKey = '';
  }

  // Makes the next completed render restore the film from the URL.
  function markFilmRestorePending() {
    snapshotFilmRestorePending = true;
  }

  function bind() {
    searchResultPreviewFilm.addEventListener('click', () => {
      if (searchPreviewFilm) openFilmDetails(searchPreviewFilm);
    });
  }

  return { render, resetLargeCatalogueCache, markFilmRestorePending, bind };
}
