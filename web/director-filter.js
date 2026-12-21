import { normalizeSearchText } from './catalog.js';

// Provides director choices and counts for the current selection.
export function createDirectorFilter({ state, store, searchInput, toggleDirector, countDirectors }) {
  const disclosure = document.querySelector('#director-filter');
  const search = document.querySelector('#director-filter-search');
  const options = document.querySelector('#director-filter-options');
  const status = document.querySelector('#director-filter-status');
  let indexedFilms;
  let directors = [];
  let counts = new Map();
  let contextKey = '';
  let renderKey = '';
  let request = 0;
  let pending = false;
  const limit = 60;

  function keyForContext() {
    return JSON.stringify([searchInput.value.trim(), state.filter, state.genres, state.sourceLists, state.sourceListMode,
      state.country, state.language, state.decade, state.runtime]);
  }

  function renderOptions() {
    const query = normalizeSearchText(search.value);
    const key = JSON.stringify([query, state.directors, contextKey, pending]);
    if (key === renderKey) return;
    renderKey = key;
    const active = options.contains(document.activeElement) ? document.activeElement.dataset.director : null;
    const matches = directors.filter(({ normalized }) => normalized.includes(query));
    const names = [...new Set([...state.directors, ...matches.slice(0, limit).map(({ name }) => name)])];
    options.replaceChildren(...names.map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.director = name;
      const count = counts.get(name) || 0;
      button.textContent = pending ? name : `${name} · ${count.toLocaleString('en-US')}`;
      button.setAttribute('aria-label', `${name}, ${pending ? 'count updating' : `${count} matching ${count === 1 ? 'film' : 'films'}`}`);
      button.setAttribute('aria-pressed', String(state.directors.includes(name)));
      button.addEventListener('click', () => {
        toggleDirector(name, { keepFocus: true });
        update();
      });
      return button;
    }));
    status.textContent = pending ? 'Updating director counts…' : matches.length > limit
      ? `Showing ${limit} of ${matches.length.toLocaleString('en-US')} directors. Search to narrow the list.`
      : matches.length ? `${matches.length.toLocaleString('en-US')} directors found.` : 'No directors match that search.';
    if (active) {
      const target = [...options.children].find((button) => button.dataset.director === active) || search;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest', inline: 'nearest' });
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
      directors = [...names].map((name) => ({ name, normalized: normalizeSearchText(name) }));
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
        directors.sort((a, b) => (counts.get(b.name) || 0) - (counts.get(a.name) || 0) || a.name.localeCompare(b.name));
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
    }
  });
  search.addEventListener('input', renderOptions);
  return { update };
}
