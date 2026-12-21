// Provides a searchable list of directors from the full catalogue.
export function createDirectorFilter({ state, store, toggleDirector }) {
  const disclosure = document.querySelector('#director-filter');
  const search = document.querySelector('#director-filter-search');
  const options = document.querySelector('#director-filter-options');
  const status = document.querySelector('#director-filter-status');
  let indexedFilms;
  let directors = [];
  let renderKey = '';
  const limit = 60;

  function update() {
    if (!disclosure.open) return;
    if (indexedFilms !== store.films) {
      const counts = new Map();
      for (const film of store.films) {
        for (const name of new Set(Array.isArray(film.directors) ? film.directors : [])) {
          if (typeof name === 'string' && name.trim()) counts.set(name, (counts.get(name) || 0) + 1);
        }
      }
      directors = [...counts.keys()].sort((a, b) => counts.get(b) - counts.get(a) || a.localeCompare(b));
      indexedFilms = store.films;
      renderKey = '';
    }
    const query = search.value.trim().toLocaleLowerCase();
    const key = JSON.stringify([query, state.directors]);
    if (key === renderKey) return;
    renderKey = key;
    const active = options.contains(document.activeElement) ? document.activeElement.dataset.director : null;
    const matches = directors.filter((name) => name.toLocaleLowerCase().includes(query));
    const names = [...new Set([...state.directors, ...matches.slice(0, limit)])];
    options.replaceChildren(...names.map((name) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.director = name;
      button.textContent = name;
      button.setAttribute('aria-pressed', String(state.directors.includes(name)));
      button.addEventListener('click', () => {
        toggleDirector(name, { keepFocus: true });
        update();
      });
      return button;
    }));
    status.textContent = matches.length > limit
      ? `Showing ${limit} of ${matches.length.toLocaleString('en-US')} directors. Search to narrow the list.`
      : matches.length ? `${matches.length.toLocaleString('en-US')} directors found.` : 'No directors match that search.';
    if (active) ([...options.children].find((button) => button.dataset.director === active) || search).focus({ preventScroll: true });
  }

  disclosure.addEventListener('toggle', update);
  search.addEventListener('input', update);
  return { update };
}
