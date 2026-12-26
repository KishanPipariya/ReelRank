import {
  buildSearchText, compareFilms as compareCatalogFilms, compareRelevance, createCatalogueSelection, matchesFilm,
} from './catalog.js';
import { createContextualFacetCounter } from './facet-counts.js';
import { filmSourceListUrls } from './source-lists.js';

// Finds, counts, and orders the films that match the current search and filters.
export function createCatalogueQuery({ elements, state, store, sourceLabels }) {
  const { searchInput } = elements;
  const searchTextByFilm = new WeakMap();
  const searchListLabels = new Map();

  function yieldToBrowser() {
    if (typeof globalThis.scheduler?.yield === 'function') return globalThis.scheduler.yield();
    return new Promise((resolve) => window.setTimeout(resolve, 0));
  }

  function catalogueTaskDeadline() {
    return performance.now() + 8;
  }

  function largeCatalogueMatchKey(query) {
    return JSON.stringify([
      query, state.filter, state.genres, state.genreMode, state.directors, state.sourceLists, state.sourceListMode,
      state.country, state.language, state.decade, state.runtime,
    ]);
  }

  function catalogueFiltersFor(query) {
    const { genres, genreMode, directors, sourceLists, sourceListMode, country, language, decade, runtime } = state;
    return { query, genres, genreMode, directors, sourceLists, sourceListMode, country, language, decade, runtime };
  }

  function createCatalogueSelectionFor(query) {
    const filters = catalogueFiltersFor(query);
    const searchScopeFilters = { ...filters, query: '' };
    const watchFilter = state.filter;
    return createCatalogueSelection({
      matches: (film) => matchesCatalogueFilm(film, filters),
      matchesSearchScope: (film) => matchesCatalogueFilm(film, searchScopeFilters),
      matchesWatch: (film) => matchesWatchFilter(film, watchFilter),
    });
  }

  function createCatalogueFacetCounter(query) {
    const watchFilter = state.filter;
    return createContextualFacetCounter(catalogueFiltersFor(query), {
      matches: matchesCatalogueFilm,
      matchesWatch: (film) => matchesWatchFilter(film, watchFilter),
      sourceListUrlsForFilm: filmSourceListUrls,
    });
  }

  function matchesSearchAndGenres(film, query) {
    return matchesCatalogueFilm(film, catalogueFiltersFor(query));
  }

  function matchesCatalogueFilm(film, filters) {
    const sourceLists = filmSourceListUrls(film);
    let searchText = '';
    if (filters.query) {
      searchText = searchTextByFilm.get(film);
      if (searchText === undefined) {
        const labels = sourceLists.map((url) => {
          if (!searchListLabels.has(url)) searchListLabels.set(url, sourceLabels.listLabel(url));
          return searchListLabels.get(url);
        });
        searchText = buildSearchText(film, labels);
        searchTextByFilm.set(film, searchText);
      }
    }
    return matchesFilm(film, filters, sourceLists, [], searchText);
  }

  function matchesWatchFilter(film, filter = state.filter) {
    return filter === 'all' || (filter === 'watched' ? film.watched : !film.watched);
  }

  function compareFilms(left, right, sort = state.sort) {
    return sort === 'relevance' && searchInput.value.trim()
      ? compareRelevance(left, right, searchInput.value, store.rankByFilm)
      : compareCatalogFilms(left, right, sort === 'relevance' ? 'rank' : sort, store.rankByFilm);
  }

  function resetSearchCache() {
    searchListLabels.clear();
  }

  // Runs addFilm for every loaded film in short slices. Returns false when the request is no longer current.
  async function scanCatalogue(addFilm, isCurrentRequest) {
    const catalogue = store.films;
    let index = 0;
    while (index < catalogue.length) {
      const deadline = catalogueTaskDeadline();
      do {
        addFilm(catalogue[index]);
        index += 1;
      } while (index < catalogue.length && performance.now() < deadline);
      if (index < catalogue.length) {
        await yieldToBrowser();
        if (!isCurrentRequest()) return false;
      }
    }
    return true;
  }

  async function findLargeCatalogueMatches(query, isCurrentRequest) {
    const { selection, addFilm } = createCatalogueSelectionFor(query);
    return await scanCatalogue(addFilm, isCurrentRequest) ? selection : null;
  }

  async function updateLargeFacetCounts(query, isCurrentRequest, applyCounts) {
    const { counts, addFilm } = createCatalogueFacetCounter(query);
    if (!await scanCatalogue(addFilm, isCurrentRequest)) return false;
    applyCounts(counts);
    return true;
  }

  async function countDirectors(query, isCurrentRequest) {
    const filters = { ...catalogueFiltersFor(query), directors: [] };
    const watch = state.filter;
    const counts = new Map();
    const complete = await scanCatalogue((film) => {
      if (!matchesWatchFilter(film, watch) || !matchesCatalogueFilm(film, filters)) return;
      for (const director of new Set(Array.isArray(film.directors) ? film.directors : [])) {
        if (typeof director === 'string' && director.trim()) counts.set(director, (counts.get(director) || 0) + 1);
      }
    }, isCurrentRequest);
    return complete ? counts : null;
  }

  return {
    largeCatalogueMatchKey,
    createCatalogueSelectionFor,
    createCatalogueFacetCounter,
    matchesSearchAndGenres,
    matchesWatchFilter,
    compareFilms,
    findLargeCatalogueMatches,
    updateLargeFacetCounts,
    countDirectors,
    resetSearchCache,
  };
}
