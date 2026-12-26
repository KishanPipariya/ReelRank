import { createProgrammePrinter } from './print-programme.js';
import { formatEditionDate, languageNameFor, programmeHeadingFor } from './catalogue-text.js';
import { programmeShare } from './programme-share.js';

// The share-link panel and the print programme.
export function createProgrammeControls({ elements, state, store, catalogueQuery }) {
  const {
    programmeShareDetails, programmeShareDescription, programmeShareHelp, programmeShareUrl,
    programmeShareCopy, programmeShareStatus, printProgrammeButton, printFormatSelect, printProgrammeStatus,
    printProgrammeTitle, printProgrammeUsername, printProgrammeDate, printProgrammeContainer,
    printProgrammeContext, printProgrammeFilms, searchInput
  } = elements;
  let currentShare;
  let shareAttempt = 0;

  function updateProgrammeShare() {
    const next = programmeShare(window.location.href, state, searchInput.value, store.availableSourceLists, store.publicSiteUrl);
    const changed = next.url !== currentShare?.url || next.description !== currentShare?.description;
    if (changed) {
      shareAttempt += 1;
      programmeShareStatus.textContent = '';
    }
    currentShare = next;
    programmeShareDescription.textContent = next.description;
    programmeShareUrl.value = next.url;
    programmeShareCopy.disabled = !next.shareable;
    document.querySelector('#programme-share-native').disabled = !next.shareable;
    programmeShareHelp.textContent = next.shareable
      ? 'Opens this selection with the same filters, sorting, and layout. Results follow the current catalogue.'
      : next.localFixture
        ? 'Local test data cannot be shared. Switch to Demo data to create a public link.'
        : 'This selection is too large to share faithfully. Shorten the search or remove filters to enable copying.';
    // Keep the copy confirmation while the shared selection stays the same.
    if (!next.shareable && !next.localFixture) programmeShareStatus.textContent = 'Copy is disabled because the link would show a different selection.';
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
      const matching = store.films.filter((film) => catalogueQuery.matchesWatchFilter(film) && catalogueQuery.matchesSearchAndGenres(film, query));
      return { matching, title: programmeHeadingFor({ state, query, matching, searchText: searchInput.value, sourceLists: store.availableSourceLists }).title, loadedCount: store.films.length, rankedCount: store.rankedTotal };
    },
    rankForFilm: (film) => store.rankByFilm.get(film) + 1,
    getState: () => state,
    getAvailableSourceLists: () => store.availableSourceLists,
    getSnapshotRefreshedAt: () => store.snapshotRefreshedAt,
    compareFilms: catalogueQuery.compareFilms,
    formatEditionDate,
    languageNameFor,
  });

  function bind() {
    const nativeShare = document.querySelector('#programme-share-native');
    nativeShare.hidden = typeof navigator.share !== 'function';
    nativeShare.addEventListener('click', async () => {
      updateProgrammeShare();
      if (!currentShare?.shareable || !navigator.share) return;
      const data = { title: 'ReelRank programme', url: currentShare.url };
      if (navigator.canShare && !navigator.canShare(data)) {
        programmeShareStatus.textContent = 'Sharing is unavailable. Copy the view link instead.';
        return;
      }
      try { await navigator.share(data); }
      catch (error) {
        if (error.name !== 'AbortError') programmeShareStatus.textContent = 'Sharing failed. Copy the view link instead.';
      }
    });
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
    printProgrammeButton.addEventListener('click', printProgramme);
  }

  return { updateProgrammeShare, bind };
}
