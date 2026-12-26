import { decadeDescription } from './decade-selection.js';
import { filmDecade } from './catalog.js';
import { graphemePrefix } from './display-text.js';
import { languageLabel as formatLanguageLabel } from './language-label.js';
import { sourceListLabel } from './source-list-label.js';

export function formatEditionDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Date unavailable';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

export function editionColophonFor(catalogue) {
  const decadeCounts = new Map();
  const countryCounts = new Map();
  catalogue.forEach((film) => {
    const decade = filmDecade(film);
    if (decade !== null) decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
    [...new Set(Array.isArray(film.countries) ? film.countries : [])].forEach((country) => {
      if (typeof country === 'string' && country.trim()) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    });
  });
  const leadingDecade = [...decadeCounts].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0];
  const leadingCountry = [...countryCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
  return {
    decade: leadingDecade ? `${leadingDecade[0]}s` : '',
    country: leadingCountry ? leadingCountry[0] : '',
  };
}

export function programmeNoteFor(catalogue, selectedGenres = []) {
  const decadeCounts = new Map();
  const countryCounts = new Map();
  const genreCounts = new Map();
  catalogue.forEach((film) => {
    const decade = filmDecade(film);
    if (decade !== null) decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
    [...new Set(Array.isArray(film.countries) ? film.countries : [])].forEach((country) => {
      if (typeof country === 'string' && country.trim()) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
    });
    [...new Set(Array.isArray(film.genres) ? film.genres : [])].forEach((genre) => {
      if (typeof genre === 'string' && genre.trim()) genreCounts.set(genre, (genreCounts.get(genre) || 0) + 1);
    });
  });
  const leadingDecade = [...decadeCounts].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0];
  const leadingCountry = [...countryCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
  const leadingGenre = [...genreCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))[0];
  const details = [
    leadingGenre && !selectedGenres.includes(leadingGenre[0]) ? `Most common genre: ${leadingGenre[0]}` : '',
    leadingDecade ? `Most represented decade: ${leadingDecade[0]}s` : '',
    leadingCountry ? `Most common country: ${leadingCountry[0]}` : '',
  ].filter(Boolean);
  return `${catalogue.length.toLocaleString('en-US')} ${catalogue.length === 1 ? 'film' : 'films'}${details.length ? ` · ${details.join(' · ')}` : ''}`;
}

export function languageLabel(code) {
  return formatLanguageLabel(code, 'en');
}

export function languageNameFor(languageCode) {
  return languageCode ? formatLanguageLabel(languageCode) : '';
}

export function programmeHeadingFor({ state, query, matching, searchText, sourceLists }) {
  const defaultRankedView = state.filter === 'all' && state.sort === 'rank' && !query && state.genres.length === 0 && state.directors.length === 0 && state.sourceLists.length === 0 && !state.country && !state.language && state.decade === '' && !state.runtime;
  if (defaultRankedView) return { eyebrow: 'Highest list counts', title: 'Most listed' };
  if (state.directors.length === 1) return { eyebrow: 'Filmography in this edition', title: state.directors[0] };
  if (state.directors.length > 1) return { eyebrow: 'Director selection', title: `${state.directors.length} selected directors` };
  if (state.sourceLists.length === 1) {
    const sourceList = sourceLists.find((item) => item.url === state.sourceLists[0]);
    return { eyebrow: sourceList ? 'From a liked list' : 'Unavailable source list', title: sourceListLabel(state.sourceLists[0], sourceLists) };
  }
  if (state.sourceLists.length > 1) return { eyebrow: 'Source-list selection', title: `${state.sourceLists.length} selected lists` };
  if (state.country && state.decade !== '') {
    return { eyebrow: 'Films by country and decade', title: `${state.country} · ${decadeDescription(state.decade)}` };
  }
  if (state.country) return { eyebrow: 'Films by country', title: state.country };
  if (state.language) return { eyebrow: 'Films by original language', title: state.language === 'unknown' ? 'Unknown language' : languageNameFor(state.language) };
  if (state.decade !== '') return { eyebrow: 'Films by decade', title: decadeDescription(state.decade) };
  if (state.runtime) {
    const title = state.runtime === 'under-90' ? 'Under 90 minutes' : state.runtime === '90-120' ? '90–120 minutes' : 'Over 120 minutes';
    return { eyebrow: 'By running time', title };
  }
  if (state.genres.length) {
    const title = state.genres.slice(0, 2).join(' · ');
    return { eyebrow: 'Genre selection', title: state.genres.length > 2 ? `${title} +${state.genres.length - 2}` : title };
  }
  if (query) {
    const phrase = searchText.trim();
    return { eyebrow: 'Search results', title: graphemePrefix(phrase, 38) === phrase ? phrase : `${graphemePrefix(phrase, 35)}…` };
  }
  if (state.filter === 'watched') return { eyebrow: 'Watched collection', title: 'Films seen' };
  if (state.filter === 'unwatched') return { eyebrow: 'Unwatched films', title: 'Films to discover' };
  if (state.sort === 'year-newest') return { eyebrow: 'Sorted by year', title: 'Newest first' };
  if (state.sort === 'year-oldest') return { eyebrow: 'Sorted by year', title: 'Oldest first' };
  if (state.sort === 'title') return { eyebrow: 'Sorted by title', title: 'A–Z' };
  if (state.sort === 'runtime-shortest' || state.sort === 'runtime-longest') {
    return { eyebrow: 'Sorted by running time', title: state.sort === 'runtime-shortest' ? 'Shortest first' : 'Longest first' };
  }
  if (state.sort === 'lists-most' || state.sort === 'lists-fewest') {
    return { eyebrow: 'Sorted by list appearances', title: state.sort === 'lists-most' ? 'Most listed first' : 'Least listed first' };
  }
  return { eyebrow: 'Current selection', title: `${matching.length.toLocaleString('en-US')} ${matching.length === 1 ? 'film' : 'films'}` };
}
