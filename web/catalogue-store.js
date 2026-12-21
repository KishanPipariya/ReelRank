// Shared runtime state for the loaded catalogue.
// Modules read and write these fields. app.js owns the single instance.
export function createCatalogueStore() {
  return {
    // Films and rank
    films: [],
    rankByFilm: new Map(),
    originalPosterByFilm: new WeakMap(),
    filmCardByFilm: new WeakMap(),
    // Snapshot and site configuration
    activeSnapshot: null,
    rankedTotal: 0,
    snapshotRefreshedAt: '',
    posterGalleryUrl: undefined,
    publicSiteUrl: '',
    sourceListsForDownload: [],
    devFixtureRankedFilmCount: 0,
    // Facets
    availableSourceLists: [],
    sourceListCounts: new Map(),
    // Latest render results
    currentMatchingFilms: [],
    currentHighestScore: 1,
    currentShownCount: 0,
    currentMatchCount: 0,
  };
}
