import { downloadCatalogueCsv } from './catalogue-download.js';
import { mergeCatalogueIndex } from './catalogue-index.js';
import { editionColophonFor, formatEditionDate } from './catalogue-text.js';
import { isLocalDevHost, selectedDevDataMode } from './dev-data.js';
import { formatUpdatedAt, updateEditionFreshness } from './edition-freshness.js';
import { registerFilmIdentifiers } from './film-navigation.js';
import { updateHeroArtwork } from './hero-artwork.js';
import { safeUrl } from './safe-url.js';
import { prepareFilmsWithSourceLists } from './source-lists.js';

// Shows a loaded snapshot: the edition header, the counts, the scope notes, and the first render.
export function createSnapshotView({ elements, store, readPreferences, searchScope, catalogueQuery, facetOptions, renderer }) {
  const {
    collectionScope, catalogueDataStatus, retryRankingLoadButton, metadataFilterScope, setupState, retryButton,
    setupCopy, demoPreviewLink, siteShell, demoBanner
  } = elements;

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
    store.activeSnapshot = snapshot;
    const snapshotUsername = snapshot.username.trim();
    store.films = prepareFilmsWithSourceLists(fullCatalogueFilms || snapshot.films, catalogueSourceLists);
    updateHeroArtwork(store.films[0]);
    registerFilmIdentifiers(store.films);
    renderer.resetLargeCatalogueCache();
    catalogueQuery.resetSearchCache();
    facetOptions.renderLanguageOptions();
    store.films.forEach((film) => store.originalPosterByFilm.set(film, film.poster_url));
    const posterChoices = readPreferences().posterChoices || {};
    store.films.forEach((film) => {
      const choice = Number.isSafeInteger(film.tmdb_id) ? posterChoices[String(film.tmdb_id)] : '';
      if (typeof choice === 'string' && choice.startsWith('https://image.tmdb.org/t/p/')) film.poster_url = choice;
    });
    store.rankByFilm.clear();
    store.films.forEach((film, index) => store.rankByFilm.set(film, index));
    store.snapshotRefreshedAt = snapshot.refreshed_at;
    store.sourceListsForDownload = Array.isArray(catalogueSourceLists) ? catalogueSourceLists : [];
    const rankingDownload = document.querySelector('#ranking-download');
    rankingDownload.hidden = false;
    if (snapshot.ranking_csv_url) {
      rankingDownload.href = snapshot.ranking_csv_url;
      rankingDownload.download = '';
      const downloadCount = snapshot.film_count ?? store.films.length;
      rankingDownload.textContent = `Download all ${downloadCount.toLocaleString('en-US')} ${downloadCount === 1 ? 'film' : 'films'} (CSV)`;
    } else {
      rankingDownload.href = '#';
      rankingDownload.removeAttribute('download');
      rankingDownload.textContent = `Download all ${store.films.length.toLocaleString('en-US')} loaded ${store.films.length === 1 ? 'film' : 'films'} (CSV)`;
    }
    store.posterGalleryUrl = snapshot.poster_gallery_url;
    const colophon = editionColophonFor(store.films);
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
    facetOptions.buildGenreFilter();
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
    store.rankedTotal = snapshot.film_count ?? store.films.length;
    document.querySelector('#film-total').textContent = store.rankedTotal.toLocaleString('en-US');
    document.querySelector('#film-total-label').textContent = store.rankedTotal === 1 ? 'film found' : 'films found';
    document.querySelector('#list-total').textContent = Number.isSafeInteger(snapshot.list_count) ? snapshot.list_count.toLocaleString('en-US') : 'Unavailable';
    document.querySelector('#list-total-label').textContent = snapshot.list_count === 1 ? 'liked list scanned' : 'liked lists scanned';
    const unwatchedCount = snapshot.unwatched_count ?? store.films.filter((film) => !film.watched).length;
    const watchedCount = Math.max(0, store.rankedTotal - unwatchedCount);
    document.querySelector('#unwatched-total').textContent = unwatchedCount.toLocaleString('en-US');
    document.querySelector('#watched-total').textContent = watchedCount.toLocaleString('en-US');
    document.querySelector('#progress-film-total').textContent = store.rankedTotal.toLocaleString('en-US');
    const progress = document.querySelector('#watch-progress');
    progress.max = store.rankedTotal || 1;
    progress.value = watchedCount;
    const progressPercent = store.rankedTotal ? Math.round((watchedCount / store.rankedTotal) * 100) : 0;
    document.querySelector('#watch-progress-percent').textContent = `${progressPercent}% watched`;
    progress.setAttribute('aria-label', `${watchedCount.toLocaleString('en-US')} of ${store.rankedTotal.toLocaleString('en-US')} films watched (${progressPercent} percent)`);
    const editionDate = document.querySelector('#refreshed-label');
    editionDate.textContent = formatEditionDate(snapshot.refreshed_at);
    editionDate.dir = 'ltr';
    editionDate.title = formatUpdatedAt(snapshot.refreshed_at);
    const detailedCount = snapshot.displayed_film_count ?? snapshot.films.length;
    const searchableCount = store.films.length.toLocaleString('en-US');
    const searchableFilmNoun = store.films.length === 1 ? 'film' : 'films';
    const detailedFilmNoun = detailedCount === 1 ? 'film' : 'films';
    const remainingFilmCount = Math.max(0, store.rankedTotal - store.films.length);
    searchScope.update(store.films.length);
    collectionScope.textContent = catalogueIndex
      ? 'Search by title, year, original title, director, genre, and source list.'
      : hasFullCatalogue
      ? `Search all ${searchableCount} ranked ${searchableFilmNoun} by title, year, and list. The first ${detailedCount.toLocaleString('en-US')} ${detailedCount === 1 ? 'has' : 'have'} richer details, so searches also match original title, director, and genre. Use Relevance to see closest matches first.`
      : `Search title, year, director, genre, and source lists in ${searchableCount} detailed ${searchableFilmNoun}.`;
    metadataFilterScope.textContent = catalogueIndex
      ? 'Genre, director, country, language, and running-time filters use all metadata available in this catalogue. Some films have incomplete provider data.'
      : hasFullCatalogue
      ? `Genre, director, country, language, and running-time filters only include films with matching details. This edition has details for the top ${detailedCount.toLocaleString('en-US')} ${detailedFilmNoun}; title, year, and source-list search covers all ${searchableCount}.`
      : remainingFilmCount > 0
        ? `These filters use the ${searchableCount} detailed ${searchableFilmNoun} available in this edition. Search and filters do not include the remaining ${remainingFilmCount.toLocaleString('en-US')} ranked ${remainingFilmCount === 1 ? 'film' : 'films'}.`
        : `These filters use all ${searchableCount} detailed ${searchableFilmNoun} available in this edition.`;
    catalogueDataStatus.textContent = hasFullCatalogue
      ? ''
      : catalogueLoadFailed
        ? `The full catalogue could not load, so this view is using ${searchableCount} detailed ${searchableFilmNoun}. Your search and filters are still here; check your connection and retry to load all ${store.rankedTotal.toLocaleString('en-US')}.`
        : snapshot.catalogue_index_url || snapshot.ranking_csv_url
          ? `The detailed films are ready. Loading all ${store.rankedTotal.toLocaleString('en-US')} ranked films in the background.`
        : `Full-catalogue data is not included in this saved edition. Search covers ${searchableCount} detailed ${searchableFilmNoun}; refresh the snapshot to include all ${store.rankedTotal.toLocaleString('en-US')}.`;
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
      const sourceCount = store.devFixtureRankedFilmCount.toLocaleString('en-US');
      const generatedCount = Math.max(0, store.films.length - store.devFixtureRankedFilmCount).toLocaleString('en-US');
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
    renderer.markFilmRestorePending();
    renderer.render();
    updateEditionFreshness(document.querySelector('#edition-stale-notice'), store.snapshotRefreshedAt);
    setupState.hidden = true;
    retryButton.hidden = true;
  }

  function bind() {
    document.querySelector('#ranking-download').addEventListener('click', (event) => {
      if (event.currentTarget.hasAttribute('download')) return;
      event.preventDefault();
      downloadCatalogueCsv(store.films, store.sourceListsForDownload, 'reelrank-catalogue.csv');
    });
  }

  return { showDemoState, initializeSnapshot, bind };
}
