import { languageNameFor } from './catalogue-text.js';
import { sourceListLabel } from './source-list-label.js';
import { safeUrl } from './safe-url.js';

let artworkMedia;
let reducedTransparency;
let artworkFilms = null;
let resizeFrame = 0;

// Backdrops cover a tall panel, so height can determine the required width.
export function decorativeBackdropUrl(url, panelWidth, panelHeight, pixelRatio = 1) {
  const safe = safeUrl(url, ['image.tmdb.org']);
  if (!safe) return '';
  const parsed = new URL(safe);
  const match = parsed.hostname === 'image.tmdb.org' && parsed.pathname.match(/^\/t\/p\/(?:w\d+|original)(\/[^/]+)$/);
  if (!match) return safe;
  const requiredWidth = Math.max(panelWidth, panelHeight * 16 / 9) * pixelRatio;
  const size = requiredWidth <= 780 ? 'w780' : requiredWidth <= 1280 ? 'w1280' : 'original';
  return `https://image.tmdb.org/t/p/${size}${match[1]}`;
}

function updateArtwork() {
  const panels = [...document.querySelectorAll('.wide-artwork')];
  const urls = [];
  if (artworkMedia?.matches && !reducedTransparency?.matches) {
    for (const film of artworkFilms || []) {
      const url = safeUrl(film.backdrop_url, ['image.tmdb.org']);
      if (url && !urls.includes(url)) urls.push(url);
      if (urls.length === 3) break;
    }
    urls.shift();
  }
  panels.forEach((panel, index) => {
    const image = panel.querySelector('img');
    const panelWidth = Math.max(0, (window.innerWidth - 1320) / 2 - 200);
    const url = urls[index]
      ? decorativeBackdropUrl(urls[index], panelWidth, window.innerHeight, window.devicePixelRatio || 1)
      : '';
    if ((image.getAttribute('src') || '') === url) return;
    panel.classList.remove('is-loaded');
    if (url) image.src = url;
    else image.removeAttribute('src');
  });
}

export function bindWideRails({ filters, searchInput, clearFilters }) {
  artworkMedia = window.matchMedia('(min-width: 2200px) and (forced-colors: none)');
  reducedTransparency = window.matchMedia('(prefers-reduced-transparency: reduce)');
  document.querySelectorAll('.wide-artwork img').forEach((image) => {
    image.addEventListener('load', () => image.parentElement.classList.add('is-loaded'));
    image.addEventListener('error', () => image.parentElement.classList.remove('is-loaded'));
  });
  artworkMedia.addEventListener('change', updateArtwork);
  reducedTransparency.addEventListener('change', updateArtwork);
  window.addEventListener('resize', () => {
    if (resizeFrame || !artworkMedia.matches) return;
    resizeFrame = requestAnimationFrame(() => {
      resizeFrame = 0;
      updateArtwork();
    });
  });
  function openFilters() {
    // Wait for the document's outside-click handler to finish.
    requestAnimationFrame(() => {
      searchInput.closest('.search-box').scrollIntoView({ block: 'start' });
      if (!filters.open) filters.querySelector('summary').click();
      filters.querySelector('summary').focus({ preventScroll: true });
    });
  }
  document.querySelector('#wide-open-filters').addEventListener('click', openFilters);
  document.querySelector('#wide-edit-filters').addEventListener('click', openFilters);
  document.querySelector('#wide-clear-filters').addEventListener('click', () => {
    document.querySelector('#wide-open-filters').focus({ preventScroll: true });
    clearFilters();
  });
}

export function updateWideRails({ state, query, matchingCount, sources, hasActiveSelection, hasTopFilms, films }) {
  if (artworkFilms !== films) {
    artworkFilms = films;
    updateArtwork();
  }
  document.querySelector('#wide-top-films-link').hidden = !hasTopFilms;
  const panel = document.querySelector('#wide-selection');
  panel.hidden = !hasActiveSelection;
  document.querySelector('#wide-clear-filters').hidden = !(state.filter !== 'all'
    || state.genres.length || state.directors.length || state.sourceLists.length
    || state.country || state.language || state.decade !== '' || state.runtime);
  if (!hasActiveSelection) return;

  const labels = [
    query ? `Search: ${query}` : '',
    state.filter !== 'all' ? (state.filter === 'watched' ? 'Watched' : 'Unwatched') : '',
    ...state.genres.map((genre) => `Genre: ${genre}`),
    ...state.directors.map((director) => `Director: ${director}`),
    ...state.sourceLists.map((url) => `List: ${sourceListLabel(url, sources)}`),
    state.country ? `Country: ${state.country}` : '',
    state.language ? `Language: ${languageNameFor(state.language)}` : '',
    state.decade !== '' ? `${state.decade}s` : '',
    state.runtime ? (state.runtime === 'under-90' ? 'Under 90 min' : state.runtime === '90-120' ? '90–120 min' : 'Over 120 min') : '',
  ].filter(Boolean);
  document.querySelector('#wide-match-count').textContent = `${matchingCount.toLocaleString('en-US')} matching ${matchingCount === 1 ? 'film' : 'films'}`;
  const list = document.querySelector('#wide-filter-list');
  const key = JSON.stringify(labels);
  if (list.dataset.selection === key) return;
  list.dataset.selection = key;
  list.replaceChildren(...labels.map((label) => {
    const item = document.createElement('li');
    item.textContent = label;
    return item;
  }));
}
