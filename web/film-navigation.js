import { canonicalLetterboxdFilmUrl } from './letterboxd-film-url.js';
import { fitStateUrlBudget } from './url-state.js';

const localIds = new WeakMap();
const localFingerprints = new WeakMap();
const filmLookups = new WeakMap();
const ambiguousFilm = Symbol('ambiguous film identifier');

function localFingerprint(film) {
  if (localFingerprints.has(film)) return localFingerprints.get(film);
  const text = JSON.stringify([film.title, film.year, film.original_title || '', film.directors || [], film.overview || '']);
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 2246822519);
  }
  const key = `local:${(first >>> 0).toString(16).padStart(8, '0')}${(second >>> 0).toString(16).padStart(8, '0')}`;
  localFingerprints.set(film, key);
  return key;
}

function hashLetterboxdUrl(url) {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;
  for (let index = 0; index < url.length; index += 1) {
    const code = url.charCodeAt(index);
    first = Math.imul(first ^ code, 16777619);
    second = Math.imul(second ^ code, 2246822519);
  }
  return `letterboxd:${(first >>> 0).toString(16).padStart(8, '0')}${(second >>> 0).toString(16).padStart(8, '0')}`;
}

function letterboxdUrlAliases(url) {
  const canonical = canonicalLetterboxdFilmUrl(url);
  if (!canonical) return [url];
  const canonicalNoSlash = canonical.replace(/\/$/, '');
  const canonicalWww = canonical.replace('https://letterboxd.com/', 'https://www.letterboxd.com/');
  const rawMatch = /^https:\/\/(?:www\.)?letterboxd\.com(\/film\/[^/?#]+)\/?$/.exec(url);
  const rawPath = rawMatch?.[1];
  const rawAliases = rawPath ? [
    `https://letterboxd.com${rawPath}`,
    `https://letterboxd.com${rawPath}/`,
    `https://www.letterboxd.com${rawPath}`,
    `https://www.letterboxd.com${rawPath}/`,
  ] : [];
  return [...new Set([url, canonical, canonicalNoSlash, canonicalWww, canonicalWww.replace(/\/$/, ''), ...rawAliases])];
}

function letterboxdIdentifier(url) {
  const stableUrl = canonicalLetterboxdFilmUrl(url) || url;
  if (new URLSearchParams({ film: stableUrl }).toString().length <= 4000) return stableUrl;
  return hashLetterboxdUrl(stableUrl);
}

export function registerFilmIdentifiers(films, { buildLookup = true } = {}) {
  if (filmLookups.has(films)) return;
  const tmdbOccurrences = new Map();
  for (const film of films) {
    if (film.letterboxd_url || !Number.isSafeInteger(film.tmdb_id)) continue;
    const key = tmdbIdentifier(film);
    tmdbOccurrences.set(key, (tmdbOccurrences.get(key) || 0) + 1);
  }
  const occurrences = new Map();
  for (const film of films) {
    localIds.delete(film);
    if (film.letterboxd_url || (Number.isSafeInteger(film.tmdb_id) && tmdbOccurrences.get(tmdbIdentifier(film)) === 1)) continue;
    const key = localFingerprint(film);
    const occurrence = (occurrences.get(key) || 0) + 1;
    occurrences.set(key, occurrence);
    localIds.set(film, `${key}:${occurrence}`);
  }
  if (!buildLookup) return;
  const lookup = new Map();
  const add = (key, film) => {
    if (!key) return;
    if (lookup.has(key) && lookup.get(key) !== film) lookup.set(key, ambiguousFilm);
    else lookup.set(key, film);
  };
  for (const film of films) {
    const url = film.letterboxd_url;
    if (typeof url === 'string' && url) {
      add(url, film);
      // Canonical URLs are already the stable ID. Normalize only legacy aliases.
      if (!/^https:\/\/letterboxd\.com\/film\/[^/?#]+\/$/.test(url)) add(canonicalLetterboxdFilmUrl(url), film);
      if (new URLSearchParams({ film: url }).toString().length > 4000) add(filmIdentifier(film), film);
    } else add(filmIdentifier(film), film);
  }
  filmLookups.set(films, lookup);
}

export async function registerFilmIdentifiersInChunks(films) {
  registerFilmIdentifiers(films, { buildLookup: false });
  if (filmLookups.has(films)) return;
  const lookup = new Map();
  const add = (key, film) => {
    if (!key) return;
    if (lookup.has(key) && lookup.get(key) !== film) lookup.set(key, ambiguousFilm);
    else lookup.set(key, film);
  };
  for (let index = 0; index < films.length; index += 1) {
    const film = films[index];
    const url = film.letterboxd_url;
    if (typeof url === 'string' && url) {
      add(url, film);
      if (!/^https:\/\/letterboxd\.com\/film\/[^/?#]+\/$/.test(url)) add(canonicalLetterboxdFilmUrl(url), film);
      if (new URLSearchParams({ film: url }).toString().length > 4000) add(filmIdentifier(film), film);
    } else add(filmIdentifier(film), film);
    if (index > 0 && index % 2000 === 0) await new Promise((resolve) => setTimeout(resolve, 0));
  }
  filmLookups.set(films, lookup);
}

function tmdbIdentifier(film) {
  return `${film.tmdb_id}-${film.year || ''}`;
}

export function filmIdentifier(film) {
  if (film.letterboxd_url) return letterboxdIdentifier(film.letterboxd_url);
  const localId = localIds.get(film);
  if (localId) return localId;
  if (Number.isSafeInteger(film.tmdb_id)) return tmdbIdentifier(film);
  return `${localFingerprint(film)}:1`;
}

export function findFilmByIdentifier(films, key) {
  const lookup = filmLookups.get(films);
  if (lookup?.has(key)) {
    const indexed = lookup.get(key);
    return indexed === ambiguousFilm ? undefined : indexed;
  }
  const exact = films.filter((film) => filmIdentifier(film) === key || film.letterboxd_url === key);
  if (exact.length) return exact.length === 1 ? exact[0] : undefined;
  if (/^letterboxd:[0-9a-f]{16}$/i.test(key)) {
    const legacyHashed = films.filter((film) =>
      letterboxdUrlAliases(film.letterboxd_url).some((url) => hashLetterboxdUrl(url) === key));
    if (legacyHashed.length) return legacyHashed.length === 1 ? legacyHashed[0] : undefined;
  }
  const canonical = canonicalLetterboxdFilmUrl(key);
  if (canonical) {
    const aliases = films.filter((film) => canonicalLetterboxdFilmUrl(film.letterboxd_url) === canonical);
    return aliases.length === 1 ? aliases[0] : undefined;
  }
  return undefined;
}

export function filmDetailUrl(href, film) {
  const url = new URL(href);
  url.searchParams.set('film', filmIdentifier(film));
  return fitStateUrlBudget(url, { preserve: ['film'] });
}

export function entryMetadata(historyState, visibleLimit, scrollY, resultWindowStart = 0) {
  const previous = historyState && typeof historyState === 'object' ? historyState : {};
  return { ...previous, reelrank: { ...(previous.reelrank || {}), visibleLimit, scrollY, resultWindowStart } };
}

export function createFilmNavigation({ browserWindow, getState, getFilms, getDialog, openDetails, dismissPosterViewer, restoreCatalogue, findTrigger, collectionTitle, revealFilm }) {
  let activeFilm = null;
  let clickedTrigger = null;
  let triggerFilm = null;
  let triggerKind = '';
  let historyCloseCount = 0;
  let historyRender;
  let scrollTimer;
  let showTarget = false;

  async function showInCatalogue(film) {
    if (!await revealFilm(film) || !getDialog().open) return;
    clickedTrigger = null;
    triggerFilm = film;
    triggerKind = 'film-detail-trigger';
    showTarget = true;
    getDialog().close();
  }

  function rememberPosition(position = getState()) {
    browserWindow.history.replaceState(entryMetadata(browserWindow.history.state, position.visibleLimit, browserWindow.scrollY, position.resultWindowStart), '', browserWindow.location.href);
  }

  function openFromUi(film, options = {}) {
    const notice = browserWindow.document.querySelector('#unavailable-film');
    if (notice) notice.hidden = true;
    const focused = browserWindow.document.activeElement;
    clickedTrigger = focused === browserWindow.document.body ? null : focused;
    triggerFilm = film;
    triggerKind = clickedTrigger?.classList[0] || '';
    const url = filmDetailUrl(browserWindow.location.href, film);
    activeFilm = url.searchParams.get('film');
    const state = getState();
    browserWindow.history.replaceState(entryMetadata(browserWindow.history.state, state.visibleLimit, browserWindow.scrollY, state.resultWindowStart), '', browserWindow.location.href);
    const metadata = entryMetadata(browserWindow.history.state, state.visibleLimit, browserWindow.scrollY, state.resultWindowStart);
    metadata.reelrank.filmDialog = true;
    metadata.reelrank.filmOpener = { key: activeFilm, kind: triggerKind };
    browserWindow.history.pushState(metadata, '', url);
    openDetails(film, options);
  }

  function restoreFromUrl() {
    const key = new URLSearchParams(browserWindow.location.search).get('film');
    const unavailable = browserWindow.document.querySelector('#unavailable-film');
    if (unavailable) unavailable.hidden = true;
    if (!key) {
      activeFilm = null;
      const dialog = getDialog();
      if (dialog.open) {
        dismissPosterViewer();
        historyCloseCount += 1;
        dialog.close();
      }
      return;
    }
    const film = findFilmByIdentifier(getFilms(), key);
    const dialog = getDialog();
    if (!film) {
      activeFilm = null;
      if (dialog.open) {
        dismissPosterViewer();
        historyCloseCount += 1;
        dialog.close();
      }
      if (unavailable) {
        unavailable.hidden = false;
        unavailable.querySelector('p').textContent = 'This film link is not available in the loaded catalogue. If the catalogue is still loading, try again when it finishes.';
      }
      return;
    }
    if (film && (activeFilm !== key || !dialog.open)) {
      dismissPosterViewer();
      activeFilm = key;
      if (!triggerFilm && browserWindow.history.state?.reelrank?.filmDialog) {
        const opener = browserWindow.history.state.reelrank.filmOpener;
        triggerFilm = (opener?.key && findFilmByIdentifier(getFilms(), opener.key)) || film;
        triggerKind = opener?.kind || '';
        const focused = browserWindow.document.activeElement;
        clickedTrigger = findTrigger(triggerFilm, triggerKind)
          || (focused !== browserWindow.document.body && focused.isConnected ? focused : null);
      }
      openDetails(film);
    }
  }

  function clearUnavailableFilm() {
    const url = new URL(browserWindow.location.href);
    url.searchParams.delete('film');
    browserWindow.history.replaceState(browserWindow.history.state, '', url);
    const notice = browserWindow.document.querySelector('#unavailable-film');
    if (notice) notice.hidden = true;
    collectionTitle().focus();
  }

  function handleDialogClose() {
    const historyClosed = historyCloseCount > 0;
    if (historyClosed) historyCloseCount -= 1;
    if (getDialog().open) return;
    const trigger = clickedTrigger;
    const film = triggerFilm;
    const kind = triggerKind;
    const scrollToTarget = showTarget;
    showTarget = false;
    clickedTrigger = null;
    triggerFilm = null;
    triggerKind = '';
    function focusOpener() {
      const opener = trigger?.isConnected && trigger.getClientRects().length ? trigger : (film && findTrigger(film, kind));
      const target = opener || collectionTitle();
      target.focus({ preventScroll: true });
      if (!opener || scrollToTarget) target.scrollIntoView({ behavior: 'auto', block: 'start' });
    }
    if (historyClosed) {
      const closedUrl = browserWindow.location.href;
      const focusAtClose = browserWindow.document.activeElement;
      void Promise.resolve(historyRender).then(() => {
        const focused = browserWindow.document.activeElement;
        if (!getDialog().open && browserWindow.location.href === closedUrl && (focused === focusAtClose || focused === browserWindow.document.body)) focusOpener();
      });
    } else if (browserWindow.document.activeElement !== collectionTitle()) {
      // A filter applied from details already focuses the results heading.
      focusOpener();
    }
    if (!historyClosed && activeFilm && new URLSearchParams(browserWindow.location.search).get('film') === activeFilm) {
      activeFilm = null;
      const url = new URL(browserWindow.location.href); url.searchParams.delete('film');
      browserWindow.history.replaceState(browserWindow.history.state, '', url);
    }
  }

  function handlePopState() {
    historyRender = restoreCatalogue();
    restoreFromUrl();
  }

  function updateFilmUrl(film) {
    const url = filmDetailUrl(browserWindow.location.href, film);
    activeFilm = url.searchParams.get('film');
    if (url.href !== browserWindow.location.href) browserWindow.history.replaceState(browserWindow.history.state, '', url);
  }

  browserWindow.addEventListener('scroll', () => {
    browserWindow.clearTimeout(scrollTimer);
    scrollTimer = browserWindow.setTimeout(rememberPosition, 120);
  }, { passive: true });

  return { openFromUi, restoreFromUrl, clearUnavailableFilm, handleDialogClose, handlePopState, updateFilmUrl, rememberPosition, showInCatalogue };
}
