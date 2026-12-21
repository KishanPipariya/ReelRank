import { loadCatalogueIndex, mergeCatalogueIndex } from './catalogue-index.js';
import { isLocalDevHost, selectedDevDataMode, snapshotForDevModeInChunks } from './dev-data.js';
import { registerFilmIdentifiersInChunks } from './film-navigation.js';
import { loadFullRanking } from './ranking-csv.js';
import { snapshotLoadErrorMessage, validateSnapshot } from './snapshot.js';

// Loads the site configuration and the snapshot, then the full catalogue in the background.
export function createSnapshotLoader({ elements, store, snapshotView }) {
  const {
    catalogueDataStatus, retryRankingLoadButton, setupState, retryButton, setupTitle, setupCopy, siteShell
  } = elements;
  let rankingLoadAttempt = 0;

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
      store.publicSiteUrl = typeof config.public_site_url === 'string' ? config.public_site_url.trim() : '';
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
        const response = await fetch('/data/snapshot.json', { cache: 'no-store' });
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
      store.devFixtureRankedFilmCount = devMode === '100000' ? Math.min(rankingFilms?.length || 0, 100000) : 0;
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
      if (!snapshotView.showDemoState(configuredUsername, snapshot.username.trim())) return;
      if (devMode === '100000') await registerFilmIdentifiersInChunks(snapshot.films);
      snapshotView.initializeSnapshot(snapshot);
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
    const isCurrentAttempt = () => store.activeSnapshot === snapshot && attempt === rankingLoadAttempt;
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
      if (isCurrentAttempt()) snapshotView.initializeSnapshot(snapshot, fullCatalogueData);
    } catch (error) {
      if (!isCurrentAttempt()) return;
      if (!retry) {
        console.warn('The full catalogue could not be loaded; showing the detailed snapshot films.', error);
        snapshotView.initializeSnapshot(snapshot, null, true);
        catalogueDataStatus.dataset.state = 'partial';
        return;
      }
      console.warn('The full catalogue could not be loaded; keeping the detailed snapshot films available.', error);
      catalogueDataStatus.textContent = `The full catalogue could not load, so this view is still using ${store.films.length.toLocaleString('en-US')} detailed films. Your search and filters are unchanged; check your connection and retry to load all ${store.rankedTotal.toLocaleString('en-US')}.`;
      retryRankingLoadButton.disabled = false;
      retryRankingLoadButton.textContent = 'Retry full-catalogue load';
      retryRankingLoadButton.hidden = false;
    }
  }

  function retryFullRanking() {
    const snapshot = store.activeSnapshot;
    if (!(snapshot?.catalogue_index_url || snapshot?.ranking_csv_url) || retryRankingLoadButton.disabled) return;
    retryRankingLoadButton.disabled = true;
    retryRankingLoadButton.textContent = 'Loading full catalogue…';
    catalogueDataStatus.textContent = `Loading all ${store.rankedTotal.toLocaleString('en-US')} ranked films. Your current results remain available while this loads.`;
    void loadFullRankingForSnapshot(snapshot, { retry: true });
  }

  function bind() {
    retryButton.addEventListener('click', () => { retryButton.hidden = true; loadSnapshot(); });
    retryRankingLoadButton.addEventListener('click', retryFullRanking);
  }

  return { loadSnapshot, bind };
}
