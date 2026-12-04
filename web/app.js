import { normalizePercentEncoding, sourceListLabel, sourceListLabelForUrl, sourceListLabelsForUrls } from './source-list-label.js';
import { graphemePrefix } from './display-text.js';
import { runtimeLabelFor } from './runtime-label.js';
import { programmeShare, programmeStateOmissions } from './programme-share.js';
import { bestRelevanceFilmInChunks, buildSearchText, compareAlphabeticallyIgnoringThe, compareFilms as compareCatalogFilms, createCatalogueSelection, filmDecade, filmYearFor, matchesFilm, sortFilmsByRelevanceInChunks, sortFilmsInChunks } from './catalog.js';
import { snapshotLoadErrorMessage, validateSnapshot } from './snapshot.js';
import { cardFor as createFilmCard, updateFilmCard, setGenreLabel } from './film-components.js';
import { fitStateUrlBudget, maxSearchLength, parseUrlState, truncateSearch, urlForState } from './url-state.js';
import { createFilterControls } from './filter-controls.js';
import { createFilmViews } from './film-views.js';
import { createDirectorFilmography } from './director-filmography.js';
import { countLanguages, createContextualFacetCounter } from './facet-counts.js';
import { createProgrammePrinter } from './print-programme.js';
import { createLocalPreferences } from './local-preferences.js';
import { compareRelevance } from './catalog.js';
import { createFilmNavigation, entryMetadata, filmDetailUrl, filmIdentifier, registerFilmIdentifiers, registerFilmIdentifiersInChunks, findFilmByIdentifier } from './film-navigation.js';
import { updateEditionFreshness, formatUpdatedAt } from './edition-freshness.js';
import { downloadCatalogueCsv } from './catalogue-download.js';
import { bindSavedViewControls } from './saved-views.js';
import { loadFullRanking } from './ranking-csv.js';
import { createFilmDetailLoader, loadCatalogueIndex, mergeCatalogueIndex } from './catalogue-index.js';
import { isLocalDevHost, selectedDevDataMode, snapshotForDevModeInChunks } from './dev-data.js';
import { canonicalLanguageCode, languageLabel as formatLanguageLabel } from './language-label.js';

const clearQueryButton = document.querySelector('#clear-query');
const emptyResultActions = document.querySelector('#empty-result-actions');
const emptyClearQuery = document.querySelector('#empty-clear-query');
const emptyClearFilters = document.querySelector('#empty-clear-filters');
const emptyEditGenres = document.querySelector('#empty-edit-genres');
const selectionEnd = document.querySelector('#selection-end');

document.addEventListener('keydown', () => {
  document.documentElement.dataset.inputModality = 'keyboard';
}, true);
document.addEventListener('pointerdown', () => {
  document.documentElement.dataset.inputModality = 'pointer';
}, true);
document.addEventListener('click', (event) => {
  document.documentElement.dataset.inputModality = event.detail > 0 ? 'pointer' : 'keyboard';
}, true);

const programmeShareDetails = document.querySelector('#programme-share');
const programmeShareDescription = document.querySelector('#programme-share-description');
const programmeShareHelp = document.querySelector('#programme-share-help');
const programmeShareUrl = document.querySelector('#programme-share-url');
const programmeShareCopy = document.querySelector('#programme-share-copy');
const programmeShareStatus = document.querySelector('#programme-share-status');
let currentShare;
let publicSiteUrl = '';
let shareAttempt = 0;
let activeSnapshot = null;
let rankingLoadAttempt = 0;
const loadFilmDetailShard = createFilmDetailLoader();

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
function updateHeroCatalogueNotes() {
  heroCatalogueNotes.open = !topBilledMobileLayout.matches;
}
updateHeroCatalogueNotes();
topBilledMobileLayout.addEventListener('change', updateHeroCatalogueNotes);
function placeTopBilledForViewport() {
  const collection = document.querySelector('#collection');
  if (topBilledMobileLayout.matches) {
    document.querySelector('.catalogue-actions').after(topBilled);
  } else {
    document.querySelector('.catalogue-results').insertBefore(topBilled, statusMessage);
  }
}
placeTopBilledForViewport();
topBilledMobileLayout.addEventListener('change', placeTopBilledForViewport);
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
const lockedDialogs = new Set();
let lockedPageScrollY = 0;
let bodyStylesBeforeModalLock;

function lockModalScroll(dialog) {
  if (lockedDialogs.has(dialog)) return;
  if (lockedDialogs.size === 0) {
    lockedPageScrollY = window.scrollY;
    const body = document.body;
    bodyStylesBeforeModalLock = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      right: body.style.right,
      width: body.style.width,
      overflow: body.style.overflow,
      paddingRight: body.style.paddingRight,
    };
    const scrollbarGap = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
    document.documentElement.dataset.modalScrollLocked = 'true';
    body.style.position = 'fixed';
    body.style.top = `-${lockedPageScrollY}px`;
    body.style.left = '0';
    body.style.right = '0';
    body.style.width = '100%';
    body.style.overflow = 'hidden';
    body.style.paddingRight = `${scrollbarGap}px`;
  }
  lockedDialogs.add(dialog);
}

function unlockModalScroll(dialog) {
  if (dialog.open || !lockedDialogs.delete(dialog) || lockedDialogs.size > 0) return;
  const body = document.body;
  document.documentElement.removeAttribute('data-modal-scroll-locked');
  for (const [property, value] of Object.entries(bodyStylesBeforeModalLock || {})) {
    body.style[property] = value;
  }
  bodyStylesBeforeModalLock = null;
  window.scrollTo(0, lockedPageScrollY);
}

function setMobileFilterCountPending() {
  mobileFilterShowResultsButton.textContent = 'Show films';
  mobileFilterShowResultsButton.setAttribute('aria-label', 'Show films and close filters. The result count is updating.');
  mobileFilterShowResultsButton.dataset.countPending = 'true';
}

function setMobileFilterResultCount(count, requestId) {
  if (requestId !== catalogueRenderRequest) return;
  const formattedCount = count.toLocaleString();
  mobileFilterShowResultsButton.textContent = `Show ${formattedCount} ${count === 1 ? 'film' : 'films'}`;
  mobileFilterShowResultsButton.setAttribute('aria-label', `Show ${formattedCount} matching ${count === 1 ? 'film' : 'films'} and close filters`);
  mobileFilterShowResultsButton.dataset.countPending = 'false';
}

function closeMobileFilterDialog({ restoreFocus = true } = {}) {
  if (catalogFilterDialog.open) catalogFilterDialog.close();
  if (catalogFilters.open) catalogFilters.open = false;
  if (restoreFocus) catalogFiltersTrigger.focus({ preventScroll: true });
}

function openMobileFilterDialog() {
  if (!mobileFilterLayout.matches || catalogFilterDialog.open) return;
  catalogFilterDialog.showModal();
  lockModalScroll(catalogFilterDialog);
  setMobileFilterCountPending();
  mobileFilterCloseButton.focus({ preventScroll: true });
}

function syncCatalogFilterDialogLayout() {
  if (mobileFilterLayout.matches) {
    if (catalogFiltersPanel.parentElement !== mobileFilterDialogBody) mobileFilterDialogBody.append(catalogFiltersPanel);
    if (catalogFilters.open) {
      const wasDialogOpen = catalogFilterDialog.open;
      openMobileFilterDialog();
      if (!wasDialogOpen) void render({ sortGenresOnOpen: true });
    }
    return;
  }
  if (catalogFilterDialog.open) closeMobileFilterDialog();
  if (catalogFiltersPanel.parentElement !== catalogFilters) catalogFilters.insertBefore(catalogFiltersPanel, catalogFilterDialog);
}

function registerBackdropDismiss(dialog) {
  let outsidePointerId = null;
  const clearTrackedPointer = (pointerId, releaseCapture = false) => {
    if (outsidePointerId !== pointerId) return;
    outsidePointerId = null;
    if (releaseCapture && dialog.hasPointerCapture?.(pointerId)) dialog.releasePointerCapture(pointerId);
  };
  const isOutsideDialog = (event) => {
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom;
  };

  dialog.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || outsidePointerId !== null) return;
    if (!isOutsideDialog(event)) return;
    outsidePointerId = event.pointerId;
    try {
      dialog.setPointerCapture(event.pointerId);
    } catch { /* Keep the pointer ID so a normal pointerup can still close the dialog. */ }
  });
  dialog.addEventListener('pointerup', (event) => {
    if (outsidePointerId !== event.pointerId) return;
    const shouldClose = isOutsideDialog(event);
    clearTrackedPointer(event.pointerId, true);
    if (shouldClose && dialog.open) dialog.close();
  });
  dialog.addEventListener('pointercancel', (event) => clearTrackedPointer(event.pointerId));
  dialog.addEventListener('lostpointercapture', (event) => clearTrackedPointer(event.pointerId));
  dialog.addEventListener('close', () => {
    if (outsidePointerId !== null) clearTrackedPointer(outsidePointerId, true);
  });
}

const searchInput = document.querySelector('#search-input');
const searchScopeLabel = document.querySelector('label[for="search-input"]');
const searchHelp = document.querySelector('#search-help');
const searchResultPreview = document.querySelector('#search-result-preview');
const searchResultPreviewFilm = document.querySelector('#search-result-preview-film');
const searchResultPreviewCount = document.querySelector('#search-result-preview-count');
let searchPreviewFilm = null;
let lastSearchPreview = null;
searchResultPreviewFilm.addEventListener('click', () => {
  if (searchPreviewFilm) openFilmDetailsFromUi(searchPreviewFilm);
});
searchHelp.textContent = 'Results follow the selected sort. Press slash to focus search; Escape to clear it.';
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
let scoreKeyPositionFrame = 0;
function scheduleScoreKeyPosition() {
  if (!scoreKey.open || scoreKeyPositionFrame) return;
  scoreKeyPositionFrame = window.requestAnimationFrame(() => {
    scoreKeyPositionFrame = 0;
    if (!scoreKey.open) return;
    const trigger = scoreKeySummary.getBoundingClientRect();
    if (trigger.bottom <= 0 || trigger.top >= window.innerHeight) {
      scoreKey.open = false;
      return;
    }
    const margin = 16;
    const width = scoreKeyCopy.getBoundingClientRect().width;
    const left = Math.max(margin, Math.min(trigger.left, window.innerWidth - width - margin));
    const copyHeight = scoreKeyCopy.getBoundingClientRect().height;
    const below = trigger.bottom + 8;
    const preferredTop = below + copyHeight <= window.innerHeight - margin
      ? below
      : trigger.top - copyHeight - 8;
    const maxTop = Math.max(margin, window.innerHeight - copyHeight - margin);
    const top = Math.max(margin, Math.min(preferredTop, maxTop));
    scoreKeyCopy.style.left = `${left}px`;
    scoreKeyCopy.style.top = `${top}px`;
    scoreKeyCopy.classList.add('is-positioned');
  });
}
scoreKey.addEventListener('toggle', () => {
  if (!scoreKey.open) {
    scoreKeyCopy.classList.remove('is-positioned');
    return;
  }
  scoreKeyCopy.classList.remove('is-positioned');
  scheduleScoreKeyPosition();
});
scoreKey.addEventListener('focusout', (event) => {
  if (!scoreKey.contains(event.relatedTarget)) scoreKey.open = false;
});
window.addEventListener('resize', scheduleScoreKeyPosition);
document.addEventListener('scroll', scheduleScoreKeyPosition, { capture: true, passive: true });
const setupState = document.querySelector('#setup-state');
const retryButton = document.querySelector('#retry-loading');
const setupTitle = document.querySelector('#setup-title');
const setupCopy = document.querySelector('#setup-copy');
const demoPreviewLink = document.querySelector('#demo-preview-link');
const siteShell = document.querySelector('#site-shell');
const demoBanner = document.querySelector('#demo-banner');
let films = [];
const originalPosterByFilm = new WeakMap();
const rankByFilm = new Map();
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
const urlHasState = ['q', 'filter', 'sort', 'genre', 'director', 'list', 'country', 'language', 'decade', 'runtime', 'view'].some((key) => urlParamsAtStart.has(key));
const state = {
  ...parseUrlState(window.location.search),
  ...(!urlHasState && ['posters', 'ledger'].includes(storedPreferences.view) ? { view: storedPreferences.view } : {}),
  visibleLimit: 40,
  searchEditing: false,
};
let filmNavigation;
function openFilmDetailsFromUi(film, options) { filmNavigation.openFromUi(film, options); }
function restoreFilmFromUrl() { filmNavigation.restoreFromUrl(); }
let availableGenres = [];
let availableDirectors = [];
let availableDecades = [];
let availableCountries = [];
let availableSourceLists = [];
let sourceListLabelByUrl = new Map();
const searchTextByFilm = new WeakMap();
const searchListLabels = new Map();
const filmCardByFilm = new WeakMap();
let rankedTotal = 0;
let searchUrlTimer;
let currentShownCount = 0;
let currentMatchCount = 0;
let currentMatchingFilms = [];
let currentLargeMatch = null;
let currentLargeFacetKey = '';
let currentLargeSortedFilms = [];
let currentLargeSortedKey = '';
let currentHighestScore = 1;
let renderedCatalogue = null;
let countryAtlasSize = 0;
let languageAtlasSize = 0;
const facetQuickPickLimit = 4;
const filmMetadataBatchSize = 8;
let leadingDecades = [];
let snapshotRefreshedAt = '';
let posterGalleryUrl;
let sourceListsForDownload = [];
let catalogueRenderRequest = 0;
let snapshotFilmRestorePending = false;
let searchRenderTimer = 0;
let devFixtureRankedFilmCount = 0;
const largeCatalogueThreshold = 5000;

catalogFilterDialog.addEventListener('cancel', (event) => {
  event.preventDefault();
  closeMobileFilterDialog();
});
catalogFilterDialog.addEventListener('close', () => {
  unlockModalScroll(catalogFilterDialog);
  if (catalogFilters.open) catalogFilters.open = false;
});
catalogFilterDialog.addEventListener('click', (event) => {
  if (event.target === catalogFilterDialog) closeMobileFilterDialog();
});
mobileFilterCloseButton.addEventListener('click', () => closeMobileFilterDialog());
mobileFilterShowResultsButton.addEventListener('click', () => closeMobileFilterDialog());
mobileFilterClearButton.addEventListener('click', () => resetCatalogView());
syncCatalogFilterDialogLayout();
mobileFilterLayout.addEventListener('change', syncCatalogFilterDialogLayout);

function yieldToBrowser() {
  if (typeof globalThis.scheduler?.yield === 'function') return globalThis.scheduler.yield();
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

function catalogueTaskDeadline() {
  return performance.now() + 8;
}

function largeCatalogueMatchKey(query) {
  return JSON.stringify([
    query, state.filter, state.genres, state.directors, state.sourceLists,
    state.country, state.language, state.decade, state.runtime,
  ]);
}

function updateSearchScopeCount(count) {
  searchInput.dataset.searchScopeCount = String(count);
  const formatted = count.toLocaleString();
  const noun = count === 1 ? 'film' : 'films';
  const label = `Search these ${formatted} ${noun}`;
  const placeholder = `Search ${formatted} ${noun}`;
  const urlNotes = [];
  if (searchInput.dataset.queryMissingFromUrl === 'true') urlNotes.push('This search is too long to keep in a link and will reset if you reload.');
  if (searchInput.dataset.filtersMissingFromUrl === 'true') urlNotes.push('Some active filters or the selected order will reset if you reload because the link is too long.');
  const urlNote = urlNotes.length ? ` ${urlNotes.join(' ')}` : '';
  const help = `Search within ${formatted} ${noun} matching the active filters. Results follow the selected sort. Press slash to focus search; Escape to clear it.${urlNote}`;
  if (searchScopeLabel.textContent !== label) searchScopeLabel.textContent = label;
  if (searchInput.placeholder !== placeholder) searchInput.placeholder = placeholder;
  if (searchHelp.textContent !== help) searchHelp.textContent = help;
}

function setFilterCountsUpdating(updating) {
  filterCountStatus.hidden = !updating;
  filterCountStatus.textContent = updating ? 'Updating filter counts…' : '';
  const panel = catalogFilters.querySelector('.catalog-filters-panel');
  if (updating) panel.setAttribute('aria-busy', 'true');
  else panel.removeAttribute('aria-busy');
}

async function findLargeCatalogueMatches(query, requestId) {
  const catalogue = films;
  const { selection, addFilm } = createCatalogueSelectionFor(query);
  let index = 0;
  while (index < catalogue.length) {
    const deadline = catalogueTaskDeadline();
    do {
      addFilm(catalogue[index]);
      index += 1;
    } while (index < catalogue.length && performance.now() < deadline);
    if (index < catalogue.length) {
      await yieldToBrowser();
      if (requestId !== catalogueRenderRequest) return null;
    }
  }
  return selection;
}

async function updateLargeFacetCounts(query, requestId) {
  const catalogue = films;
  const { counts, addFilm } = createCatalogueFacetCounter(query);
  let index = 0;
  while (index < catalogue.length) {
    const deadline = catalogueTaskDeadline();
    do {
      addFilm(catalogue[index]);
      index += 1;
    } while (index < catalogue.length && performance.now() < deadline);
    if (index < catalogue.length) {
      await yieldToBrowser();
      if (requestId !== catalogueRenderRequest) return false;
    }
  }
  updateFacetOptionCounts(counts);
  updateLanguageOptionCounts(counts.languages);
  return true;
}

function updateFacetOptionCounts({ countries, decades, decadeTotal, genres, sourceLists, runtimes }) {
  countryIndexOptions.querySelectorAll('[data-country]').forEach((button) => {
    const count = countries.get(button.dataset.country) || 0;
    button.querySelector('small').textContent = count.toLocaleString();
    button.setAttribute('aria-label', `Filter by production country ${button.dataset.country}, ${count} ${count === 1 ? 'film' : 'films'}`);
  });
  decadeOptions.querySelectorAll('[data-decade]').forEach((button) => {
    const count = button.dataset.decade === '' ? decadeTotal : decades.get(Number(button.dataset.decade)) || 0;
    button.querySelector('.decade-option-count').textContent = count.toLocaleString();
  });
  genreOptions.querySelectorAll('.genre-option').forEach((option) => {
    const count = genres.get(option.querySelector('input').value) || 0;
    option.dataset.currentGenreCount = String(count);
    option.querySelector('.genre-option-count').textContent = count.toLocaleString();
  });
  sourceListOptions.querySelectorAll('.genre-option').forEach((option) => {
    option.querySelector('.genre-option-count').textContent = (sourceLists.get(option.dataset.sourceList) || 0).toLocaleString();
  });
  runtimeOptions.querySelectorAll('[data-runtime]').forEach((button) => {
    const count = runtimes.get(button.dataset.runtime) || 0;
    button.querySelector('.runtime-option-count').textContent = count.toLocaleString();
    button.setAttribute('aria-label', `${button.firstChild.textContent.trim()}, ${count} ${count === 1 ? 'film' : 'films'}`);
  });
}

function updateLanguageOptionCounts(counts) {
  languageIndexOptions.querySelectorAll('[data-language]').forEach((button) => {
    const count = counts.get(button.dataset.language) || 0;
    button.querySelector('small').textContent = count.toLocaleString();
    const label = button.querySelector('span')?.textContent || button.dataset.languageLabel;
    button.setAttribute('aria-label', `Filter by original language ${label}, ${count} ${count === 1 ? 'film' : 'films'}`);
  });
}

function setCountryIndexExpanded(expanded) {
  countryIndex.classList.toggle('is-expanded', expanded);
  countryIndexOptions.classList.toggle('is-expanded', expanded);
  countryIndexSearchControl.hidden = !expanded;
  if (!expanded) countryIndexSearch.value = '';
  countryIndexHeading.textContent = expanded ? 'Production countries' : 'Most common countries';
  countryIndexToggle.setAttribute('aria-expanded', String(expanded));
  countryIndexToggle.textContent = expanded ? `Show leading ${facetQuickPickLimit}` : `Show all ${countryAtlasSize} countries`;
  updateCountryIndexVisibility();
}

function updateCountryIndexVisibility() {
  const expanded = countryIndexOptions.classList.contains('is-expanded');
  const query = countryIndexSearch.value.trim().toLocaleLowerCase();
  let visibleCount = 0;
  countryIndexOptions.querySelectorAll('[data-country]').forEach((button, index) => {
    const inQuickPicks = index < facetQuickPickLimit;
    const matchesSearch = button.dataset.country.toLocaleLowerCase().includes(query);
    button.hidden = (!expanded && !inQuickPicks) || !matchesSearch;
    if (!button.hidden) visibleCount += 1;
  });
  countryIndexEmpty.hidden = !expanded || visibleCount > 0;
}

function setLanguageIndexExpanded(expanded) {
  languageIndex.classList.toggle('is-expanded', expanded);
  languageIndexOptions.classList.toggle('is-expanded', expanded);
  languageIndexSearchControl.hidden = !expanded;
  if (!expanded) languageIndexSearch.value = '';
  languageIndexHeading.textContent = expanded ? 'Original languages' : 'Most common languages';
  languageIndexToggle.setAttribute('aria-expanded', String(expanded));
  languageIndexToggle.textContent = expanded ? `Show leading ${facetQuickPickLimit}` : `Show all ${languageAtlasSize} languages`;
  updateLanguageIndexVisibility();
}

function setDecadeIndexExpanded(expanded) {
  decadeOptions.classList.toggle('is-expanded', expanded);
  decadeIndexToggle.setAttribute('aria-expanded', String(expanded));
  decadeIndexToggle.textContent = expanded ? 'Show leading decades' : `Show all ${availableDecades.length} decades`;
  updateDecadeIndexVisibility();
}

function updateDecadeIndexVisibility() {
  const expanded = decadeOptions.classList.contains('is-expanded');
  decadeOptions.querySelectorAll('[data-decade]').forEach((button) => {
    const value = button.dataset.decade;
    const isLeading = value === '' || leadingDecades.includes(Number(value));
    const isSelected = button.getAttribute('aria-pressed') === 'true';
    button.hidden = !expanded && !isLeading && !isSelected;
  });
}

function updateLanguageIndexVisibility() {
  const expanded = languageIndexOptions.classList.contains('is-expanded');
  const query = languageIndexSearch.value.trim().toLocaleLowerCase();
  let visibleCount = 0;
  languageIndexOptions.querySelectorAll('[data-language]').forEach((button, index) => {
    const inQuickPicks = index < facetQuickPickLimit;
    const matchesSearch = button.dataset.languageLabel.includes(query);
    button.hidden = (!expanded && !inQuickPicks) || !matchesSearch;
    if (!button.hidden) visibleCount += 1;
  });
  languageIndexEmpty.hidden = !expanded || visibleCount > 0;
}

const filterControls = createFilterControls({
  state,
  sources: () => availableSourceLists,
  elements: {
    sortSelect, countryIndexOptions, countryIndexSearch, languageIndexOptions, languageIndexSearch,
    posterDisplayButton, ledgerDisplayButton,
    decadeOptions, runtimeOptions, genreOptions, genreFilterSummary, clearGenresButton, selectedGenres,
    sourceListOptions, sourceListFilterSummary, catalogFilterCount, clearSourceListsButton, selectedSourceLists,
    mobileFilterActiveFilters, mobileFilterActiveCount, mobileFilterClearButton, mobileFilterCloseButton,
    activeViewTools, activeGenreFilters, activeDirectorFilters, activeSourceListFilters, searchInput,
  },
  actions: {
    toggleGenre, toggleDirector, toggleSourceList, setWatchFilter, setCountry, setLanguage, languageLabel, setDecade, setRuntime,
    setCountryIndexExpanded, setLanguageIndexExpanded,
  },
});
function syncControls() {
  filterControls.syncControls();
  updateGenreOptionVisibility();
  updateSourceListOptionVisibility();
}

function commitCatalogueChange() {
  state.visibleLimit = 40;
  syncControls();
  updateUrlState();
  render();
}

function buildGenreFilter() {
  const counts = new Map();
  films.forEach((film) => {
    [...new Set(Array.isArray(film.genres) ? film.genres : [])].forEach((genre) => {
      if (typeof genre === 'string' && genre.trim()) counts.set(genre, (counts.get(genre) || 0) + 1);
    });
  });
  availableGenres = [...counts.keys()].sort((left, right) => counts.get(right) - counts.get(left) || left.localeCompare(right));
  genreFilter.hidden = availableGenres.length === 0;
  genreOptions.replaceChildren();
  availableGenres.forEach((genre, index) => {
    const label = document.createElement('label');
    label.className = 'genre-option';
    label.dataset.catalogueRank = String(index);
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = genre;
    checkbox.addEventListener('change', () => toggleGenre(genre));
    const name = document.createElement('span');
    name.textContent = genre;
    const count = document.createElement('small');
    count.className = 'genre-option-count';
    count.textContent = counts.get(genre).toLocaleString();
    label.dataset.currentGenreCount = String(counts.get(genre));
    label.append(checkbox, name, count);
    genreOptions.append(label);
  });
  genreOptionsToggle.setAttribute('aria-expanded', 'false');
  genreOptionsToggle.hidden = availableGenres.length <= facetQuickPickLimit;
  genreSearchInput.value = '';
  updateGenreOptionVisibility();
  buildCatalogFilters();
  syncControls();
}

function buildCatalogFilters() {
  const sourceListCounts = new Map();
  for (const film of films) {
    for (const url of filmSourceListUrls(film)) {
      sourceListCounts.set(url, (sourceListCounts.get(url) || 0) + 1);
    }
  }
  sourceListLabelByUrl = sourceListLabelsForUrls([...sourceListCounts.keys()]);
  availableSourceLists = [...sourceListCounts]
    .map(([url, count]) => ({ url, count, label: sourceListLabelByUrl.get(url) }))
    .sort((left, right) => right.count - left.count || compareAlphabeticallyIgnoringThe(left.label, right.label));
  sourceListOptionsToggle.setAttribute('aria-expanded', 'false');
  sourceListOptionsToggle.hidden = availableSourceLists.length <= facetQuickPickLimit;
  sourceListSearch.value = '';
  state.sourceLists = canonicalSourceLists(state.sourceLists).sort(compareSourceListUrls);
  sourceListFilter.hidden = availableSourceLists.length === 0;
  sourceListOptions.replaceChildren(...availableSourceLists.map((sourceList) => {
    const option = document.createElement('label');
    option.className = 'genre-option';
    option.dataset.sourceList = sourceList.url;
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.value = sourceList.url;
    checkbox.addEventListener('change', () => toggleSourceList(sourceList.url));
    const name = document.createElement('span');
    name.textContent = sourceList.label;
    const count = document.createElement('small');
    count.className = 'genre-option-count';
    count.textContent = sourceList.count.toLocaleString();
    option.append(checkbox, name, count);
    return option;
  }));
  updateSourceListOptionVisibility();

  const countryCounts = new Map();
  films.forEach((film) => {
    [...new Set(Array.isArray(film.countries) ? film.countries : [])].forEach((country) => {
      if (typeof country === 'string' && country.trim()) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    });
  });
  const countries = [...countryCounts.keys()]
    .filter((country) => typeof country === 'string' && country.trim())
    .sort((left, right) => left.localeCompare(right));
  availableCountries = countries;
  const decadeCounts = new Map();
  films.forEach((film) => {
    const decade = filmDecade(film);
    if (decade !== null) decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
  });
  const decades = [...decadeCounts.keys()].sort((a, b) => a - b);
  availableDecades = decades;
  leadingDecades = [...decades]
    .sort((a, b) => decadeCounts.get(b) - decadeCounts.get(a) || b - a)
    .slice(0, 3)
    .sort((a, b) => a - b);
  const countryAtlas = [...countryCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
  countryAtlasSize = countryAtlas.length;
  countryIndexOptions.replaceChildren(...countryAtlas.map(([country, count], index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'country-index-option';
    button.hidden = index >= facetQuickPickLimit;
    button.dataset.country = country;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `Filter by production country ${country}, ${count} films`);
    const name = document.createElement('span');
    name.textContent = country;
    const total = document.createElement('small');
    total.textContent = count.toLocaleString();
    button.append(name, total);
    button.addEventListener('click', () => toggleCountry(country));
    return button;
  }));
  countryIndexToggle.hidden = countryAtlasSize <= facetQuickPickLimit;
  const allEras = document.createElement('button');
  allEras.type = 'button';
  allEras.className = 'decade-option decade-option-all';
  allEras.dataset.decade = '';
  allEras.setAttribute('aria-pressed', 'true');
  allEras.append(decadeOptionLabel('All eras', films.length));
  decadeOptions.replaceChildren(allEras, ...decades.map((decade) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'decade-option';
    button.dataset.decade = String(decade);
    button.setAttribute('aria-pressed', 'false');
    button.append(decadeOptionLabel(`${decade}s`, decadeCounts.get(decade)));
    return button;
  }));
  decadeIndexToggle.hidden = decades.length <= 3;
  setDecadeIndexExpanded(Boolean(state.decade && !leadingDecades.includes(state.decade)));
  runtimeFilter.hidden = !films.some((film) => Number.isInteger(film.runtime_minutes) && film.runtime_minutes > 0);
  runtimeFilter.closest('.runtime-filter-group').hidden = runtimeFilter.hidden;
  const selectedCountryIndex = countryAtlas.findIndex(([country]) => country === state.country);
  setCountryIndexExpanded(selectedCountryIndex >= facetQuickPickLimit);
  availableDirectors = [...new Set(films.flatMap((film) => Array.isArray(film.directors) ? film.directors : []))]
    .filter((director) => typeof director === 'string' && director.trim())
    .sort((left, right) => left.localeCompare(right));
  updateUrlState({ replace: true });
}

function decadeOptionLabel(label, count) {
  const name = document.createElement('span');
  name.className = 'decade-option-label';
  name.textContent = label;
  const total = document.createElement('small');
  total.className = 'decade-option-count';
  total.textContent = count.toLocaleString();
  const fragment = document.createDocumentFragment();
  fragment.append(name, total);
  return fragment;
}

function scoreMeterFor(film, className) {
  const score = Number(film.liked_in) || 0;
  const meter = document.createElement('span');
  meter.className = className;
  meter.setAttribute('aria-hidden', 'true');
  meter.style.setProperty('--score-share', `${Math.max(0, Math.min(100, (score / currentHighestScore) * 100))}%`);
  meter.append(document.createElement('span'));
  return meter;
}

function updateGenreOptionVisibility() {
  const query = genreSearchInput.value.trim().toLocaleLowerCase();
  const options = [...genreOptions.querySelectorAll('.genre-option')];
  let visibleCount = 0;
  const expanded = genreOptionsToggle.getAttribute('aria-expanded') === 'true';
  options.forEach((option, index) => {
    const matches = option.querySelector('input').value.toLocaleLowerCase().includes(query);
    const selected = state.genres.includes(option.querySelector('input').value);
    option.hidden = !matches || (!query && !expanded && index >= facetQuickPickLimit && !selected);
    if (matches) visibleCount += 1;
  });
  genreOptionsToggle.hidden = options.length <= facetQuickPickLimit || Boolean(query);
  genreOptionsToggle.textContent = expanded ? `Show top ${facetQuickPickLimit}` : `Show all ${options.length.toLocaleString()} genres`;
  genreEmptyState.hidden = visibleCount > 0;
}

function sortGenreOptionsByCurrentCount() {
  const options = [...genreOptions.querySelectorAll('.genre-option')];
  const catalogueRank = (option) => Number(option.dataset.catalogueRank) || 0;
  const count = (option) => Number(option.dataset.currentGenreCount) || 0;
  const selected = options.filter((option) => state.genres.includes(option.querySelector('input').value));
  const unselected = options.filter((option) => !state.genres.includes(option.querySelector('input').value));
  selected.sort((left, right) => catalogueRank(left) - catalogueRank(right));
  unselected.sort((left, right) => count(right) - count(left) || catalogueRank(left) - catalogueRank(right));
  genreOptions.replaceChildren(...selected, ...unselected);
  updateGenreOptionVisibility();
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
    : [...state.sourceLists, url].sort(compareSourceListUrls);
  commitCatalogueChange();
}

function updateSourceListOptionVisibility() {
  const query = sourceListSearch.value.trim().toLocaleLowerCase();
  let visibleCount = 0;
  const options = [...sourceListOptions.querySelectorAll('.genre-option')];
  const expanded = sourceListOptionsToggle.getAttribute('aria-expanded') === 'true';
  options.forEach((option, index) => {
    const matches = option.querySelector('span').textContent.toLocaleLowerCase().includes(query);
    const selected = state.sourceLists.includes(option.dataset.sourceList);
    option.hidden = !matches || (!query && !expanded && index >= facetQuickPickLimit && !selected);
    if (matches) visibleCount += 1;
  });
  sourceListOptionsToggle.hidden = options.length <= facetQuickPickLimit || Boolean(query);
  sourceListOptionsToggle.textContent = expanded ? `Show top ${facetQuickPickLimit}` : `Show all ${options.length.toLocaleString()} lists`;
  sourceListEmpty.hidden = visibleCount > 0;
}

function scrollBehaviorForActivation(event) {
  return event?.detail > 0 && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ? 'smooth'
    : 'auto';
}

function focusCollectionTitleAfterFilter() {
  const collectionTitle = document.querySelector('#collection-title');
  collectionTitle.focus({ preventScroll: true });
  collectionTitle.scrollIntoView({ behavior: 'auto', block: 'start' });
}

function toggleDirector(director) {
  state.directors = state.directors.includes(director)
    ? state.directors.filter((selected) => selected !== director)
    : [...state.directors, director].sort((left, right) => left.localeCompare(right));
  commitCatalogueChange();
  focusCollectionTitleAfterFilter();
}

function setCountry(country) {
  state.country = country;
  commitCatalogueChange();
}

function setWatchFilter(filter) {
  window.clearTimeout(searchUrlTimer);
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
  state.decade = decade === '' ? '' : Number(decade);
  commitCatalogueChange();
}

function setRuntime(runtime) {
  state.runtime = runtime;
  commitCatalogueChange();
}

function setView(view) {
  state.view = view === 'ledger' ? 'ledger' : 'posters';
  savePreferences({ view: state.view });
  commitCatalogueChange();
}

function updateUrlState({ replace = false } = {}) {
  const query = searchInput.value.trim();
  state.query = query;
  const url = urlForState(window.location.href, {
    filter: state.filter, sort: state.sort, genres: state.genres, directors: state.directors,
    sourceLists: state.sourceLists, country: state.country, language: state.language, decade: state.decade, runtime: state.runtime, view: state.view,
  }, query);
  searchInput.dataset.queryMissingFromUrl = String(Boolean(query && !url.searchParams.has('q')));
  const urlFacets = parseUrlState(url.search);
  const repeatedFacetsDiffer = ['genres', 'directors', 'sourceLists'].some((key) =>
    JSON.stringify(urlFacets[key]) !== JSON.stringify(state[key]));
  const singleFacetsDiffer = ['filter', 'country', 'language', 'decade', 'runtime', 'view'].some((key) =>
    urlFacets[key] !== state[key]);
  searchInput.dataset.filtersMissingFromUrl = String(repeatedFacetsDiffer || singleFacetsDiffer || urlFacets.sort !== state.sort);
  updateSearchScopeCount(Number(searchInput.dataset.searchScopeCount) || 0);
  if (url.href === window.location.href) return;
  const method = replace ? 'replaceState' : 'pushState';
  if (method === 'pushState') filmNavigation?.rememberPosition();
  const prior = window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
  window.history[method]({ ...prior, reelrank: { ...(prior.reelrank || {}), visibleLimit: state.visibleLimit, scrollY: window.scrollY } }, '', url);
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
  // Keep the previous committed view in history while the live query replaces
  // the current entry, so Back returns to the prior view instead of each pause.
    window.history.pushState(entryMetadata(window.history.state, state.visibleLimit, window.scrollY), '', window.location.href);
}

function commitSearchEdit() {
  window.clearTimeout(searchUrlTimer);
  if (!state.searchEditing) return;
  updateUrlState({ replace: true });
  state.searchEditing = false;
}

function restoreUrlState() {
  window.clearTimeout(searchUrlTimer);
  state.searchEditing = false;
  Object.assign(state, parseUrlState(window.location.search));
  searchInput.value = state.query;
  state.sourceLists = canonicalSourceLists(state.sourceLists);
  const entry = window.history.state?.reelrank;
  state.visibleLimit = Number.isSafeInteger(entry?.visibleLimit) ? Math.max(40, entry.visibleLimit) : 40;
  syncControls();
  const rendered = render();
  if (Number.isFinite(entry?.scrollY)) requestAnimationFrame(() => window.scrollTo({ top: entry.scrollY, behavior: 'instant' }));
  return rendered;
}

function captureSavedView() {
  return {
    query: searchInput.value.trim(), filter: state.filter, sort: state.sort,
    genres: [...state.genres], directors: [...state.directors], sourceLists: [...state.sourceLists],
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

function safeUrl(value, allowedHosts) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !allowedHosts.some((host) => url.hostname === host || url.hostname.endsWith(`.${host}`))) return '';
    return url.href;
  } catch {
    return '';
  }
}

function listLabel(value) {
  return sourceListLabelByUrl.get(value)
    || sourceListLabelForUrl(value);
}

function compareSourceListUrls(left, right) {
  return compareAlphabeticallyIgnoringThe(listLabel(left), listLabel(right)) || left.localeCompare(right);
}

function sourceListUrl(value) {
  const safeListUrl = safeUrl(value, ['letterboxd.com']);
  if (!safeListUrl) return '';
  const url = new URL(safeListUrl);
  if (url.hostname === 'www.letterboxd.com') url.hostname = 'letterboxd.com';
  url.search = '';
  url.hash = '';
  url.pathname = normalizePercentEncoding(`${url.pathname.replace(/\/+$/, '')}/`);
  if (!/^\/[^/]+\/list\/[^/]+\/$/.test(url.pathname)) return '';
  return url.href;
}

function canonicalSourceLists(values, normalize = sourceListUrl) {
  return [...new Set(values.map(normalize).filter(Boolean))];
}

function prepareFilmsWithSourceLists(records, sourceLists) {
  if (isLocalDevHost() && selectedDevDataMode() === '100000' && records.every((film) => Array.isArray(film._sourceListUrls))) return records;
  const canonicalListUrls = new Map();
  const normalize = (url) => {
    if (!canonicalListUrls.has(url)) canonicalListUrls.set(url, sourceListUrl(url));
    return canonicalListUrls.get(url);
  };
  return records.map((film) => {
    const urls = film._sourceListUrls ?? film.list_ids.map((id) => sourceLists[id]);
    return { ...film, _sourceListUrls: canonicalSourceLists(urls, normalize) };
  });
}

function filmSourceListUrls(film) {
  return film._sourceListUrls;
}

function formatEditionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

function editionColophonFor(catalogue) {
  const decadeCounts = new Map();
  const countryCounts = new Map();
  catalogue.forEach((film) => {
    const decade = filmDecade(film);
    if (decade !== null) decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
    [...new Set(Array.isArray(film.countries) ? film.countries : [])].forEach((country) => {
      if (typeof country === 'string' && country.trim()) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    });
  });
  const leadingDecade = [...decadeCounts].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0];
  const leadingCountry = [...countryCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
  return {
    decade: leadingDecade ? `${leadingDecade[0]}s` : '',
    country: leadingCountry ? leadingCountry[0] : '',
  };
}

function programmeNoteFor(catalogue, selectedGenres = []) {
  const decadeCounts = new Map();
  const countryCounts = new Map();
  const genreCounts = new Map();
  catalogue.forEach((film) => {
    const decade = filmDecade(film);
    if (decade !== null) decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
    [...new Set(Array.isArray(film.countries) ? film.countries : [])].forEach((country) => {
      if (typeof country === 'string' && country.trim()) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    });
    [...new Set(Array.isArray(film.genres) ? film.genres : [])].forEach((genre) => {
      if (typeof genre === 'string' && genre.trim()) genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
    });
  });
  const leadingDecade = [...decadeCounts].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0];
  const leadingCountry = [...countryCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
  const leadingGenre = [...genreCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
  const details = [
    leadingGenre && !selectedGenres.includes(leadingGenre[0]) ? `Most common genre: ${leadingGenre[0]}` : '',
    leadingDecade ? `Most represented decade: ${leadingDecade[0]}s` : '',
    leadingCountry ? `Most common country: ${leadingCountry[0]}` : '',
  ].filter(Boolean);
  return `${catalogue.length.toLocaleString()} ${catalogue.length === 1 ? 'film' : 'films'}${details.length ? ` · ${details.join(' · ')}` : ''}`;
}

function catalogueFiltersFor(query) {
  const { genres, directors, sourceLists, country, language, decade, runtime } = state;
  return { query, genres, directors, sourceLists, country, language, decade, runtime };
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
        if (!searchListLabels.has(url)) searchListLabels.set(url, listLabel(url));
        return searchListLabels.get(url);
      });
      searchText = buildSearchText(film, labels);
      searchTextByFilm.set(film, searchText);
    }
  }
  return matchesFilm(film, filters, sourceLists, [], searchText);
}

function languageLabel(code) {
  return formatLanguageLabel(code, 'en');
}

function renderLanguageOptions(contextCounts) {
  const focusedCode = languageIndexOptions.contains(document.activeElement) ? document.activeElement.dataset.language : undefined;
  if (!contextCounts) {
    const { counts, addLanguage } = createCatalogueFacetCounter(searchInput.value.trim().toLocaleLowerCase());
    films.forEach(addLanguage);
    contextCounts = counts.languages;
  }

  const atlas = [...countLanguages(films)]
    .map(([code, total]) => ({ code, total, label: languageLabel(code) }))
    .sort((left, right) => right.total - left.total || left.label.localeCompare(right.label));
  languageAtlasSize = atlas.length;
  languageIndex.hidden = atlas.length === 0;
  languageIndexToggle.hidden = atlas.length <= facetQuickPickLimit;
  let focusReplacement;
  languageIndexOptions.replaceChildren(...atlas.map((language, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'country-index-option';
    button.hidden = index >= facetQuickPickLimit;
    button.dataset.language = language.code;
    if (language.code === focusedCode) focusReplacement = button;
    button.dataset.languageLabel = language.label.toLocaleLowerCase();
    button.setAttribute('aria-pressed', String(language.code === state.language));
    const name = document.createElement('span');
    name.textContent = language.label;
    button.append(name, document.createElement('small'));
    button.addEventListener('click', () => toggleLanguage(language.code));
    return button;
  }));
  updateLanguageOptionCounts(contextCounts);
  const selectedIndex = atlas.findIndex((language) => language.code === state.language);
  const wasExpanded = languageIndexOptions.classList.contains('is-expanded');
  setLanguageIndexExpanded(selectedIndex >= facetQuickPickLimit || wasExpanded);
  if (focusReplacement && !focusReplacement.hidden) focusReplacement.focus({ preventScroll: true });
  else if (focusedCode !== undefined) languageIndex.closest('details')?.querySelector('summary')?.focus({ preventScroll: true });
}

function matchesWatchFilter(film, filter = state.filter) {
  return filter === 'all' || (filter === 'watched' ? film.watched : !film.watched);
}

function updateWatchFilterCounts({ watchedCount, unwatchedCount }) {
  document.querySelector('#unwatched-tab-count').textContent = unwatchedCount.toLocaleString();
  document.querySelector('#watched-tab-count').textContent = watchedCount.toLocaleString();
  document.querySelector('#all-tab-count').textContent = (watchedCount + unwatchedCount).toLocaleString();
}

function cardFor(film, index) {
  let card = filmCardByFilm.get(film);
  if (!card) {
    card = createFilmCard(film, index, {
      films, state, safeUrl, makeLink, directorCreditFor, countryRuntimeMetaFor,
      scoreMeterFor, genreChipFor, filmDetailButtonFor, filmAppearanceCountFor,
      getFilmDetailUrl: currentFilmDetailUrl,
      openFilmDetails: openFilmDetailsFromUi,
    });
    filmCardByFilm.set(film, card);
  }
  updateFilmCard(card, film, index, state, rankByFilm.get(film) + 1, currentHighestScore, currentFilmDetailUrl, genreChipFor);
  return card;
}

function compareFilms(left, right, sort = state.sort) {
  return sort === 'relevance' && searchInput.value.trim()
    ? compareRelevance(left, right, searchInput.value, rankByFilm)
    : compareCatalogFilms(left, right, sort === 'relevance' ? 'rank' : sort, rankByFilm);
}

function updateBackToFiltersVisibility() {
  const controls = document.querySelector('#collection-controls');
  const bounds = controls.getBoundingClientRect();
  const actionsBounds = document.querySelector('.catalogue-actions').getBoundingClientRect();
  const controlsHavePassed = bounds.bottom <= 0 && actionsBounds.bottom <= 0;
  const inLedger = !filmLedgerView.hidden;
  const hidden = currentShownCount === 0 || !controlsHavePassed;
  let floatingHidden = hidden || inLedger;
  if (!floatingHidden) {
    backToFiltersButton.hidden = false;
    if (document.activeElement !== backToFiltersButton) {
      const shortcut = backToFiltersButton.getBoundingClientRect();
      floatingHidden = [...document.querySelectorAll('#main-content a[href], #main-content button:not([disabled]), #main-content summary, #main-content input, #main-content select, #main-content textarea, #main-content [tabindex="0"]')]
        .some((element) => {
          if (element === backToFiltersButton || element === ledgerBackToFiltersButton || element.closest('.film-detail-dialog, .poster-viewer-dialog')) return false;
          const style = getComputedStyle(element);
          if (style.visibility === 'hidden' || style.pointerEvents === 'none' || !element.getClientRects().length) return false;
          const bounds = element.getBoundingClientRect();
          return bounds.left < shortcut.right && bounds.right > shortcut.left && bounds.top < shortcut.bottom && bounds.bottom > shortcut.top;
        });
    }
  }
  if (backToFiltersButton.hidden !== floatingHidden) backToFiltersButton.hidden = floatingHidden;
  const ledgerShortcutHidden = hidden || !inLedger;
  if (ledgerBackToFiltersButton.hidden !== ledgerShortcutHidden) ledgerBackToFiltersButton.hidden = ledgerShortcutHidden;
  ledgerBackToFiltersButton.parentElement.hidden = ledgerShortcutHidden;
}

function updateLedgerOverflowHint() {
  const ledger = document.querySelector('#film-ledger-view');
  const scroll = ledger.querySelector('.film-ledger-scroll');
  const hasOverflow = !ledger.hidden && scroll.scrollWidth > scroll.clientWidth + 1;
  ledger.classList.toggle('has-horizontal-overflow', hasOverflow);
  if (hasOverflow) scroll.setAttribute('aria-describedby', 'film-ledger-scroll-hint');
  else scroll.removeAttribute('aria-describedby');
}

filmLedgerView.querySelector('.film-ledger-scroll').addEventListener('focusin', (event) => {
  if (document.documentElement.dataset.inputModality !== 'keyboard') return;
  const target = event.target.closest('a, button, [tabindex]');
  if (!target) return;
  window.requestAnimationFrame(() => {
    if (document.activeElement !== target) return;
    const scroll = filmLedgerView.querySelector('.film-ledger-scroll');
    const scrollBounds = scroll.getBoundingClientRect();
    const targetBounds = target.getBoundingClientRect();
    const shortcut = ledgerBackToFiltersButton.parentElement;
    const shortcutBounds = shortcut.getBoundingClientRect();
    const shortcutIsPinned = !shortcut.hidden && shortcutBounds.top <= 0 && shortcutBounds.bottom > 0;
    const safeTop = shortcutIsPinned ? Math.max(scrollBounds.top, shortcutBounds.bottom + 8) : scrollBounds.top + 8;
    const block = targetBounds.top < safeTop ? 'start' : targetBounds.bottom > scrollBounds.bottom ? 'end' : 'nearest';
    const inline = targetBounds.left < scrollBounds.left ? 'start' : targetBounds.right > scrollBounds.right ? 'end' : 'nearest';
    target.scrollIntoView({ block, inline, behavior: 'instant' });
  });
});

function updateBackToFiltersLabel() {
  const filterLabel = state.filter === 'all' ? 'All films' : `${state.filter[0].toLocaleUpperCase()}${state.filter.slice(1)}`;
  const viewDescription = [
    `${filterLabel} filter`,
    state.genres.length ? `genres ${state.genres.join(' and ')}` : '',
    state.directors.length ? `directors ${state.directors.join(' or ')}` : '',
    state.sourceLists.length ? `source lists ${state.sourceLists.map((url) => sourceListLabel(url, availableSourceLists)).join(' or ')}` : '',
    state.country ? `country ${state.country}` : '',
    state.language ? `original language ${languageLabel(state.language === 'unknown' ? '' : state.language)}` : '',
    state.decade !== '' ? `decade ${state.decade}s` : '',
    state.runtime ? `running time ${state.runtime === 'under-90' ? 'under 90 minutes' : state.runtime === '90-120' ? '90 to 120 minutes' : 'over 120 minutes'}` : '',
    searchInput.value.trim() ? `search ${searchInput.value.trim()}` : '',
    state.sort !== 'rank' ? `sorted by ${sortSelect.options[sortSelect.selectedIndex].text}` : '',
  ].filter(Boolean).join(', ');
  const label = `Showing ${currentShownCount} of ${currentMatchCount} matching films. ${viewDescription}. Return to search and filters.`;
  backToFiltersButton.setAttribute('aria-label', label);
  ledgerBackToFiltersButton.setAttribute('aria-label', label);
}

function makeLink(label, href, className = '') {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.setAttribute('aria-label', `${label}, opens in a new tab`);
  if (className) link.className = className;
  return link;
}

function genreChipFor(genre) {
  const tag = document.createElement('button');
  tag.type = 'button';
  tag.className = 'genre-tag';
  tag.dataset.genre = genre;
  setGenreLabel(tag, genre);
  tag.setAttribute('aria-label', `Filter by ${genre}`);
  tag.setAttribute('aria-pressed', String(state.genres.includes(genre)));
  tag.addEventListener('click', () => {
    toggleGenre(genre);
    focusCollectionTitleAfterFilter();
  });
  return tag;
}

function directorCreditFor(directors, className, beforeFilter) {
  if (!directors.length) return null;
  const credit = document.createElement('p');
  credit.className = className;
  credit.dir = 'ltr';
  credit.append(document.createTextNode('Directed by '));
  const initialCount = Math.min(2, directors.length);
  let visibleCount = initialCount;
  const appendDirector = (director, index) => {
    const before = credit.querySelector('.director-more-button');
    if (index) credit.insertBefore(document.createTextNode(', '), before);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'director-filter';
    button.dataset.director = director;
    button.textContent = director;
    button.dir = 'auto';
    button.title = director;
    button.setAttribute('aria-pressed', String(state.directors.includes(director)));
    button.setAttribute('aria-label', `Filter by director ${director}`);
    button.addEventListener('click', () => {
      beforeFilter?.();
      toggleDirector(director);
    });
    credit.insertBefore(button, before);
    return button;
  };
  directors.slice(0, initialCount).forEach(appendDirector);
  if (directors.length > initialCount) {
    const more = document.createElement('button');
    more.type = 'button';
    more.className = 'director-more-button';
    const updateMoreLabel = () => {
      const remaining = directors.length - visibleCount;
      const nextBatch = Math.min(filmMetadataBatchSize, remaining);
      more.textContent = remaining ? `Show ${nextBatch} more` : 'Show fewer';
      more.setAttribute('aria-label', remaining
        ? `Show ${nextBatch} more ${nextBatch === 1 ? 'director' : 'directors'}; ${remaining} remaining for ${directors[0]}`
        : 'Show fewer directors');
    };
    updateMoreLabel();
    more.setAttribute('aria-expanded', 'false');
    more.addEventListener('click', () => {
      let firstAddedDirector = null;
      if (visibleCount < directors.length) {
        const end = Math.min(directors.length, visibleCount + filmMetadataBatchSize);
        for (let index = visibleCount; index < end; index += 1) {
          const button = appendDirector(directors[index], index);
          button.dataset.extra = 'true';
          firstAddedDirector ||= button;
        }
        visibleCount = end;
      } else {
        credit.querySelectorAll('.director-filter[data-extra="true"]').forEach((button) => {
          button.previousSibling?.remove();
          button.remove();
        });
        visibleCount = initialCount;
      }
      const expanded = visibleCount > initialCount;
      credit.classList.toggle('is-expanded', expanded);
      more.setAttribute('aria-expanded', String(expanded));
      updateMoreLabel();
      if (expanded) firstAddedDirector?.focus();
    });
    credit.append(more);
  }
  return credit;
}

function languageNameFor(languageCode) {
  return languageCode ? formatLanguageLabel(languageCode) : '';
}

function originalFilmFactsFor(film) {
  const originalTitle = typeof film.original_title === 'string' ? film.original_title.trim() : '';
  const canonicalCode = canonicalLanguageCode(film.original_language);
  const languageCode = canonicalCode === 'unknown' ? '' : canonicalCode;
  const hasDistinctTitle = originalTitle && originalTitle.localeCompare(film.title || '', undefined, { sensitivity: 'accent' }) !== 0;
  const hasNonEnglishLanguage = languageCode && languageCode.toLocaleLowerCase().split('-')[0] !== 'en';
  if (!hasDistinctTitle && !hasNonEnglishLanguage) return null;
  const languageName = languageNameFor(canonicalCode);
  const facts = document.createElement('dl');
  facts.className = 'original-film-facts';
  if (hasDistinctTitle) {
    const titleLabel = document.createElement('dt');
    titleLabel.textContent = 'Original title';
    const titleValue = document.createElement('dd');
    if (hasNonEnglishLanguage) titleValue.lang = languageCode;
    titleValue.textContent = originalTitle;
    facts.append(titleLabel, titleValue);
  }
  if (hasNonEnglishLanguage) {
    const languageLabel = document.createElement('dt');
    languageLabel.textContent = 'Original language';
    const languageValue = document.createElement('dd');
    languageValue.textContent = `${languageName} (${languageCode.toUpperCase()})`;
    facts.append(languageLabel, languageValue);
  }
  return facts;
}

function countryRuntimeMetaFor(film, className, { beforeFilter } = {}) {
  const countries = [...new Set(Array.isArray(film.countries) ? film.countries.filter((name) => typeof name === 'string' && name.trim()) : [])];
  const runtime = Number.isInteger(film.runtime_minutes) && film.runtime_minutes > 0 ? film.runtime_minutes : null;
  if (!countries.length && !runtime) return null;

  const meta = document.createElement('p');
  meta.className = className;
  if (countries.length) {
    const countryGroup = document.createElement('span');
    countryGroup.className = 'cinephile-country-group';
    countryGroup.setAttribute('role', 'group');
    countryGroup.setAttribute('aria-label', `Production countries for ${film.title}`);
    const countryButtonFor = (country, className, tabIndex = 0) => {
      const button = document.createElement('button');
      button.className = className;
      button.type = 'button';
      const label = document.createElement('span');
      label.textContent = country;
      button.append(label);
      button.dataset.country = country;
      button.tabIndex = tabIndex;
      button.setAttribute('aria-label', `Filter by production country ${country}`);
      button.setAttribute('aria-pressed', String(state.country === country));
      button.addEventListener('click', (event) => {
        beforeFilter?.();
        toggleCountry(country);
      });
      return button;
    };
    const primaryCountry = countryButtonFor(countries[0], 'cinephile-country-primary country-filter-button');
    countryGroup.append(primaryCountry);

    if (countries.length > 1) {
      countryGroup.classList.add('has-more');
      const extraCountries = document.createElement('span');
      extraCountries.className = 'cinephile-country-extra';
      extraCountries.setAttribute('aria-hidden', 'true');
      extraCountries.inert = true;
      const toggle = document.createElement('button');
      toggle.className = 'country-more-button';
      toggle.dir = 'ltr';
      toggle.type = 'button';
      toggle.setAttribute('aria-expanded', 'false');
      let visibleCount = 1;
      const updateCountryToggle = () => {
        const remaining = countries.length - visibleCount;
        const nextBatch = Math.min(filmMetadataBatchSize, remaining);
        toggle.textContent = remaining ? `+${remaining}` : 'Show fewer';
        toggle.setAttribute('aria-label', remaining
          ? `Show ${nextBatch} more ${nextBatch === 1 ? 'country' : 'countries'}; ${remaining} remaining for ${film.title}`
          : `Show fewer countries for ${film.title}`);
      };
      updateCountryToggle();
      toggle.addEventListener('click', () => {
        if (visibleCount < countries.length) {
          const end = Math.min(countries.length, visibleCount + filmMetadataBatchSize);
          for (let index = visibleCount; index < end; index += 1) {
            if (index > 1) extraCountries.append(document.createTextNode(', '));
            extraCountries.append(countryButtonFor(countries[index], 'country-filter-button', -1));
          }
          visibleCount = end;
        } else {
          extraCountries.replaceChildren();
          visibleCount = 1;
        }
        const expanded = visibleCount > 1;
        extraCountries.setAttribute('aria-hidden', String(!expanded));
        extraCountries.inert = !expanded;
        extraCountries.querySelectorAll('.country-filter-button').forEach((button) => {
          button.tabIndex = expanded ? 0 : -1;
        });
        meta.classList.toggle('is-expanded', expanded);
        countryGroup.classList.toggle('is-expanded', expanded);
        toggle.setAttribute('aria-expanded', String(expanded));
        updateCountryToggle();
      });
      countryGroup.append(toggle, extraCountries);
    }
    meta.append(countryGroup);
  }

  if (runtime) {
    const runtimeLabel = document.createElement('span');
    runtimeLabel.className = 'cinephile-runtime';
    const formattedRuntime = runtimeLabelFor(runtime);
    runtimeLabel.textContent = formattedRuntime;
    runtimeLabel.title = `${runtime.toLocaleString()} minutes`;
    runtimeLabel.setAttribute('aria-label', `${runtime.toLocaleString()} minutes (${formattedRuntime})`);
    meta.append(runtimeLabel);
  }
  return meta;
}

function sourceListNotesFor(film, visibleCount = 4) {
  const sourceListUrls = filmSourceListUrls(film);
  if (!sourceListUrls.length) return null;
  const section = document.createElement('section');
  section.className = 'film-note-section film-note-sources';
  section.tabIndex = -1;
  section.setAttribute('aria-label', `Source lists containing ${film.title}`);
  const heading = document.createElement('h4');
  heading.textContent = `${sourceListUrls.length.toLocaleString()} linked source ${sourceListUrls.length === 1 ? 'list' : 'lists'}`;
  const list = document.createElement('ol');
  list.className = 'list-links film-note-list-links';
  const entries = sourceListUrls.map((url) => {
    const item = document.createElement('li');
    item.append(makeLink(listLabel(url), url));
    return item;
  });
  list.append(...entries.slice(0, visibleCount));
  const hiddenEntries = entries.slice(visibleCount);
  hiddenEntries.forEach((entry) => {
    entry.hidden = true;
    list.append(entry);
  });
  section.append(heading, list);
  if (hiddenEntries.length) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'list-links-toggle';
    toggle.textContent = `Show all ${sourceListUrls.length.toLocaleString()} lists`;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') !== 'true';
      hiddenEntries.forEach((entry) => { entry.hidden = !expanded; });
      toggle.setAttribute('aria-expanded', String(expanded));
      toggle.textContent = expanded ? 'Show fewer lists' : `Show all ${sourceListUrls.length.toLocaleString()} lists`;
      if (expanded) hiddenEntries[0]?.querySelector('a')?.focus();
    });
    section.append(toggle);
  }
  return section;
}

function filmProgrammeNotesFor(film, { includeOriginalFacts = true } = {}) {
  const notes = document.createElement('section');
  notes.className = 'film-notes';
  notes.setAttribute('aria-label', 'Film details');
  const body = document.createElement('div');
  body.className = 'film-notes-body';
  const synopsisText = film.detail_overview ?? film.overview;
  if (synopsisText) {
    const section = document.createElement('section');
    section.className = 'film-note-section';
    const heading = document.createElement('h4');
    heading.textContent = 'Synopsis';
    const synopsis = document.createElement('p');
    synopsis.className = 'film-note-synopsis';
    synopsis.textContent = synopsisText;
    section.append(heading, synopsis);
    body.append(section);
  }
  const originalFacts = includeOriginalFacts ? originalFilmFactsFor(film) : null;
  if (originalFacts) {
    const section = document.createElement('section');
    section.className = 'film-note-section';
    const heading = document.createElement('h4');
    const hasOriginalTitle = [...originalFacts.querySelectorAll('dt')]
      .some((label) => label.textContent === 'Original title');
    const hasOriginalLanguage = [...originalFacts.querySelectorAll('dt')]
      .some((label) => label.textContent === 'Original language');
    heading.textContent = hasOriginalTitle && hasOriginalLanguage
      ? 'Original title & language'
      : hasOriginalTitle ? 'Original title' : 'Original language';
    section.append(heading, originalFacts);
    body.append(section);
  }
  const sourceNotes = sourceListNotesFor(film);
  if (sourceNotes) body.append(sourceNotes);
  if (!body.childElementCount) return null;
  const heading = document.createElement('h3');
  heading.className = 'film-notes-heading';
  heading.textContent = 'Film details';
  notes.append(heading, body);
  return notes;
}

function currentFilmFor(film) {
  return findFilmByIdentifier(films, filmIdentifier(film)) || film;
}

function applyPosterUrl(film, url) {
  const current = currentFilmFor(film);
  for (const record of new Set([film, current])) {
    if (url === undefined) delete record.poster_url;
    else record.poster_url = url;
    filmCardByFilm.delete(record);
  }
  filmViews.updatePosterForFilm(current, url);
  render();
}

function resetPosterChoice(film) {
  const current = currentFilmFor(film);
  const choices = { ...(readPreferences().posterChoices || {}) };
  if (!Number.isSafeInteger(current.tmdb_id) || !Object.hasOwn(choices, String(current.tmdb_id))) return false;
  delete choices[String(current.tmdb_id)];
  if (!savePreferences({ posterChoices: choices })) return false;
  applyPosterUrl(film, originalPosterByFilm.get(current));
  return true;
}

function applyLocalPreferences({ view, posterChoices = {} } = {}) {
  if (view !== undefined) {
    state.view = view;
    syncControls();
    updateUrlState({ replace: true });
  }
  for (const film of films) {
    const original = originalPosterByFilm.get(film);
    const selected = Number.isSafeInteger(film.tmdb_id) ? posterChoices[String(film.tmdb_id)] : '';
    if (selected) film.poster_url = selected;
    else if (original === undefined) delete film.poster_url;
    else film.poster_url = original;
    filmCardByFilm.delete(film);
    filmViews.updatePosterForFilm(film, film.poster_url);
  }
  render();
}

const filmViews = createFilmViews({
  getFilms: () => films,
  state,
  safeUrl,
  makeLink,
  directorCreditFor,
  countryRuntimeMetaFor,
  scoreMeterFor,
  genreChipFor,
  filmDetailButtonFor,
  filmAppearanceCountFor,
  toggleDirector,
  toggleGenre,
  focusCollectionTitleAfterFilter,
  originalFilmFactsFor,
  sourceListNotesFor,
  filmProgrammeNotesFor,
  filmDetailContent,
  filmDetailDialog,
  lockModalScroll,
  unlockModalScroll,
  registerBackdropDismiss,
  posterViewerDialog,
  posterViewerImage,
  posterViewerTitle,
  posterViewerCaption,
  posterViewerZoom,
  posterViewerClose,
  posterViewerStatus,
  posterViewerFeedback,
  posterViewerRetry,
  posterViewerGalleryRetry,
  posterViewerGallery,
  getSnapshotRefreshedAt: () => snapshotRefreshedAt,
  getPosterGalleryUrl: () => posterGalleryUrl,
  loadFilmDetails: (film, options = {}) => loadFilmDetailShard(film, activeSnapshot, options),
  rememberPosterChoice: (film, url) => {
    const current = currentFilmFor(film);
    if (!Number.isSafeInteger(current.tmdb_id)) return false;
    const choices = { ...(readPreferences().posterChoices || {}), [String(current.tmdb_id)]: url };
    if (!savePreferences({ posterChoices: choices })) return false;
    applyPosterUrl(film, url);
    return true;
  },
  resetPosterChoice,
  hasPosterChoice: (film) => {
    const current = currentFilmFor(film);
    return Number.isSafeInteger(current.tmdb_id)
      && Object.hasOwn(readPreferences().posterChoices || {}, String(current.tmdb_id));
  },
  onFilmDetailChange: (film) => {
    filmNavigation.updateFilmUrl(film);
  },
  getFilmShareUrl: (film) => {
    if (isLocalDevHost() && selectedDevDataMode() && selectedDevDataMode() !== 'demo') {
      return { url: '', shareable: false, localFixture: true, omitted: [] };
    }
    const share = programmeShare(window.location.href, state, searchInput.value, availableSourceLists, publicSiteUrl);
    const shared = new URL(share.shareable ? share.url : share.reducedUrl);
    shared.searchParams.set('film', filmIdentifier(film));
    const bounded = fitStateUrlBudget(shared, { preserve: ['film'] });
    const omitted = programmeStateOmissions(bounded.href, state, searchInput.value);
    if (!share.shareable && omitted.length === 0) omitted.push('catalogue');
    return {
      url: bounded.href,
      selectionIncluded: omitted.length === 0 && share.shareable,
      omitted,
    };
  },
  getCurrentMatchingFilms: () => currentMatchingFilms,
});
filmNavigation = createFilmNavigation({
  browserWindow: window,
  getState: () => state,
  getFilms: () => films,
  getDialog: () => filmDetailDialog,
  openDetails: (film, options) => filmViews.openFilmDetails(film, options),
  dismissPosterViewer: filmViews.dismissPosterViewer,
  restoreCatalogue: restoreUrlState,
  findTrigger: (film, kind) => {
    const current = currentFilmFor(film);
    const key = filmIdentifier(current);
    const href = currentFilmDetailUrl(current).href;
    const triggers = [...document.querySelectorAll('.film-detail-trigger, .poster-link, .ledger-poster, .featured-film-poster, [data-film-opener]')]
      .filter((trigger) => (trigger.href === href || trigger.dataset.filmOpener === key) && trigger.getClientRects().length);
    return (kind && triggers.find((trigger) => trigger.classList.contains(kind)))
      || triggers.find((trigger) => trigger.classList.contains('film-detail-trigger'));
  },
  collectionTitle: () => document.querySelector('#collection-title'),
});

function filmDetailButtonFor(film) {
  const button = document.createElement('a');
  button.href = currentFilmDetailUrl(film).href;
  button.className = 'film-detail-trigger';
  button.textContent = 'Film details';
  button.setAttribute('aria-label', `Read film details for ${film.title}`);
  button.addEventListener('click', (event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault(); openFilmDetailsFromUi(film);
  });
  return button;
}

function filmAppearanceCountFor(film, className = 'film-count') {
  const likedListCount = Number(film.liked_in) || 0;
  const appearanceLabel = `${likedListCount.toLocaleString()} ${likedListCount === 1 ? 'list appearance' : 'list appearances'}`;
  const sourceLists = filmSourceListUrls(film);
  const count = document.createElement(sourceLists.length ? 'button' : 'p');
  if (count instanceof HTMLButtonElement) {
    count.type = 'button';
    count.dataset.filmOpener = filmIdentifier(film);
    const sourceListLabel = sourceLists.length === 1 ? 'linked source list' : 'linked source lists';
    count.setAttribute('aria-label', `View ${sourceLists.length.toLocaleString()} ${sourceListLabel} for ${film.title}; ${appearanceLabel}`);
    count.addEventListener('click', () => openFilmDetailsFromUi(film, { focusProvenance: true }));
  } else {
    count.setAttribute('aria-label', appearanceLabel);
  }
  count.className = className;
  const countValue = document.createElement('strong');
  countValue.textContent = likedListCount.toLocaleString();
  count.classList.toggle('has-long-count', countValue.textContent.length > 12);
  const countLabel = document.createElement('span');
  countLabel.textContent = likedListCount === 1 ? 'list appearance' : 'list appearances';
  count.append(countValue, countLabel, scoreMeterFor(film, className === 'featured-film-count' ? 'featured-score-meter' : 'film-score-meter'));
  return count;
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
  const key = JSON.stringify([largeCatalogueMatchKey(searchInput.value.trim()), state.sort, state.view]);
  const previous = renderedCatalogue;
  let firstNewFilmTarget = null;
  const append = appendResults && previous?.catalogue === films && previous.key === key
    && previous.shown.length > 0 && previous.shown.length < shown.length
    && previous.shown.every((film, index) => film === shown[index]);
  if (append) {
    const start = previous.shown.length;
    const next = shown.slice(start);
    const previousYear = filmYearFor(shown[start - 1]) || 'Year unknown';
    if (state.view === 'ledger') {
      const nextRows = filmViews.ledgerRowsFor(next, previousYear);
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
    filmLedgerRows.replaceChildren(...filmViews.ledgerRowsFor(shown));
  } else {
    if (state.sort === 'rank') {
      topBilledFeature.replaceChildren(...(highlighted.length ? [filmViews.featuredFilmFor(highlighted[0])] : []));
      topBilledGrid.replaceChildren(...highlighted.slice(1).map((film, index) => cardFor(film, index)));
    }
    grid.replaceChildren(...posterGridItemsFor(shown.slice(highlighted.length)));
  }
  renderedCatalogue = { catalogue: films, key, shown };
  return firstNewFilmTarget;
}

function programmeHeadingFor(query, matching) {
  const defaultRankedView = state.filter === 'all' && state.sort === 'rank' && !query && state.genres.length === 0 && state.directors.length === 0 && state.sourceLists.length === 0 && !state.country && !state.language && state.decade === '' && !state.runtime;
  if (defaultRankedView) return { eyebrow: 'Highest list counts', title: 'Most listed' };
  if (state.directors.length === 1) return { eyebrow: 'Filmography in this edition', title: state.directors[0] };
  if (state.directors.length > 1) return { eyebrow: 'Director selection', title: `${state.directors.length} selected directors` };
  if (state.sourceLists.length === 1) {
    const sourceList = availableSourceLists.find((item) => item.url === state.sourceLists[0]);
    return { eyebrow: sourceList ? 'From a liked list' : 'Unavailable source list', title: sourceListLabel(state.sourceLists[0], availableSourceLists) };
  }
  if (state.sourceLists.length > 1) return { eyebrow: 'Source-list selection', title: `${state.sourceLists.length} selected lists` };
  if (state.country && state.decade !== '') {
    return { eyebrow: 'Films by country and decade', title: `${state.country} · ${state.decade}s` };
  }
  if (state.country) return { eyebrow: 'Films by country', title: state.country };
  if (state.language) return { eyebrow: 'Films by original language', title: state.language === 'unknown' ? 'Unknown language' : languageNameFor(state.language) };
  if (state.decade !== '') return { eyebrow: 'Films by decade', title: `${state.decade}s` };
  if (state.runtime) {
    const title = state.runtime === 'under-90' ? 'Under 90 minutes' : state.runtime === '90-120' ? '90–120 minutes' : 'Over 120 minutes';
    return { eyebrow: 'By running time', title };
  }
  if (state.genres.length) {
    const title = state.genres.slice(0, 2).join(' · ');
    return { eyebrow: 'Genre selection', title: state.genres.length > 2 ? `${title} +${state.genres.length - 2}` : title };
  }
  if (query) {
    const phrase = searchInput.value.trim();
    return { eyebrow: 'Search results', title: graphemePrefix(phrase, 38) === phrase ? phrase : `${graphemePrefix(phrase, 35)}…` };
  }
  if (state.filter === 'watched') return { eyebrow: 'Watched collection', title: 'Films seen' };
  if (state.filter === 'unwatched') return { eyebrow: 'Unwatched films', title: 'Films to discover' };
  if (state.sort === 'year-newest') return { eyebrow: 'Sorted by year', title: 'Newest first' };
  if (state.sort === 'year-oldest') return { eyebrow: 'Sorted by year', title: 'Oldest first' };
  if (state.sort === 'title') return { eyebrow: 'Sorted by title', title: 'A–Z' };
  return { eyebrow: 'Current selection', title: `${matching.length.toLocaleString()} ${matching.length === 1 ? 'film' : 'films'}` };
}

const printProgramme = createProgrammePrinter({
  printFormatSelect,
  printProgrammeContainer,
  printProgrammeTitle,
  printProgrammeUsername,
  printProgrammeDate,
  printProgrammeContext,
  printProgrammeFilms,
  printProgrammeStatus,
  profileUsername: document.querySelector('#profile-username'),
  searchInput,
  getSelection: (query) => {
    const matching = films.filter((film) => matchesWatchFilter(film) && matchesSearchAndGenres(film, query));
    return { matching, title: programmeHeadingFor(query, matching).title, loadedCount: films.length, rankedCount: rankedTotal };
  },
  rankForFilm: (film) => rankByFilm.get(film) + 1,
  getState: () => state,
  getAvailableSourceLists: () => availableSourceLists,
  getSnapshotRefreshedAt: () => snapshotRefreshedAt,
  compareFilms,
  formatEditionDate,
  languageNameFor,
});

const directorFilmography = createDirectorFilmography({
  container: document.querySelector('#director-filmography'),
  compareByTitle: (left, right) => compareFilms(left, right, 'title'),
  openFilm: openFilmDetailsFromUi,
});

function updateProgrammeShare() {
  const next = programmeShare(window.location.href, state, searchInput.value, availableSourceLists, publicSiteUrl);
  if (next.url !== currentShare?.url || next.description !== currentShare?.description) {
    shareAttempt += 1;
    programmeShareStatus.textContent = '';
  }
  currentShare = next;
  programmeShareDescription.textContent = next.description;
  programmeShareUrl.value = next.url;
  programmeShareCopy.disabled = !next.shareable;
  programmeShareHelp.textContent = next.shareable
    ? 'Opens this selection with the same filters, sorting, and layout. Results follow the current catalogue.'
    : next.localFixture
      ? 'Local test data cannot be shared. Switch to Demo data to create a public link.'
      : 'This selection is too large to share faithfully. Shorten the search or remove filters to enable copying.';
  programmeShareStatus.textContent = next.shareable || next.localFixture ? '' : 'Copy is disabled because the link would show a different selection.';
}

programmeShareDetails.addEventListener('toggle', () => {
  if (programmeShareDetails.open) updateProgrammeShare();
});
programmeShareUrl.addEventListener('focus', () => programmeShareUrl.select());
programmeShareCopy.addEventListener('click', async () => {
  updateProgrammeShare();
  if (!currentShare?.shareable) return;
  const attempt = ++shareAttempt;
  const text = currentShare.url;
  try {
    await navigator.clipboard.writeText(text);
    if (attempt === shareAttempt) programmeShareStatus.textContent = 'View link copied.';
  } catch {
    if (attempt !== shareAttempt) return;
    programmeShareStatus.textContent = 'Select and copy the view link above.';
    programmeShareUrl.focus();
    programmeShareUrl.select();
  }
});

invalidatePreferencesUndo = bindSavedViewControls({
  readPreferences, savePreferences, replacePreferences, clearPreferences: preferences.clear,
  readUndo: preferences.readUndo, saveUndo: preferences.saveUndo, clearUndo: preferences.clearUndo,
  captureSavedView, applySavedView, getViewWithoutUrlOverride, applyLocalPreferences,
});

document.querySelector('#ranking-download').addEventListener('click', (event) => {
  if (event.currentTarget.hasAttribute('download')) return;
  event.preventDefault();
  downloadCatalogueCsv(films, sourceListsForDownload, 'reelrank-catalogue.csv');
});

document.querySelectorAll('.more-filter-group').forEach((group) => {
  group.addEventListener('toggle', () => {
    if (!group.open) return;
    document.querySelectorAll('.more-filter-group[open]').forEach((other) => {
      if (other !== group) other.open = false;
    });
  });
});

async function render({ sortGenresOnOpen = false, appendResults = false } = {}) {
  const requestId = ++catalogueRenderRequest;
  if (catalogFilterDialog.open) setMobileFilterCountPending();
  updateProgrammeShare();
  const query = searchInput.value.trim().toLocaleLowerCase();
  document.querySelector('#collection').classList.toggle('has-search-query', Boolean(query));
  searchResultPreview.hidden = true;
  searchPreviewFilm = null;
  const largeCatalogue = films.length > largeCatalogueThreshold;
  const relevanceOption = sortSelect.querySelector('option[value="relevance"]');
  if (relevanceOption) relevanceOption.disabled = !query;
  sortSelect.value = state.sort;
  clearQueryButton.hidden = !query;
  filterControls.renderActiveViewFilters();
  let selection;
  let sortKey = '';
  if (largeCatalogue) {
    const matchKey = largeCatalogueMatchKey(query);
    sortKey = JSON.stringify([matchKey, state.sort]);
    const needsLargeFacetCounts = catalogFilters.open && currentLargeFacetKey !== matchKey;
    document.querySelector('.catalogue-results').setAttribute('aria-busy', 'true');
    if (catalogFilters.open) setFilterCountsUpdating(needsLargeFacetCounts);
    if (matchKey === currentLargeMatch?.key) {
      selection = currentLargeMatch.selection;
    } else {
      matchingFilmsCount.textContent = `Searching ${films.length.toLocaleString()} films…`;
      document.querySelector('#results-announcement').textContent = `Searching ${films.length.toLocaleString()} films.`;
      selection = await findLargeCatalogueMatches(query, requestId);
      if (!selection || requestId !== catalogueRenderRequest) return;
      currentLargeMatch = { key: matchKey, selection };
      updateWatchFilterCounts(selection);
    }
    if (catalogFilters.open && currentLargeFacetKey !== matchKey) {
      if (!await updateLargeFacetCounts(query, requestId) || requestId !== catalogueRenderRequest) return;
      currentLargeFacetKey = matchKey;
    }
    if (sortGenresOnOpen) sortGenreOptionsByCurrentCount();
    if (needsLargeFacetCounts) setFilterCountsUpdating(false);
    document.querySelector('.catalogue-results').removeAttribute('aria-busy');
  } else {
    const { counts, addFilm } = createCatalogueFacetCounter(query);
    films.forEach(addFilm);
    renderLanguageOptions(counts.languages);
    const collector = createCatalogueSelectionFor(query);
    films.forEach(collector.addFilm);
    selection = collector.selection;
    updateWatchFilterCounts(selection);
    updateFacetOptionCounts(counts);
    if (sortGenresOnOpen) sortGenreOptionsByCurrentCount();
  }
  let { matching } = selection;
  if (largeCatalogue && sortKey === currentLargeSortedKey) matching = currentLargeSortedFilms;
  else {
    if (state.sort === 'relevance' && query) {
      matching = await sortFilmsByRelevanceInChunks(matching, query, rankByFilm, () => requestId !== catalogueRenderRequest);
      if (!matching || requestId !== catalogueRenderRequest) return;
    }
    else if (largeCatalogue && state.sort !== 'rank') {
      matching = await sortFilmsInChunks(matching, (left, right) => compareFilms(left, right), () => requestId !== catalogueRenderRequest);
      if (!matching || requestId !== catalogueRenderRequest) return;
    } else matching.sort((left, right) => compareFilms(left, right));
    if (largeCatalogue) {
      currentLargeSortedFilms = matching;
      currentLargeSortedKey = sortKey;
    }
  }
  currentMatchingFilms = matching;
  setMobileFilterResultCount(matching.length, requestId);
  if (!query) {
    searchPreviewFilm = null;
    lastSearchPreview = null;
  } else if (state.sort === 'relevance') {
    searchPreviewFilm = matching[0] || null;
    lastSearchPreview = { matching, query, film: searchPreviewFilm };
  } else if (lastSearchPreview?.matching === matching && lastSearchPreview.query === query) {
    searchPreviewFilm = lastSearchPreview.film;
  } else {
    searchPreviewFilm = await bestRelevanceFilmInChunks(matching, query, rankByFilm, () => requestId !== catalogueRenderRequest);
    if (requestId !== catalogueRenderRequest) return;
    lastSearchPreview = { matching, query, film: searchPreviewFilm };
  }
  searchResultPreview.hidden = !searchPreviewFilm;
  if (searchPreviewFilm) {
    const title = [searchPreviewFilm.title, filmYearFor(searchPreviewFilm)].filter(Boolean).join(' · ');
    searchResultPreviewFilm.textContent = title;
    searchResultPreviewFilm.setAttribute('aria-label', `Open top search match: ${title}`);
    searchResultPreviewCount.textContent = `${matching.length.toLocaleString()} ${matching.length === 1 ? 'match' : 'matches'}`;
  }
  directorFilmography.update({
    director: state.directors.length === 1 ? state.directors[0] : null,
    films,
    matchingFilms: matching,
  });
  updateSearchScopeCount(selection.searchScopeCount);
  const hasActiveSelection = Boolean(query) || state.filter !== 'all' || state.genres.length > 0 || state.directors.length > 0 || state.sourceLists.length > 0 || Boolean(state.country) || Boolean(state.language) || state.decade !== '' || Boolean(state.runtime);
  programmeNote.hidden = matching.length === 0 || !hasActiveSelection;
  programmeNoteCopy.textContent = programmeNoteFor(matching, state.genres);
  currentHighestScore = selection.highestScore;
  const ledgerView = state.view === 'ledger';
  const rankedPosterView = !ledgerView && state.sort === 'rank';
  const highlighted = rankedPosterView && !query ? matching.slice(0, 3) : [];
  const shown = matching.slice(0, state.visibleLimit + highlighted.length);
  currentShownCount = shown.length;
  currentMatchCount = matching.length;
  matchingFilmsCount.textContent = `Showing ${shown.length.toLocaleString()} of ${matching.length.toLocaleString()} ${matching.length === 1 ? 'film' : 'films'}`;
  topBilled.hidden = !rankedPosterView || highlighted.length === 0;
  grid.hidden = ledgerView;
  filmLedgerView.hidden = !ledgerView;
  const programmeHeading = programmeHeadingFor(query, matching);
  topBilledEyebrow.textContent = programmeHeading.eyebrow;
  topBilledTitle.textContent = programmeHeading.title;
  const firstNewFilmTarget = renderCatalogueResults(shown, highlighted, appendResults);
  updateLedgerOverflowHint();
  statusMessage.classList.toggle('is-visible', matching.length === 0);
  const hasFacetFilters = state.genres.length > 0 || state.directors.length > 0 || state.sourceLists.length > 0 || Boolean(state.country) || Boolean(state.language) || state.decade !== '' || Boolean(state.runtime);
  const emptyContext = query && hasFacetFilters
    ? 'this search and the selected filters'
    : query ? 'this search' : 'the selected filters';
  if (films.length === 0) statusMessageCopy.textContent = 'No films are available in this snapshot yet.';
  else if (matching.length === 0 && state.filter === 'unwatched') {
    statusMessageCopy.textContent = query || hasFacetFilters
      ? `No unwatched films match ${emptyContext}.`
      : 'No unwatched films in this snapshot.';
  } else if (matching.length === 0 && state.filter === 'watched') {
    statusMessageCopy.textContent = query || hasFacetFilters
      ? `No watched films match ${emptyContext}.`
      : 'No watched films in this snapshot.';
  } else if (matching.length === 0 && query && hasFacetFilters) {
    statusMessageCopy.textContent = 'No films match this search and the selected filters.';
  } else if (matching.length === 0 && query) {
    statusMessageCopy.textContent = 'No films match that search. Try another title.';
  } else if (matching.length === 0 && hasFacetFilters) {
    statusMessageCopy.textContent = 'No films match the selected filters.';
  } else if (matching.length === 0) {
    statusMessageCopy.textContent = 'No films match the current view.';
  }
  const canClearFilters = hasFacetFilters || state.filter !== 'all';
  clearSearchStateButton.hidden = !canClearFilters;
  emptyResultActions.hidden = matching.length !== 0 || (!query && !canClearFilters);
  emptyClearQuery.hidden = !query;
  emptyClearFilters.hidden = !canClearFilters;
  emptyEditGenres.hidden = matching.length !== 0 || state.genres.length === 0;
  selectionEnd.hidden = matching.length === 0 || shown.length < matching.length;
  selectionEnd.textContent = `End of this selection · ${matching.length} ${matching.length === 1 ? 'film' : 'films'}`;
  loadMoreButton.hidden = matching.length <= shown.length;
  if (!loadMoreButton.hidden) {
    const remaining = matching.length - shown.length;
    const nextBatch = Math.min(40, remaining);
    loadMoreButton.textContent = `Show ${nextBatch} more ${nextBatch === 1 ? 'film' : 'films'} · ${new Intl.NumberFormat().format(remaining)} left`;
  }
  updateBackToFiltersVisibility();
  updateBackToFiltersLabel();
  const resultAnnouncement = document.querySelector('#results-announcement');
  const filterDescription = [state.filter === 'all' ? '' : `${state.filter} only`, state.genres.length ? `genres: ${state.genres.join(' and ')}` : '', state.directors.length ? `directors: ${state.directors.join(' or ')}` : '', state.sourceLists.length ? `source lists: ${state.sourceLists.map((url) => sourceListLabel(url, availableSourceLists)).join(' or ')}` : '', state.country ? `country: ${state.country}` : '', state.language ? `original language: ${state.language === 'unknown' ? 'unknown' : languageNameFor(state.language)}` : '', state.decade !== '' ? `decade: ${state.decade}s` : '', state.runtime ? `runtime: ${state.runtime === 'under-90' ? 'under 90 minutes' : state.runtime === '90-120' ? '90 to 120 minutes' : 'over 120 minutes'}` : ''].filter(Boolean).join(', ');
  const sortDescription = state.sort === 'rank' ? '' : `, sorted by ${sortSelect.options[sortSelect.selectedIndex].text}`;
  resultAnnouncement.textContent = `Showing ${shown.length} of ${matching.length} matching ${matching.length === 1 ? 'film' : 'films'}${filterDescription ? `, ${filterDescription}` : ''}${sortDescription}${query ? ` for ${searchInput.value.trim()}` : ''}.`;
  filmViews.refreshFilmNavigation();
  if (snapshotFilmRestorePending) {
    snapshotFilmRestorePending = false;
    restoreFilmFromUrl();
  }
  return firstNewFilmTarget;
}

catalogFilters.addEventListener('toggle', () => {
  if (catalogFilters.open) {
    openMobileFilterDialog();
    void render({ sortGenresOnOpen: true });
  } else {
    if (catalogFilterDialog.open) catalogFilterDialog.close();
    setFilterCountsUpdating(false);
  }
});

genreFilter.addEventListener('toggle', () => {
  if (!genreFilter.open) return;
  void render({ sortGenresOnOpen: true });
});

function showDemoState(configuredUsername, snapshotUsername) {
  const isStressSnapshot = isLocalDevHost() && selectedDevDataMode() === 'worst';
  const matches = snapshotUsername.toLocaleLowerCase() === configuredUsername.toLocaleLowerCase() || isStressSnapshot;
  const requested = new URLSearchParams(window.location.search).get('demo') === '1';
  if (!matches) {
    const demoUrl = new URL(window.location.href);
    demoUrl.searchParams.set('demo', '1');
    demoPreviewLink.href = demoUrl.href;
    demoPreviewLink.textContent = `Preview sample data from @${snapshotUsername}`;
    demoPreviewLink.hidden = false;
    setupCopy.textContent = `The snapshot for @${configuredUsername} is still being prepared. Your site will appear here when its username matches the generated snapshot.`;
    if (!requested) return false;
  }
  if (requested || !matches) {
    document.querySelector('#demo-banner-copy').textContent = matches
      ? `Demo preview of @${snapshotUsername}'s public snapshot.`
      : `Demo preview: showing @${snapshotUsername}'s public data. @${configuredUsername}'s site is still being prepared.`;
    demoBanner.hidden = false;
    const exitDemoUrl = new URL(window.location.href);
    exitDemoUrl.searchParams.delete('demo');
    document.querySelector('#exit-demo-link').href = exitDemoUrl.href;
  }
  return true;
}

function initializeSnapshot(snapshot, fullCatalogueData = null, catalogueLoadFailed = false) {
  const catalogueIndex = fullCatalogueData && !Array.isArray(fullCatalogueData)
    && fullCatalogueData.schema_version === 1 && Array.isArray(fullCatalogueData.films)
    ? fullCatalogueData
    : null;
  const fullCatalogueFilms = catalogueIndex
    ? mergeCatalogueIndex(snapshot, catalogueIndex, { validated: true })
    : Array.isArray(fullCatalogueData) ? fullCatalogueData : null;
  const hasFullCatalogue = Boolean(fullCatalogueFilms);
  const catalogueSourceLists = catalogueIndex?.source_lists || snapshot.source_lists;
  activeSnapshot = snapshot;
  const snapshotUsername = snapshot.username.trim();
  films = prepareFilmsWithSourceLists(fullCatalogueFilms || snapshot.films, catalogueSourceLists);
  registerFilmIdentifiers(films);
  currentLargeMatch = null;
  currentLargeFacetKey = '';
  currentLargeSortedFilms = [];
  currentLargeSortedKey = '';
  searchListLabels.clear();
  renderLanguageOptions();
  films.forEach((film) => originalPosterByFilm.set(film, film.poster_url));
  const posterChoices = readPreferences().posterChoices || {};
  films.forEach((film) => {
    const choice = Number.isSafeInteger(film.tmdb_id) ? posterChoices[String(film.tmdb_id)] : '';
    if (typeof choice === 'string' && choice.startsWith('https://image.tmdb.org/t/p/')) film.poster_url = choice;
  });
  rankByFilm.clear();
  films.forEach((film, index) => rankByFilm.set(film, index));
  snapshotRefreshedAt = snapshot.refreshed_at;
  sourceListsForDownload = Array.isArray(catalogueSourceLists) ? catalogueSourceLists : [];
  const rankingDownload = document.querySelector('#ranking-download');
  rankingDownload.hidden = false;
  if (snapshot.ranking_csv_url) {
    rankingDownload.href = snapshot.ranking_csv_url;
    rankingDownload.download = '';
    const downloadCount = snapshot.film_count ?? films.length;
    rankingDownload.textContent = `Download all ${downloadCount.toLocaleString()} ${downloadCount === 1 ? 'film' : 'films'} (CSV)`;
  } else {
    rankingDownload.href = '#';
    rankingDownload.removeAttribute('download');
    rankingDownload.textContent = `Download all ${films.length.toLocaleString()} loaded ${films.length === 1 ? 'film' : 'films'} (CSV)`;
  }
  posterGalleryUrl = snapshot.poster_gallery_url;
  const colophon = editionColophonFor(films);
  const colophonElement = document.querySelector('#edition-colophon');
  const decadeElement = document.querySelector('#edition-leading-decade');
  const countryElement = document.querySelector('#edition-leading-country');
  const colophonSeparator = colophonElement.querySelector('.edition-colophon-separator');
  decadeElement.textContent = colophon.decade;
  countryElement.textContent = colophon.country;
  decadeElement.hidden = !colophon.decade;
  countryElement.hidden = !colophon.country;
  colophonSeparator.hidden = !(colophon.decade && colophon.country);
  colophonElement.hidden = !(colophon.decade || colophon.country);
  colophonElement.setAttribute('aria-label', [colophon.decade, colophon.country].filter(Boolean).join(' · '));
  buildGenreFilter();
  const username = snapshotUsername;
  const profileUrl = safeUrl(snapshot.profile_url, ['letterboxd.com']) || `https://letterboxd.com/${encodeURIComponent(username)}/`;
  const profileLink = document.querySelector('#profile-link');
  profileLink.href = profileUrl;
  profileLink.setAttribute('aria-label', `Letterboxd profile for ${username}, opens in a new tab`);
  profileLink.title = username;
  document.querySelector('#profile-username').textContent = username;
  document.querySelector('#profile-stamp').textContent = username;
  const footerProfileLink = document.querySelector('#footer-profile-link');
  footerProfileLink.href = profileUrl;
  footerProfileLink.textContent = `${username} on Letterboxd ↗`;
  footerProfileLink.setAttribute('aria-label', `Letterboxd profile for ${username}, opens in a new tab`);
  document.title = `ReelRank — ${username}`;
  document.querySelector('#tmdb-credit').hidden = !(snapshot.tmdb_match_count > 0);
  rankedTotal = snapshot.film_count ?? films.length;
  document.querySelector('#film-total').textContent = rankedTotal.toLocaleString();
  document.querySelector('#film-total-label').textContent = rankedTotal === 1 ? 'film found' : 'films found';
  document.querySelector('#list-total').textContent = Number.isSafeInteger(snapshot.list_count) ? snapshot.list_count.toLocaleString() : 'Unavailable';
  document.querySelector('#list-total-label').textContent = snapshot.list_count === 1 ? 'liked list scanned' : 'liked lists scanned';
  const unwatchedCount = snapshot.unwatched_count ?? films.filter((film) => !film.watched).length;
  const watchedCount = Math.max(0, rankedTotal - unwatchedCount);
  document.querySelector('#unwatched-total').textContent = unwatchedCount.toLocaleString();
  document.querySelector('#watched-total').textContent = watchedCount.toLocaleString();
  document.querySelector('#progress-film-total').textContent = rankedTotal.toLocaleString();
  const progress = document.querySelector('#watch-progress');
  progress.max = rankedTotal || 1;
  progress.value = watchedCount;
  const progressPercent = rankedTotal ? Math.round((watchedCount / rankedTotal) * 100) : 0;
  document.querySelector('#watch-progress-percent').textContent = `${progressPercent}% watched`;
  progress.setAttribute('aria-label', `${watchedCount.toLocaleString()} of ${rankedTotal.toLocaleString()} films watched (${progressPercent} percent)`);
  const editionDate = document.querySelector('#refreshed-label');
  editionDate.textContent = formatEditionDate(snapshot.refreshed_at);
  editionDate.dir = 'ltr';
  editionDate.title = formatUpdatedAt(snapshot.refreshed_at);
  const detailedCount = snapshot.displayed_film_count ?? snapshot.films.length;
  const searchableCount = films.length.toLocaleString();
  const searchableFilmNoun = films.length === 1 ? 'film' : 'films';
  const detailedFilmNoun = detailedCount === 1 ? 'film' : 'films';
  const remainingFilmCount = Math.max(0, rankedTotal - films.length);
  updateSearchScopeCount(films.length);
  collectionScope.textContent = catalogueIndex
    ? `Search all ${searchableCount} ranked ${searchableFilmNoun} by title, year, original title, director, genre, and source list.`
    : hasFullCatalogue
    ? `Search all ${searchableCount} ranked ${searchableFilmNoun} by title, year, and list. The first ${detailedCount.toLocaleString()} ${detailedCount === 1 ? 'has' : 'have'} richer details, so searches also match original title, director, and genre. Use Relevance to see closest matches first.`
    : `Search title, year, director, genre, and source lists in ${searchableCount} detailed ${searchableFilmNoun}.`;
  metadataFilterScope.textContent = catalogueIndex
    ? 'Genre, director, country, language, and running-time filters use all metadata available in this catalogue. Some films have incomplete provider data.'
    : hasFullCatalogue
    ? `Genre, director, country, language, and running-time filters only include films with matching details. This edition has details for the top ${detailedCount.toLocaleString()} ${detailedFilmNoun}; title, year, and source-list search covers all ${searchableCount}.`
    : remainingFilmCount > 0
      ? `These filters use the ${searchableCount} detailed ${searchableFilmNoun} available in this edition. Search and filters do not include the remaining ${remainingFilmCount.toLocaleString()} ranked ${remainingFilmCount === 1 ? 'film' : 'films'}.`
      : `These filters use all ${searchableCount} detailed ${searchableFilmNoun} available in this edition.`;
  catalogueDataStatus.textContent = hasFullCatalogue
    ? ''
    : catalogueLoadFailed
      ? `The full catalogue could not load, so this view is using ${searchableCount} detailed ${searchableFilmNoun}. Your search and filters are still here; check your connection and retry to load all ${rankedTotal.toLocaleString()}.`
      : snapshot.catalogue_index_url || snapshot.ranking_csv_url
        ? `The detailed films are ready. Loading all ${rankedTotal.toLocaleString()} ranked films in the background.`
      : `Full-catalogue data is not included in this saved edition. Search covers ${searchableCount} detailed ${searchableFilmNoun}; refresh the snapshot to include all ${rankedTotal.toLocaleString()}.`;
  catalogueDataStatus.dataset.state = hasFullCatalogue ? 'complete' : catalogueLoadFailed ? 'partial' : (snapshot.catalogue_index_url || snapshot.ranking_csv_url) ? 'loading' : 'partial';
  retryRankingLoadButton.hidden = !catalogueLoadFailed;
  retryRankingLoadButton.disabled = false;
  retryRankingLoadButton.textContent = 'Retry full-catalogue load';
  if (isLocalDevHost() && ['empty', 'one', 'worst'].includes(selectedDevDataMode())) {
    const mode = selectedDevDataMode();
    catalogueDataStatus.textContent = mode === 'empty'
      ? 'Development fixture: this catalogue has no films.'
      : mode === 'one'
        ? 'Development fixture: this catalogue has one film.'
        : `Development stress fixture: ${searchableCount} local films with worst-case text and metadata.`;
    catalogueDataStatus.dataset.state = 'complete';
  }
  if (isLocalDevHost() && selectedDevDataMode() === '100000') {
    const sourceCount = devFixtureRankedFilmCount.toLocaleString();
    const generatedCount = Math.max(0, films.length - devFixtureRankedFilmCount).toLocaleString();
    collectionScope.textContent = `Search all ${searchableCount} stress rows by title, year, and list. ${sourceCount} rows come from the public ranking; ${generatedCount} are generated test rows.`;
    metadataFilterScope.textContent = `Director, genre, country, language, and running-time filters only match rows with available metadata. ${generatedCount} generated rows have no enriched metadata.`;
    catalogueDataStatus.textContent = `Development stress fixture: ${sourceCount} public ranking rows padded with ${generatedCount} generated test rows.`;
    catalogueDataStatus.dataset.state = 'complete';
  }
  if (snapshot.local_metadata_edition === true) {
    metadataFilterScope.textContent = `Local-only edition: full film details are loaded for all ${searchableCount} ranked films. The deployable index filters by available metadata and loads synopses on demand.`;
    catalogueDataStatus.textContent = `Local full-metadata edition loaded for ${searchableCount} films.`;
    catalogueDataStatus.dataset.state = 'complete';
  }
  const collectionFootnote = document.querySelector('#collection-footnote');
  if (isLocalDevHost() && selectedDevDataMode() === '100000') {
    collectionFootnote.textContent = `Browsing ${searchableCount} ranked ${searchableFilmNoun} in this development view. It combines public ranking data with generated test rows.`;
  } else if (isLocalDevHost() && ['worst', 'empty', 'one'].includes(selectedDevDataMode())) {
    collectionFootnote.textContent = `Browsing ${searchableCount} ranked ${searchableFilmNoun}. This development fixture uses local test data; film links may open public Letterboxd pages.`;
  } else {
    collectionFootnote.textContent = `Browsing ${searchableCount} ranked ${searchableFilmNoun}. Your public liked lists, watched status, and source-list links appear here; this site is public.`;
  }
  siteShell.hidden = false;
  snapshotFilmRestorePending = true;
  render();
  updateEditionFreshness(document.querySelector('#edition-stale-notice'), snapshotRefreshedAt);
  setupState.hidden = true;
  retryButton.hidden = true;
}

async function loadSnapshot() {
  let failedResource = 'configuration';
  let snapshotFailureKind = 'request';
  try {
    const configResponse = await fetch('/site-config.json', { cache: 'no-store' });
    if (!configResponse.ok) throw new Error(`Site configuration request failed: ${configResponse.status}`);
    const config = await configResponse.json();
    const devDataSwitch = document.querySelector('#dev-data-switch');
    const devMode = selectedDevDataMode();
    if (isLocalDevHost()) {
      devDataSwitch.hidden = false;
      const devParams = new URLSearchParams(window.location.search);
      if (devParams.get('dir') === 'rtl') document.documentElement.dir = 'rtl';
      if (devParams.get('text') === '200') {
        document.documentElement.style.fontSize = '200%';
        document.documentElement.dataset.largeText = 'true';
      }
      const activeMode = selectedDevDataMode() || 'demo';
      devDataSwitch.querySelectorAll('[data-dev-data]').forEach((button) => {
        button.setAttribute('aria-pressed', String(button.dataset.devData === activeMode));
        button.addEventListener('click', () => {
          const url = new URL(window.location.href);
          if (button.dataset.devData === 'demo') url.searchParams.delete('data');
          else url.searchParams.set('data', button.dataset.devData);
          window.location.assign(url.href);
        }, { once: true });
      });
    }
    const configuredUsername = typeof config.letterboxd_username === 'string' ? config.letterboxd_username.trim() : '';
    publicSiteUrl = typeof config.public_site_url === 'string' ? config.public_site_url.trim() : '';
    if (!configuredUsername) throw new Error('Site configuration does not include a Letterboxd username');

    failedResource = 'catalogue';
    setupTitle.textContent = `Preparing @${configuredUsername}'s ReelRank`;
    setupCopy.textContent = 'Loading the configured profile and its catalogue edition…';
    let rawSnapshotData = null;
    let rawSnapshotValidated = false;
    if (isLocalDevHost() && ['', 'demo'].includes(devMode)) {
      try {
        const localResponse = await fetch('/data/local/snapshot.json', { cache: 'default' });
        if (localResponse.ok) {
          const localData = await localResponse.json();
          validateSnapshot(localData);
          rawSnapshotValidated = true;
          rawSnapshotData = localData;
        }
      } catch (error) {
        console.warn('The ignored localhost full-metadata snapshot could not be loaded; using the regular snapshot.', error);
      }
    }
    if (!rawSnapshotData) {
      const response = await fetch('/data/snapshot.json', { cache: 'default' });
      if (!response.ok) throw new Error(`Snapshot request failed: ${response.status}`);
      snapshotFailureKind = 'json';
      rawSnapshotData = await response.json();
    }
    let rankingFilms = null;
    if (devMode === '100000') {
      if (rawSnapshotData.catalogue_index_url) {
        try {
          const index = await loadCatalogueIndex(rawSnapshotData);
          rankingFilms = mergeCatalogueIndex(rawSnapshotData, index, { validated: true });
        } catch (error) {
          console.warn('The full catalogue index could not be loaded for the 100,000-row development view; using the ranking CSV.', error);
        }
      }
      if (!rankingFilms) {
        try { rankingFilms = await loadFullRanking(rawSnapshotData); }
        catch (error) { console.warn('The real ranking could not be loaded for the 100,000-row development view.', error); }
      }
    }
    devFixtureRankedFilmCount = devMode === '100000' ? Math.min(rankingFilms?.length || 0, 100000) : 0;
    const snapshotData = await snapshotForDevModeInChunks(rawSnapshotData, devMode, rankingFilms);
    snapshotFailureKind = 'schema';
    let snapshot;
    if (devMode === '100000') {
      // Validate the real input once. The 100,000 generated fixture rows are app-created test data.
      if (!rawSnapshotValidated) validateSnapshot(rawSnapshotData);
      snapshot = snapshotData;
    } else {
      snapshot = validateSnapshot(snapshotData);
    }
    snapshotFailureKind = 'initialization';
    if (!showDemoState(configuredUsername, snapshot.username.trim())) return;
    if (devMode === '100000') await registerFilmIdentifiersInChunks(snapshot.films);
    initializeSnapshot(snapshot);
    if (snapshot.catalogue_index_url || snapshot.ranking_csv_url) void loadFullRankingForSnapshot(snapshot);
  } catch (error) {
    siteShell.hidden = true;
    setupState.hidden = false;
    setupTitle.textContent = 'This site is still being prepared';
    setupCopy.textContent = failedResource === 'configuration'
      ? 'ReelRank could not load site-config.json. Check the file and try again.'
      : snapshotLoadErrorMessage(snapshotFailureKind);
    retryButton.hidden = false;
    console.error(error);
  }
}

async function loadFullRankingForSnapshot(snapshot, { retry = false } = {}) {
  const attempt = ++rankingLoadAttempt;
  const isCurrentAttempt = () => activeSnapshot === snapshot && attempt === rankingLoadAttempt;
  try {
    let fullCatalogueData;
    if (snapshot.catalogue_index_url) {
      try {
        fullCatalogueData = await loadCatalogueIndex(snapshot, retry ? 'no-store' : 'default');
      } catch (indexError) {
        if (!snapshot.ranking_csv_url) throw indexError;
        console.warn('The catalogue index could not be loaded; using the ranking CSV fallback.', indexError);
        fullCatalogueData = await loadFullRanking(snapshot, retry ? 'no-store' : 'default');
      }
    } else {
      fullCatalogueData = await loadFullRanking(snapshot, retry ? 'no-store' : 'default');
    }
    if (isCurrentAttempt()) initializeSnapshot(snapshot, fullCatalogueData);
  } catch (error) {
    if (!isCurrentAttempt()) return;
    if (!retry) {
      console.warn('The full catalogue could not be loaded; showing the detailed snapshot films.', error);
      initializeSnapshot(snapshot, null, true);
      catalogueDataStatus.dataset.state = 'partial';
      return;
    }
    console.warn('The full catalogue could not be loaded; keeping the detailed snapshot films available.', error);
    catalogueDataStatus.textContent = `The full catalogue could not load, so this view is still using ${films.length.toLocaleString()} detailed films. Your search and filters are unchanged; check your connection and retry to load all ${rankedTotal.toLocaleString()}.`;
    retryRankingLoadButton.disabled = false;
    retryRankingLoadButton.textContent = 'Retry full-catalogue load';
    retryRankingLoadButton.hidden = false;
  }
}

function retryFullRanking() {
  const snapshot = activeSnapshot;
  if (!(snapshot?.catalogue_index_url || snapshot?.ranking_csv_url) || retryRankingLoadButton.disabled) return;
  retryRankingLoadButton.disabled = true;
  retryRankingLoadButton.textContent = 'Loading full catalogue…';
  catalogueDataStatus.textContent = `Loading all ${rankedTotal.toLocaleString()} ranked films. Your current results remain available while this loads.`;
  void loadFullRankingForSnapshot(snapshot, { retry: true });
}

document.querySelectorAll('.filter-button').forEach((button) => {
  button.addEventListener('click', () => {
    setWatchFilter(button.dataset.filter);
  });
});

function clearQuery() {
  beginSearchEdit();
  searchInput.value = '';
  if (state.sort === 'relevance') state.sort = 'rank';
  state.visibleLimit = 40;
  commitSearchEdit();
  render();
  searchInput.focus();
}
clearQueryButton.addEventListener('click', clearQuery);
emptyClearQuery.addEventListener('click', clearQuery);
function resetCatalogView({ clearQueryText = false } = {}) {
  window.clearTimeout(searchUrlTimer);
  genreSearchInput.value = '';
  sourceListSearch.value = '';
  setCountryIndexExpanded(false);
  setLanguageIndexExpanded(false);
  setDecadeIndexExpanded(false);
  updateSourceListOptionVisibility();
  updateGenreOptionVisibility();
  if (clearQueryText) {
    state.searchEditing = false;
    searchInput.value = '';
    if (state.sort === 'relevance') state.sort = 'rank';
  }
  state.filter = 'all';
  state.genres = [];
  state.directors = [];
  state.sourceLists = [];
  state.country = '';
  state.language = '';
  state.decade = '';
  state.runtime = '';
  commitCatalogueChange();
  if (catalogFilterDialog.open) mobileFilterCloseButton.focus({ preventScroll: true });
  else searchInput.focus();
}
emptyClearFilters.addEventListener('click', () => resetCatalogView());
emptyEditGenres.addEventListener('click', (event) => {
  event.stopPropagation();
  catalogFilters.open = true;
  genreFilter.open = true;
  genreFilter.scrollIntoView({ block: 'center' });
  const firstSelectedGenre = selectedGenres.querySelector('button');
  if (firstSelectedGenre) firstSelectedGenre.focus({ preventScroll: true });
  else genreFilter.querySelector('summary')?.focus({ preventScroll: true });
});

function enforceSearchLength() {
  const value = searchInput.value;
  const bounded = truncateSearch(value);
  if (bounded === value) return false;
  const start = truncateSearch(value.slice(0, searchInput.selectionStart)).length;
  const end = truncateSearch(value.slice(0, searchInput.selectionEnd)).length;
  searchInput.value = bounded;
  searchInput.setSelectionRange(start, end);
  return true;
}

searchInput.addEventListener('beforeinput', (event) => {
  if (event.isComposing || !event.inputType.startsWith('insert')) return;
  const inserted = typeof event.data === 'string'
    ? event.data
    : event.dataTransfer?.getData('text/plain');
  if (typeof inserted !== 'string') return;
  const start = searchInput.selectionStart;
  const end = searchInput.selectionEnd;
  const retainedLength = searchInput.value.length - (end - start);
  const accepted = truncateSearch(inserted, Math.max(0, maxSearchLength - retainedLength));
  if (accepted === inserted && searchInput.value.length <= maxSearchLength) return;
  event.preventDefault();
  if (!accepted && inserted) return;
  searchInput.setRangeText(accepted, start, end, 'end');
  searchInput.dispatchEvent(new Event('input', { bubbles: true }));
});

searchInput.addEventListener('input', (event) => {
  if (!event.isComposing) enforceSearchLength();
  beginSearchEdit();
  if (!searchInput.value.trim() && state.sort === 'relevance') state.sort = 'rank';
  state.visibleLimit = 40;
  queueSearchUrlUpdate();
  window.clearTimeout(searchRenderTimer);
  searchRenderTimer = window.setTimeout(() => { void render(); }, 120);
});
searchInput.addEventListener('compositionend', () => {
  if (enforceSearchLength()) searchInput.dispatchEvent(new Event('input', { bubbles: true }));
});
searchInput.addEventListener('blur', commitSearchEdit);
sortSelect.addEventListener('change', () => {
  window.clearTimeout(searchUrlTimer);
  state.sort = sortSelect.value;
  state.visibleLimit = 40;
  updateUrlState();
  render();
});
genreSearchInput.addEventListener('input', updateGenreOptionVisibility);
genreOptionsToggle.addEventListener('click', () => {
  genreOptionsToggle.setAttribute('aria-expanded', String(genreOptionsToggle.getAttribute('aria-expanded') !== 'true'));
  updateGenreOptionVisibility();
});
clearSearchStateButton.addEventListener('click', () => resetCatalogView({ clearQueryText: true }));
clearGenresButton.addEventListener('click', (event) => {
  const shouldRestoreFocus = event.detail === 0 && document.activeElement === clearGenresButton;
  state.genres = [];
  commitCatalogueChange();
  if (shouldRestoreFocus) genreSearchInput.focus({ preventScroll: true });
});
sourceListSearch.addEventListener('input', updateSourceListOptionVisibility);
sourceListOptionsToggle.addEventListener('click', () => {
  sourceListOptionsToggle.setAttribute('aria-expanded', String(sourceListOptionsToggle.getAttribute('aria-expanded') !== 'true'));
  updateSourceListOptionVisibility();
});
clearSourceListsButton.addEventListener('click', (event) => {
  const shouldRestoreFocus = event.detail === 0 && document.activeElement === clearSourceListsButton;
  state.sourceLists = [];
  commitCatalogueChange();
  if (shouldRestoreFocus) sourceListSearch.focus({ preventScroll: true });
});
countryIndexToggle.addEventListener('click', () => {
  setCountryIndexExpanded(countryIndexToggle.getAttribute('aria-expanded') !== 'true');
});
countryIndexSearch.addEventListener('input', updateCountryIndexVisibility);
languageIndexToggle.addEventListener('click', () => {
  setLanguageIndexExpanded(languageIndexToggle.getAttribute('aria-expanded') !== 'true');
});
languageIndexSearch.addEventListener('input', updateLanguageIndexVisibility);
decadeIndexToggle.addEventListener('click', () => {
  setDecadeIndexExpanded(decadeIndexToggle.getAttribute('aria-expanded') !== 'true');
});
posterDisplayButton.addEventListener('click', () => setView('posters'));
ledgerDisplayButton.addEventListener('click', () => setView('ledger'));
printProgrammeButton.addEventListener('click', printProgramme);
filmDetailClose.addEventListener('click', () => filmDetailDialog.close());
filmDetailDialog.addEventListener('close', () => {
  if (filmDetailDialog.open) {
    filmNavigation.handleDialogClose();
    return;
  }
  unlockModalScroll(filmDetailDialog);
  filmViews.dismissPosterViewer();
  filmNavigation.handleDialogClose();
});
registerBackdropDismiss(filmDetailDialog);
decadeOptions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-decade]');
  if (button) setDecade(button.dataset.decade);
});
runtimeOptions.addEventListener('click', (event) => {
  const button = event.target.closest('[data-runtime]');
  if (button) setRuntime(button.dataset.runtime);
});
closeGenresButton.addEventListener('click', () => {
  genreFilter.open = false;
  genreFilterTrigger.focus();
});
closeSourceListsButton.addEventListener('click', () => {
  sourceListFilter.open = false;
  sourceListFilter.querySelector('summary').focus();
});
const catalogueToolsDisclosure = document.querySelector('#catalogue-tools');
catalogFilters.addEventListener('toggle', () => {
  if (catalogFilters.open) return;
  genreFilter.open = false;
  sourceListFilter.open = false;
});
const savedViewsGroup = document.querySelector('#saved-views');
loadMoreButton.addEventListener('click', async (event) => {
  const keyboardActivation = event.detail === 0;
  const loadMoreHadFocus = document.activeElement === loadMoreButton;
  state.visibleLimit += 40;
  filmNavigation.rememberPosition();
  const firstNewFilmTarget = await render({ appendResults: true });
  const focusWasNotMoved = document.activeElement === loadMoreButton || document.activeElement === document.body;
  if (keyboardActivation && loadMoreHadFocus && focusWasNotMoved && firstNewFilmTarget?.isConnected) firstNewFilmTarget.focus();
});
function returnToFilters(event) {
  searchInput.focus({ preventScroll: true });
  searchInput.closest('.search-box').scrollIntoView({
    behavior: 'instant',
    block: 'start',
  });
}
backToFiltersButton.addEventListener('click', returnToFilters);
ledgerBackToFiltersButton.addEventListener('click', returnToFilters);
window.addEventListener('scroll', updateBackToFiltersVisibility, { passive: true });
window.addEventListener('resize', () => {
  updateBackToFiltersVisibility();
  updateLedgerOverflowHint();
});
document.addEventListener('focusin', updateBackToFiltersVisibility);
document.querySelector('#main-content').addEventListener('click', () => requestAnimationFrame(updateBackToFiltersVisibility), true);
document.addEventListener('click', (event) => {
  const eventPath = event.composedPath();
  if (genreFilter.open && !eventPath.includes(genreFilter)) genreFilter.open = false;
  if (sourceListFilter.open && !eventPath.includes(sourceListFilter)) sourceListFilter.open = false;
  if (scoreKey.open && !eventPath.includes(scoreKey)) scoreKey.open = false;
  if (catalogueToolsDisclosure.open && !eventPath.includes(catalogueToolsDisclosure)) catalogueToolsDisclosure.open = false;
  if (catalogFilters.open && !eventPath.includes(catalogFilters)) catalogFilters.open = false;
  const presetStatusRegion = document.querySelector('#preset-status');
  document.querySelectorAll('.catalogue-tool-group[open]').forEach((disclosure) => {
    if (!eventPath.includes(disclosure) && !eventPath.includes(presetStatusRegion)) disclosure.open = false;
  });
});
catalogueToolsDisclosure.addEventListener('toggle', () => {
  if (catalogueToolsDisclosure.open) return;
  catalogueToolsDisclosure.querySelectorAll('.catalogue-tool-group[open]').forEach((disclosure) => {
    disclosure.open = false;
  });
});
document.addEventListener('keydown', (event) => {
  if (filmDetailDialog.open || posterViewerDialog.open) return;
  if (event.key === 'Escape' && catalogFilterDialog.open) {
    event.preventDefault();
    closeMobileFilterDialog();
    return;
  }
  if (event.key === 'Escape' && document.activeElement === searchInput) {
    window.clearTimeout(searchUrlTimer);
    if (!state.searchEditing && !searchInput.value.trim()) {
      searchInput.blur();
      return;
    }
    clearQuery();
    searchInput.blur();
    return;
  }
  if (event.key === 'Escape' && scoreKey.open) {
    event.preventDefault();
    const restoreFocus = scoreKey.contains(document.activeElement);
    scoreKey.open = false;
    if (restoreFocus) scoreKeySummary.focus();
    return;
  }
  if (event.key === 'Escape' && genreFilter.open && genreFilter.getClientRects().length > 0) {
    event.preventDefault();
    genreFilter.open = false;
    genreFilterTrigger.focus();
    return;
  }
  if (event.key === 'Escape' && sourceListFilter.open && sourceListFilter.getClientRects().length > 0) {
    event.preventDefault();
    sourceListFilter.open = false;
    sourceListFilter.querySelector('summary').focus();
    return;
  }
  if (
    event.key === 'Escape'
    && programmeShareDetails.open
    && programmeShareDetails.contains(document.activeElement)
    && programmeShareDetails.getClientRects().length > 0
  ) {
    event.preventDefault();
    programmeShareDetails.open = false;
    programmeShareDetails.querySelector('summary').focus();
    return;
  }
  const focusedOpenDisclosure = document.activeElement.closest('details[open]');
  if (event.key === 'Escape' && focusedOpenDisclosure && catalogFilters.contains(focusedOpenDisclosure)) {
    event.preventDefault();
    focusedOpenDisclosure.open = false;
    focusedOpenDisclosure.querySelector(':scope > summary')?.focus();
    return;
  }
  const openCatalogueToolGroup = [...document.querySelectorAll('.catalogue-tool-group[open]')]
    .find((disclosure) => disclosure.getClientRects().length > 0);
  if (event.key === 'Escape' && openCatalogueToolGroup) {
    event.preventDefault();
    openCatalogueToolGroup.open = false;
    openCatalogueToolGroup.querySelector('summary').focus();
    return;
  }
  if (event.key === 'Escape' && catalogueToolsDisclosure.open) {
    event.preventDefault();
    catalogueToolsDisclosure.open = false;
    catalogueToolsDisclosure.querySelector('summary').focus();
    return;
  }
  if (event.key === 'Escape' && catalogFilters.open) {
    event.preventDefault();
    catalogFilters.open = false;
    catalogFiltersTrigger.focus();
    return;
  }
  if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
    event.preventDefault();
    searchInput.focus();
  }
  if (event.key === 'Enter' && document.activeElement === searchInput) {
    commitSearchEdit();
    searchInput.blur();
  }
});

window.addEventListener('popstate', () => filmNavigation.handlePopState());
retryButton.addEventListener('click', () => { retryButton.hidden = true; loadSnapshot(); });
retryRankingLoadButton.addEventListener('click', retryFullRanking);
searchInput.value = state.query;
syncControls();
loadSnapshot();
