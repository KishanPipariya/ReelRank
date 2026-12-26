import { createFilmDetailLoader } from './catalogue-index.js';
import { isLocalDevHost, selectedDevDataMode } from './dev-data.js';
import { createFilmViews } from './film-views.js';
import { createFilmNavigation, filmIdentifier } from './film-navigation.js';
import { makeLink } from './film-fragments.js';
import { programmeShare, programmeStateOmissions } from './programme-share.js';
import { safeUrl } from './safe-url.js';
import { fitStateUrlBudget } from './url-state.js';
import { registerBackdropDismiss } from './modal-dialogs.js';

// Wires the film detail dialog, the poster viewer, and film navigation to the catalogue.
export function createFilmDetail({
  elements, state, store, fragments, actions, posterChoices, catalogueHistory,
  lockModalScroll, unlockModalScroll, revealFilm,
}) {
  const {
    filmDetailDialog, filmDetailContent, filmDetailClose, posterViewerDialog, posterViewerTitle,
    posterViewerCaption, posterViewerZoom, posterViewerClose, posterViewerStatus, posterViewerFeedback,
    posterViewerRetry, posterViewerGalleryRetry, posterViewerGallery, searchInput, posterViewerImage
  } = elements;
  const loadFilmDetailShard = createFilmDetailLoader();
  const {
    directorCreditFor, countryRuntimeMetaFor, scoreMeterFor, genreChipFor, filmDetailButtonFor,
    filmAppearanceCountFor, originalFilmFactsFor, sourceListNotesFor, filmProgrammeNotesFor,
  } = fragments;
  const { toggleDirector, toggleGenre, toggleLanguage, focusCollectionTitleAfterFilter } = actions;
  let filmNavigation;

  const filmViews = createFilmViews({
    getFilms: () => store.films,
    getFilmRank: (film) => (store.rankByFilm.get(film) ?? -1) + 1,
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
    toggleLanguage,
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
    getSnapshotRefreshedAt: () => store.snapshotRefreshedAt,
    getPosterGalleryUrl: () => store.posterGalleryUrl,
    loadFilmDetails: (film, options = {}) => loadFilmDetailShard(film, store.activeSnapshot, options),
    rememberPosterChoice: posterChoices.rememberPosterChoice,
    resetPosterChoice: posterChoices.resetPosterChoice,
    hasPosterChoice: posterChoices.hasPosterChoice,
    onFilmDetailChange: (film) => {
      filmNavigation.updateFilmUrl(film);
    },
    showInCatalogue: (film) => filmNavigation.showInCatalogue(film),
    getFilmShareUrl: (film) => {
      if (isLocalDevHost() && selectedDevDataMode() && selectedDevDataMode() !== 'demo') {
        return { url: '', shareable: false, localFixture: true, omitted: [] };
      }
      const share = programmeShare(window.location.href, state, searchInput.value, store.availableSourceLists, store.publicSiteUrl);
      const shared = new URL(share.shareable ? share.url : share.reducedUrl);
      shared.searchParams.set('film', filmIdentifier(film));
      const bounded = fitStateUrlBudget(shared, { preserve: ['film'] });
      const filmOnly = new URL(shared);
      const demo = filmOnly.searchParams.get('demo');
      filmOnly.search = '';
      if (demo) filmOnly.searchParams.set('demo', demo);
      filmOnly.searchParams.set('film', filmIdentifier(film));
      const omitted = programmeStateOmissions(bounded.href, state, searchInput.value);
      if (!share.shareable && omitted.length === 0) omitted.push('catalogue');
      return {
        url: bounded.href,
        filmOnlyUrl: filmOnly.href,
        selectionIncluded: omitted.length === 0 && share.shareable,
        omitted,
      };
    },
    getCurrentMatchingFilms: () => store.currentMatchingFilms,
  });
  filmNavigation = createFilmNavigation({
    revealFilm,
    browserWindow: window,
    getState: () => state,
    getFilms: () => store.films,
    getDialog: () => filmDetailDialog,
    openDetails: (film, options) => filmViews.openFilmDetails(film, options),
    dismissPosterViewer: filmViews.dismissPosterViewer,
    restoreCatalogue: catalogueHistory.restoreUrlState,
    findTrigger: (film, kind) => {
      const current = posterChoices.currentFilmFor(film);
      const key = filmIdentifier(current);
      const href = catalogueHistory.currentFilmDetailUrl(current).href;
      const triggers = [...document.querySelectorAll('.film-detail-trigger, .poster-link, .ledger-poster, .featured-film-poster, [data-film-opener]')]
        .filter((trigger) => (trigger.href === href || trigger.dataset.filmOpener === key) && trigger.getClientRects().length);
      return (kind && triggers.find((trigger) => trigger.classList.contains(kind)))
        || triggers.find((trigger) => trigger.classList.contains('film-detail-trigger'));
    },
    collectionTitle: () => document.querySelector('#collection-title'),
  });

  function bind() {
    document.querySelector('#clear-unavailable-film').addEventListener('click', () => filmNavigation.clearUnavailableFilm());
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
    window.addEventListener('popstate', () => filmNavigation.handlePopState());
  }

  return {
    filmViews,
    filmNavigation,
    openFilmDetails: (film, options) => filmNavigation.openFromUi(film, options),
    restoreFilmFromUrl: () => filmNavigation.restoreFromUrl(),
    bind,
  };
}
