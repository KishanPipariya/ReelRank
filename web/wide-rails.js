import { decadeValues } from './decade-selection.js';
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

function updateSectionLocation() {
  const nav = document.querySelector('#wide-section-nav');
  if (!nav.getClientRects().length) return;
  const links = [...nav.querySelectorAll('a[href^="#"]')].filter((link) => !link.hidden);
  const overview = links[0];
  const collection = links[1];
  const topFilms = links[2];
  const threshold = Math.min(160, window.innerHeight * 0.25);
  const collectionBox = document.querySelector('#collection-title').getBoundingClientRect();
  const top = topFilms && !topFilms.hidden ? document.querySelector('#top-billed') : null;
  const topBox = top && !top.hidden ? top.getBoundingClientRect() : null;
  const current = topBox && topBox.top <= threshold && topBox.bottom > threshold
    ? topFilms : collectionBox.top <= threshold ? collection : overview;
  for (const link of links) {
    if (link === current) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}

export function bindWideRails({ filters, searchInput, clearFilters }) {
  let sectionFrame = 0;
  const scheduleSectionUpdate = () => {
    if (sectionFrame) return;
    sectionFrame = requestAnimationFrame(() => {
      sectionFrame = 0;
      updateSectionLocation();
    });
  };
  window.addEventListener('scroll', scheduleSectionUpdate, { passive: true });
  window.addEventListener('resize', scheduleSectionUpdate);
  scheduleSectionUpdate();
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
  document.querySelector('#wide-open-filters').addEventListener('click', () => {
    searchInput.focus({ preventScroll: true });
    searchInput.closest('.search-box').scrollIntoView({ block: 'start' });
  });
  document.querySelector('#wide-edit-filters').addEventListener('click', openFilters);
  document.querySelector('#wide-clear-filters').addEventListener('click', () => {
    document.querySelector('#wide-open-filters').focus({ preventScroll: true });
    clearFilters();
  });
}

export function updateWideRails({ state, query, matchingCount, sources, hasActiveSelection, hasTopFilms, films, actions }) {
  if (artworkFilms !== films) {
    artworkFilms = films;
    updateArtwork();
  }
  document.querySelector('#wide-top-films-link').hidden = !hasTopFilms;
  requestAnimationFrame(updateSectionLocation);
  const panel = document.querySelector('#wide-selection');
  if (!hasActiveSelection && document.querySelector('#wide-filter-list').contains(document.activeElement)) {
    document.querySelector('#wide-open-filters').focus({ preventScroll: true });
  }
  panel.hidden = false;
  document.querySelector('#wide-filter-list').hidden = !hasActiveSelection;
  document.querySelector('#wide-match-count').textContent = `${matchingCount.toLocaleString('en-US')} matching ${matchingCount === 1 ? 'film' : 'films'}`;
  document.querySelector('#wide-clear-filters').hidden = !(state.filter !== 'all'
    || state.genres.length || state.directors.length || state.sourceLists.length
    || state.country || state.language || state.decade !== '' || state.runtime);
  if (!hasActiveSelection) return;

  const entries = [
    query ? ['Search: ' + query, () => actions.clearQuery({ focus: false })] : null,
    state.filter !== 'all' ? [state.filter === 'watched' ? 'Watched' : 'Unwatched', () => actions.setWatchFilter('all')] : null,
    ...state.genres.map((genre) => ['Genre: ' + genre, () => actions.toggleGenre(genre)]),
    ...state.directors.map((director) => ['Director: ' + director, () => actions.toggleDirector(director, { keepFocus: true })]),
    ...state.sourceLists.map((url) => ['List: ' + sourceListLabel(url, sources), () => actions.toggleSourceList(url)]),
    state.country ? ['Country: ' + state.country, () => actions.setCountry('')] : null,
    state.language ? ['Language: ' + languageNameFor(state.language), () => actions.setLanguage('')] : null,
    ...decadeValues(state.decade).map((year) => [`${year}s`, () => actions.toggleDecade(year)]),
    state.runtime ? [state.runtime === 'under-90' ? 'Under 90 min' : state.runtime === '90-120' ? '90–120 min' : 'Over 120 min', () => actions.setRuntime('')] : null,
  ].filter(Boolean);
  const list = document.querySelector('#wide-filter-list');
  function focusListButton(button) {
    button.focus({ preventScroll: true });
    button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const key = JSON.stringify(entries.map(([label]) => label));
  if (list.dataset.selection === key) return;
  const focusedIndex = [...list.querySelectorAll('button')].indexOf(document.activeElement);
  list.dataset.selection = key;
  list.replaceChildren(...entries.map(([label, remove]) => {
    const item = document.createElement('li');
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label + ' ×';
    button.setAttribute('aria-label', label + '. Remove selection');
    button.addEventListener('click', () => {
      const index = [...list.querySelectorAll('button')].indexOf(button);
      if (list.querySelectorAll('button').length === 1) {
        document.querySelector('#wide-open-filters').focus({ preventScroll: true });
        remove();
        return;
      }
      remove();
      const remaining = list.querySelectorAll('button');
      focusListButton(remaining[Math.min(index, remaining.length - 1)] || document.querySelector('#wide-open-filters'));
    });
    item.append(button);
    return item;
  }));
  if (focusedIndex >= 0) {
    const buttons = list.querySelectorAll('button');
    focusListButton(buttons[Math.min(focusedIndex, buttons.length - 1)] || document.querySelector('#wide-open-filters'));
  }
}
