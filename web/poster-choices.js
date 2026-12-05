import { filmIdentifier, findFilmByIdentifier } from './film-navigation.js';

// Reads and writes the poster choices that the reader saves in this browser.
export function createPosterChoices({ state, store, readPreferences, savePreferences, getFilmViews, syncControls, updateUrlState, render }) {
  function currentFilmFor(film) {
    return findFilmByIdentifier(store.films, filmIdentifier(film)) || film;
  }

  function applyPosterUrl(film, url) {
    const current = currentFilmFor(film);
    for (const record of new Set([film, current])) {
      if (url === undefined) delete record.poster_url;
      else record.poster_url = url;
      store.filmCardByFilm.delete(record);
    }
    getFilmViews().updatePosterForFilm(current, url);
    render();
  }

  function resetPosterChoice(film) {
    const current = currentFilmFor(film);
    const choices = { ...(readPreferences().posterChoices || {}) };
    if (!Number.isSafeInteger(current.tmdb_id) || !Object.hasOwn(choices, String(current.tmdb_id))) return false;
    delete choices[String(current.tmdb_id)];
    if (!savePreferences({ posterChoices: choices })) return false;
    applyPosterUrl(film, store.originalPosterByFilm.get(current));
    return true;
  }

  function applyLocalPreferences({ view, posterChoices = {} } = {}) {
    if (view !== undefined) {
      state.view = view;
      syncControls();
      updateUrlState({ replace: true });
    }
    for (const film of store.films) {
      const original = store.originalPosterByFilm.get(film);
      const selected = Number.isSafeInteger(film.tmdb_id) ? posterChoices[String(film.tmdb_id)] : '';
      if (selected) film.poster_url = selected;
      else if (original === undefined) delete film.poster_url;
      else film.poster_url = original;
      store.filmCardByFilm.delete(film);
      getFilmViews().updatePosterForFilm(film, film.poster_url);
    }
    render();
  }

  function rememberPosterChoice(film, url) {
    const current = currentFilmFor(film);
    if (!Number.isSafeInteger(current.tmdb_id)) return false;
    const choices = { ...(readPreferences().posterChoices || {}), [String(current.tmdb_id)]: url };
    if (!savePreferences({ posterChoices: choices })) return false;
    applyPosterUrl(film, url);
    return true;
  }

  function hasPosterChoice(film) {
    const current = currentFilmFor(film);
    return Number.isSafeInteger(current.tmdb_id)
      && Object.hasOwn(readPreferences().posterChoices || {}, String(current.tmdb_id));
  }

  return {
    currentFilmFor,
    applyPosterUrl,
    resetPosterChoice,
    applyLocalPreferences,
    rememberPosterChoice,
    hasPosterChoice,
  };
}
