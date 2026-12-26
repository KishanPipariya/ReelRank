import { decadeSelection, decadeValues } from './decade-selection.js';
import { canonicalLanguageCode } from './language-label.js';

const validFilters = new Set(['all', 'unwatched', 'watched']);
export const supportedSorts = ['rank', 'title', 'year-newest', 'year-oldest', 'relevance',
  'runtime-shortest', 'runtime-longest', 'lists-most', 'lists-fewest'];
const validSorts = new Set(supportedSorts);
const validViews = new Set(['posters', 'ledger']);
const validRuntimes = new Set(['under-90', '90-120', 'over-120']);
// Leave room for a film-detail identifier or an explicit shared-view value.
export const maxStateUrlLength = 7800;
export const maxSearchLength = 512;

export function truncateSearch(query, limit = maxSearchLength) {
  const text = typeof query === 'string' ? query : '';
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  let units = 0;
  let bounded = '';
  for (const { segment } of segmenter.segment(text)) {
    if (units + segment.length > limit) break;
    bounded += segment;
    units += segment.length;
  }
  return bounded;
}
function boundedSearch(query) {
  return truncateSearch(query).trim();
}

export function normalizeViewFacets({ query = '', sort = 'rank', genres = [], directors = [], country = '', language = '', decade = '', genreMode = 'all' }) {
  const nonblank = (values) => [...new Set(values.filter((value) => value.trim()))];
  const search = boundedSearch(query);
  return {
    query: search,
    sort: validSorts.has(sort) && (sort !== 'relevance' || search) ? sort : 'rank',
    genres: nonblank(genres),
    directors: nonblank(directors),
    country: country.trim() ? country : '',
    language: canonicalLanguageCode(language),
    decade: decadeSelection(decade),
    genreMode: genreMode === 'any' ? 'any' : 'all',
  };
}

export function parseUrlState(search) {
  const params = new URLSearchParams(search);
  const filter = params.get('filter');
  const decades = params.getAll('decade').filter((value) => /^\d{4}$/.test(value)).map(Number);
  return {
    ...normalizeViewFacets({
      query: params.get('q') || '',
      sort: params.get('sort'),
      genres: params.getAll('genre'),
      directors: params.getAll('director'),
      country: params.get('country') || '',
      language: params.get('language') || '',
      decade: decades,
      genreMode: params.get('genre-match'),
    }),
    filter: validFilters.has(filter) ? filter : 'all',
    sourceLists: [...new Set(params.getAll('list'))],
    sourceListMode: params.get('list-match') === 'all' ? 'all' : 'any',
    runtime: validRuntimes.has(params.get('runtime')) ? params.get('runtime') : '',
    view: validViews.has(params.get('view')) ? params.get('view') : 'posters',
  };
}

export function fitStateUrlBudget(url, { preserve = [] } = {}) {
  const kept = new Set(preserve);
  if (url.href.length > maxStateUrlLength) {
    url.hash = '';
    const stateKeys = new Set([
      'q', 'filter', 'sort', 'genre', 'director', 'list', 'list-match', 'country', 'language',
      'decade', 'genre-match', 'runtime', 'view', 'film', 'data', 'demo',
    ]);
    for (const key of new Set(url.searchParams.keys())) {
      if (url.href.length <= maxStateUrlLength) break;
      if (!stateKeys.has(key)) url.searchParams.delete(key);
    }
  }
  if (url.href.length > maxStateUrlLength && !kept.has('q')) url.searchParams.delete('q');
  for (const key of ['list', 'director', 'genre', 'decade']) {
    while (url.href.length > maxStateUrlLength && url.searchParams.has(key) && !kept.has(key)) {
      const values = url.searchParams.getAll(key);
      url.searchParams.delete(key);
      values.slice(0, -1).forEach((value) => url.searchParams.append(key, value));
    }
  }
  for (const key of ['country', 'language', 'genre-match', 'runtime', 'sort', 'filter', 'view', 'data', 'demo']) {
    if (url.href.length <= maxStateUrlLength) break;
    if (!kept.has(key)) url.searchParams.delete(key);
  }
  if (url.href.length > maxStateUrlLength) {
    for (const key of new Set(url.searchParams.keys())) {
      if (url.href.length <= maxStateUrlLength) break;
      if (!kept.has(key)) url.searchParams.delete(key);
    }
  }
  if (url.href.length > maxStateUrlLength) {
    const preserved = [...kept].flatMap((key) => url.searchParams.getAll(key).map((value) => [key, value]));
    url.pathname = '/';
    url.search = '';
    url.hash = '';
    preserved.forEach(([key, value]) => url.searchParams.append(key, value));
  }
  return url;
}

export function urlForState(href, state, query) {
  const url = new URL(href);
  const search = boundedSearch(query);
  if (search) url.searchParams.set('q', search);
  else url.searchParams.delete('q');
  if (state.filter === 'all') url.searchParams.delete('filter');
  else url.searchParams.set('filter', state.filter);
  if (state.sort === 'rank') url.searchParams.delete('sort');
  else url.searchParams.set('sort', state.sort);
  for (const [key, values] of [['genre', state.genres], ['director', state.directors], ['list', state.sourceLists]]) {
    url.searchParams.delete(key);
    values.forEach((value) => url.searchParams.append(key, value));
  }
  if (state.genreMode === 'any') url.searchParams.set('genre-match', 'any');
  else url.searchParams.delete('genre-match');
  if (state.sourceListMode === 'all') url.searchParams.set('list-match', 'all');
  else url.searchParams.delete('list-match');
  if (state.country) url.searchParams.set('country', state.country);
  else url.searchParams.delete('country');
  const language = canonicalLanguageCode(state.language);
  if (language) url.searchParams.set('language', language);
  else url.searchParams.delete('language');
  url.searchParams.delete('decade');
  decadeValues(state.decade).forEach((year) => url.searchParams.append('decade', String(year)));
  if (state.runtime) url.searchParams.set('runtime', state.runtime);
  else url.searchParams.delete('runtime');
  if (state.view === 'ledger') url.searchParams.set('view', state.view);
  else url.searchParams.delete('view');
  return fitStateUrlBudget(url);
}
