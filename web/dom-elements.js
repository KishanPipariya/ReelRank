// Collects every element and media query that the catalogue page uses.
// Call collectElements() once, after the document has loaded.
export function collectElements() {
  const clearQueryButton = document.querySelector('#clear-query');
  const emptyResultActions = document.querySelector('#empty-result-actions');
  const emptyClearQuery = document.querySelector('#empty-clear-query');
  const emptyClearFilters = document.querySelector('#empty-clear-filters');
  const emptyEditGenres = document.querySelector('#empty-edit-genres');
  const selectionEnd = document.querySelector('#selection-end');
  const programmeShareDetails = document.querySelector('#programme-share');
  const programmeShareDescription = document.querySelector('#programme-share-description');
  const programmeShareHelp = document.querySelector('#programme-share-help');
  const programmeShareUrl = document.querySelector('#programme-share-url');
  const programmeShareCopy = document.querySelector('#programme-share-copy');
  const programmeShareStatus = document.querySelector('#programme-share-status');
  const grid = document.querySelector('#film-grid');
  const filmLedgerView = document.querySelector('#film-ledger-view');
  const filmLedgerRows = document.querySelector('#film-ledger-rows');
  const topBilled = document.querySelector('#top-billed');
  const topBilledFeature = document.querySelector('#top-billed-feature');
  const topBilledGrid = document.querySelector('#top-billed-grid');
  const statusMessage = document.querySelector('#status-message');
  const statusMessageCopy = document.querySelector('#status-message-copy');
  const topBilledMobileLayout = window.matchMedia('(max-width: 700px)');
  const heroCatalogueNotes = document.querySelector('#hero-catalogue-notes');
  const programmeNote = document.querySelector('#programme-note');
  const programmeNoteCopy = document.querySelector('#programme-note-copy');
  const posterDisplayButton = document.querySelector('#poster-display-button');
  const ledgerDisplayButton = document.querySelector('#ledger-display-button');
  const printProgrammeButton = document.querySelector('#print-programme-button');
  const printFormatSelect = document.querySelector('#print-format-select');
  const printProgrammeStatus = document.querySelector('#print-programme-status');
  const countryIndexToggle = document.querySelector('#country-index-toggle');
  const countryIndex = document.querySelector('.country-index');
  const countryIndexHeading = document.querySelector('.country-index-heading');
  const countryIndexSearch = document.querySelector('#country-index-search');
  const countryIndexSearchControl = document.querySelector('#country-index-search-control');
  const countryIndexEmpty = document.querySelector('#country-index-empty');
  const languageIndex = document.querySelector('#language-index');
  const languageIndexOptions = document.querySelector('#language-index-options');
  const languageIndexHeading = document.querySelector('#language-index-heading');
  const languageIndexToggle = document.querySelector('#language-index-toggle');
  const languageIndexSearch = document.querySelector('#language-index-search');
  const languageIndexSearchControl = document.querySelector('#language-index-search-control');
  const languageIndexEmpty = document.querySelector('#language-index-empty');
  const printProgrammeTitle = document.querySelector('#print-programme-title');
  const printProgrammeUsername = document.querySelector('#print-programme-username');
  const printProgrammeDate = document.querySelector('#print-programme-date');
  const printProgrammeContainer = document.querySelector('#print-programme');
  const printProgrammeContext = document.querySelector('#print-programme-context');
  const printProgrammeFilms = document.querySelector('#print-programme-films');
  const filmDetailDialog = document.querySelector('#film-detail-dialog');
  const filmDetailContent = document.querySelector('#film-detail-content');
  const filmDetailClose = document.querySelector('#film-detail-close');
  const posterViewerDialog = document.querySelector('#poster-viewer-dialog');
  const posterViewerStage = document.querySelector('#poster-viewer-stage');
  const posterViewerImage = document.createElement('img');
  posterViewerImage.id = 'poster-viewer-image';
  posterViewerImage.className = 'poster-viewer-image';
  posterViewerImage.alt = '';
  posterViewerImage.hidden = true;
  posterViewerStage.append(posterViewerImage);
  const posterViewerTitle = document.querySelector('#poster-viewer-title');
  const posterViewerCaption = document.querySelector('#poster-viewer-caption');
  const posterViewerZoom = document.querySelector('#poster-viewer-zoom');
  const posterViewerClose = document.querySelector('#poster-viewer-close');
  const posterViewerStatus = document.querySelector('#poster-viewer-status');
  const posterViewerFeedback = document.querySelector('#poster-viewer-feedback');
  const posterViewerRetry = document.querySelector('#poster-viewer-retry');
  const posterViewerGalleryRetry = document.querySelector('#poster-viewer-gallery-retry');
  const posterViewerGallery = document.querySelector('#poster-viewer-gallery');
  const searchInput = document.querySelector('#search-input');
  const searchScopeLabel = document.querySelector('label[for="search-input"]');
  const searchHelp = document.querySelector('#search-help');
  const searchResultPreview = document.querySelector('#search-result-preview');
  const searchResultPreviewFilm = document.querySelector('#search-result-preview-film');
  const searchResultPreviewCount = document.querySelector('#search-result-preview-count');
  const loadMoreButton = document.querySelector('#load-more');
  const sortSelect = document.querySelector('#sort-select');
  const countryIndexOptions = document.querySelector('#country-index-options');
  const decadeOptions = document.querySelector('#decade-options');
  const decadeIndexToggle = document.querySelector('#decade-index-toggle');
  const runtimeFilter = document.querySelector('#runtime-filter');
  const runtimeOptions = document.querySelector('#runtime-options');
  const genreFilter = document.querySelector('#genre-filter');
  const genreFilterTrigger = document.querySelector('#genre-filter > summary');
  const genreFilterSummary = document.querySelector('#genre-filter-summary');
  const genreOptions = document.querySelector('#genre-options');
  const genreSearchInput = document.querySelector('#genre-search');
  const genreEmptyState = document.querySelector('#genre-empty-state');
  const clearGenresButton = document.querySelector('#clear-genres');
  const closeGenresButton = document.querySelector('#close-genres');
  const sourceListFilter = document.querySelector('#source-list-filter');
  const sourceListFilterSummary = document.querySelector('#source-list-filter-summary');
  const catalogFilterCount = document.querySelector('#catalog-filter-count');
  const sourceListOptions = document.querySelector('#source-list-options');
  const sourceListSearch = document.querySelector('#source-list-search');
  const sourceListEmpty = document.querySelector('#source-list-empty');
  const selectedSourceLists = document.querySelector('#selected-source-lists');
  const clearSourceListsButton = document.querySelector('#clear-source-lists');
  const closeSourceListsButton = document.querySelector('#close-source-lists');
  const selectedGenres = document.querySelector('#selected-genres');
  const catalogFilters = document.querySelector('#catalog-filters');
  const catalogFiltersTrigger = document.querySelector('#catalog-filters > summary');
  const catalogFilterDialog = document.querySelector('#catalog-filter-dialog');
  const mobileFilterDialogBody = document.querySelector('.mobile-filter-dialog-body');
  const catalogFiltersPanel = document.querySelector('.catalog-filters-panel');
  const mobileFilterCloseButton = document.querySelector('#mobile-filter-close');
  const mobileFilterClearButton = document.querySelector('#mobile-filter-clear');
  const mobileFilterShowResultsButton = document.querySelector('#mobile-filter-show-results');
  const mobileFilterActiveCount = document.querySelector('#mobile-filter-active-count');
  const mobileFilterActiveFilters = document.querySelector('#mobile-filter-active-filters');
  const mobileFilterLayout = window.matchMedia('(max-width: 700px)');
  const filterCountStatus = document.querySelector('#filter-count-status');
  const activeViewTools = document.querySelector('#active-view-tools');
  const activeGenreFilters = document.querySelector('#active-genre-filters');
  const activeDirectorFilters = document.querySelector('#active-director-filters');
  const activeSourceListFilters = document.querySelector('#active-source-list-filters');
  const collectionScope = document.querySelector('#collection-scope');
  const catalogueDataStatus = document.querySelector('#catalogue-data-status');
  const retryRankingLoadButton = document.querySelector('#retry-ranking-load');
  const metadataFilterScope = document.querySelector('#metadata-filter-scope');
  const matchingFilmsCount = document.querySelector('#matching-films-count');
  const genreOptionsToggle = document.querySelector('#genre-options-toggle');
  const sourceListOptionsToggle = document.querySelector('#source-list-options-toggle');
  const scoreKey = document.querySelector('.score-key');
  const scoreKeySummary = scoreKey.querySelector('summary');
  const scoreKeyCopy = scoreKey.querySelector('.score-key-copy');
  const topBilledEyebrow = document.querySelector('#top-billed-eyebrow');
  const topBilledTitle = document.querySelector('#top-billed-title');
  const backToFiltersButton = document.querySelector('#back-to-filters');
  const ledgerBackToFiltersButton = document.querySelector('#ledger-back-to-filters');
  const clearSearchStateButton = document.querySelector('#clear-search-state');
  const setupState = document.querySelector('#setup-state');
  const retryButton = document.querySelector('#retry-loading');
  const setupTitle = document.querySelector('#setup-title');
  const setupCopy = document.querySelector('#setup-copy');
  const demoPreviewLink = document.querySelector('#demo-preview-link');
  const siteShell = document.querySelector('#site-shell');
  const demoBanner = document.querySelector('#demo-banner');
  const catalogueToolsDisclosure = document.querySelector('#catalogue-tools');

  return {
    clearQueryButton,
    emptyResultActions,
    emptyClearQuery,
    emptyClearFilters,
    emptyEditGenres,
    selectionEnd,
    programmeShareDetails,
    programmeShareDescription,
    programmeShareHelp,
    programmeShareUrl,
    programmeShareCopy,
    programmeShareStatus,
    grid,
    filmLedgerView,
    filmLedgerRows,
    topBilled,
    topBilledFeature,
    topBilledGrid,
    statusMessage,
    statusMessageCopy,
    topBilledMobileLayout,
    heroCatalogueNotes,
    programmeNote,
    programmeNoteCopy,
    posterDisplayButton,
    ledgerDisplayButton,
    printProgrammeButton,
    printFormatSelect,
    printProgrammeStatus,
    countryIndexToggle,
    countryIndex,
    countryIndexHeading,
    countryIndexSearch,
    countryIndexSearchControl,
    countryIndexEmpty,
    languageIndex,
    languageIndexOptions,
    languageIndexHeading,
    languageIndexToggle,
    languageIndexSearch,
    languageIndexSearchControl,
    languageIndexEmpty,
    printProgrammeTitle,
    printProgrammeUsername,
    printProgrammeDate,
    printProgrammeContainer,
    printProgrammeContext,
    printProgrammeFilms,
    filmDetailDialog,
    filmDetailContent,
    filmDetailClose,
    posterViewerDialog,
    posterViewerStage,
    posterViewerTitle,
    posterViewerCaption,
    posterViewerZoom,
    posterViewerClose,
    posterViewerStatus,
    posterViewerFeedback,
    posterViewerRetry,
    posterViewerGalleryRetry,
    posterViewerGallery,
    searchInput,
    searchScopeLabel,
    searchHelp,
    searchResultPreview,
    searchResultPreviewFilm,
    searchResultPreviewCount,
    loadMoreButton,
    sortSelect,
    countryIndexOptions,
    decadeOptions,
    decadeIndexToggle,
    runtimeFilter,
    runtimeOptions,
    genreFilter,
    genreFilterTrigger,
    genreFilterSummary,
    genreOptions,
    genreSearchInput,
    genreEmptyState,
    clearGenresButton,
    closeGenresButton,
    sourceListFilter,
    sourceListFilterSummary,
    catalogFilterCount,
    sourceListOptions,
    sourceListSearch,
    sourceListEmpty,
    selectedSourceLists,
    clearSourceListsButton,
    closeSourceListsButton,
    selectedGenres,
    catalogFilters,
    catalogFiltersTrigger,
    catalogFilterDialog,
    mobileFilterDialogBody,
    catalogFiltersPanel,
    mobileFilterCloseButton,
    mobileFilterClearButton,
    mobileFilterShowResultsButton,
    mobileFilterActiveCount,
    mobileFilterActiveFilters,
    mobileFilterLayout,
    filterCountStatus,
    activeViewTools,
    activeGenreFilters,
    activeDirectorFilters,
    activeSourceListFilters,
    collectionScope,
    catalogueDataStatus,
    retryRankingLoadButton,
    metadataFilterScope,
    matchingFilmsCount,
    genreOptionsToggle,
    sourceListOptionsToggle,
    scoreKey,
    scoreKeySummary,
    scoreKeyCopy,
    topBilledEyebrow,
    topBilledTitle,
    backToFiltersButton,
    ledgerBackToFiltersButton,
    clearSearchStateButton,
    setupState,
    retryButton,
    setupTitle,
    setupCopy,
    demoPreviewLink,
    siteShell,
    demoBanner,
    catalogueToolsDisclosure,
    posterViewerImage,
  };
}
