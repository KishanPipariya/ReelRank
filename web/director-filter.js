import { joinedSearchText, normalizeSearchText } from './catalog.js';

// Provides director choices and counts for the current selection.
export function createDirectorFilter({ state, store, searchInput, toggleDirector, countDirectors }) {
  const disclosure = document.querySelector('#director-filter');
  const search = document.querySelector('#director-filter-search');
  const options = document.querySelector('#director-filter-options');
  const status = document.querySelector('#director-filter-status');
  const more = document.querySelector('#director-filter-more');
  const mobile = window.matchMedia('(max-width: 920px)');
  let indexedFilms;
  let directors = [];
  let counts = new Map();
  let contextKey = '';
  let renderKey = '';
  let request = 0;
  let pending = false;
  let orderFrozen = false;
  let extraPages = 0;

  function keyForContext() {
    return JSON.stringify([searchInput.value.trim(), state.filter, state.genres, state.genreMode, state.sourceLists, state.sourceListMode,
      state.country, state.language, state.decade, state.runtime]);
  }

  function renderOptions() {
    const query = normalizeSearchText(search.value);
    const pageSize = mobile.matches ? 10 : 60;
    const limit = pageSize * (1 + extraPages);
    const key = JSON.stringify([query, state.directors, contextKey, pending, String(limit)]);
    if (key === renderKey) return;
    renderKey = key;
    const active = options.contains(document.activeElement) ? document.activeElement.dataset.director : null;
    const terms = query.split(' ').filter(Boolean);
    const matches = directors.filter(({ normalized, joined }) =>
      terms.every((term) => normalized.includes(term) || joined.includes(term)));
    const visible = matches.slice(0, limit).map(({ name }) => name);
    const names = [...new Set([...visible, ...(!query ? state.directors : [])])];
    options.replaceChildren(...names.map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.director = name;
      const count = counts.get(name) || 0;
      button.textContent = pending ? name : `${name} · ${count.toLocaleString('en-US')}`;
      button.setAttribute('aria-label', `${name}, ${pending ? 'count updating' : `${count} matching ${count === 1 ? 'film' : 'films'}`}`);
      button.setAttribute('aria-pressed', String(state.directors.includes(name)));
      button.addEventListener('click', () => {
        orderFrozen = true;
        toggleDirector(name, { keepFocus: true });
        update();
      });
      return button;
    }));
    status.textContent = pending ? 'Updating director counts…' : matches.length > names.length
      ? `Showing ${names.length} of ${matches.length.toLocaleString('en-US')} directors.`
      : matches.length ? `${matches.length.toLocaleString('en-US')} directors found.` : 'No directors match that search.';
    more.hidden = matches.length <= names.length;
    more.textContent = 'Show more directors';
    if (active) {
      const target = [...options.children].find((button) => button.dataset.director === active) || search;
      target.focus({ preventScroll: true });
    }
  }

  function update() {
    if (!disclosure.open) return;
    if (indexedFilms !== store.films) {
      const names = new Set();
      for (const film of store.films) {
        for (const name of Array.isArray(film.directors) ? film.directors : []) {
          if (typeof name === 'string' && name.trim()) names.add(name);
        }
      }
      directors = [...names].map((name) => ({ name, normalized: normalizeSearchText(name), joined: joinedSearchText(name) }));
      indexedFilms = store.films;
      contextKey = '';
    }
    const key = keyForContext();
    if (key !== contextKey) {
      contextKey = key;
      counts = new Map();
      pending = true;
      const currentRequest = ++request;
      const films = store.films;
      const current = () => disclosure.open && request === currentRequest && store.films === films && keyForContext() === key;
      void countDirectors(searchInput.value.trim(), current).then((result) => {
        if (!result || !current()) return;
        counts = result;
        if (!orderFrozen) {
          directors.sort((a, b) => (counts.get(b.name) || 0) - (counts.get(a.name) || 0) || a.name.localeCompare(b.name));
          orderFrozen = true;
        }
        pending = false;
        renderOptions();
      });
    }
    renderOptions();
  }

  disclosure.addEventListener('toggle', () => {
    if (disclosure.open) update();
    else {
      request += 1;
      contextKey = '';
      pending = false;
      orderFrozen = false;
      extraPages = 0;
    }
  });
  search.addEventListener('input', () => {
    extraPages = 0;
    orderFrozen = true;
    renderOptions();
  });
  more.addEventListener('click', (event) => {
    const previous = new Set([...options.children].map((button) => button.dataset.director));
    extraPages += 1;
    orderFrozen = true;
    renderOptions();
    if (event.detail === 0 || more.hidden) {
      const firstNew = [...options.children].find((button) => !previous.has(button.dataset.director));
      firstNew?.focus({ preventScroll: true });
      firstNew?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });
  mobile.addEventListener('change', () => { if (disclosure.open) renderOptions(); });
  return { update };
}
