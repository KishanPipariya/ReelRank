import { decadeValues } from './decade-selection.js';
import { canonicalLanguageCode } from './language-label.js';

const OPTIONAL_ARABIC_MARKS = /[\u0610-\u061A\u064B-\u0652\u0656-\u065E\u0670\u06D6-\u06ED\u08D3-\u08FF]/u;

function normalizeArabicDigits(value) {
  return String(value || '').replace(/[\u0660-\u0669\u06F0-\u06F9]/gu, (digit) => {
    const codePoint = digit.codePointAt(0);
    const zero = codePoint >= 0x06F0 ? 0x06F0 : 0x0660;
    return String(codePoint - zero);
  });
}

function supportedYear(value) {
  const year = String(value || '').trim();
  return /^\d{4}$/.test(year) && Number(year) >= 1000 ? year : '';
}

export function filmDecade(film) {
  const year = filmYearNumberFor(film);
  return year !== null && year >= 1000 ? Math.floor(year / 10) * 10 : null;
}

export function filmYearFor(film) {
  return supportedYear(film?.year) || supportedYear(film?.letterboxd_year);
}

export function filmYearNumberFor(film) {
  const year = filmYearFor(film);
  return year ? Number(year) : null;
}

export function buildSearchText(film, sourceListLabels = []) {
  const releaseYears = [supportedYear(film.year), supportedYear(film.letterboxd_year)].filter(Boolean);
  return [
    film.title, film.letterboxd_title, ...releaseYears, film.original_title,
    ...(Array.isArray(film.genres) ? film.genres : []),
    ...(Array.isArray(film.directors) ? film.directors : []),
    ...sourceListLabels,
  ].filter(Boolean).join(' ').toLocaleLowerCase();
}

export function normalizeSearchText(value, { preserveArabicMarks = false } = {}) {
  return normalizeArabicDigits(String(value || '').normalize('NFKD'))
    .replace(/\p{Variation_Selector}/gu, '')
    .replace(/[#*0-9]\u20E3/gu, ' ')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .replace(/(\p{Script=Greek})(\p{M}+)/gu, (_, letter, marks) => `${letter}${[...marks].filter((mark) => mark === '\u0308' || mark === '\u0344').join('')}`)
    .replace(/(\p{Script=Arabic})(\p{M}+)/gu, (_, letter, marks) => `${letter}${[...marks].filter((mark) => preserveArabicMarks || !OPTIONAL_ARABIC_MARKS.test(mark)).join('')}`)
    .replace(/[Đđ]/g, (letter) => letter === 'Đ' ? 'D' : 'd')
    .toLocaleLowerCase().replace(/ς/g, 'σ').replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim().replace(/\s+/g, ' ').normalize('NFC');
}

function literalSearchText(value) {
  return String(value || '').normalize('NFKC').replace(/\p{Variation_Selector}/gu, '').trim();
}

const internalSearchPunctuation = /(?<=\p{L})['’‐‑–—·.-](?=\p{L})/u;

export function joinedSearchText(value) {
  return normalizeSearchText(String(value || '').replace(/(?<=\p{L})['’‐‑–—·.-](?=\p{L})/gu, ''));
}

function yieldToCatalogueTask() {
  if (typeof globalThis.scheduler?.yield === 'function') return globalThis.scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

const graphemeSegmenter = typeof Intl.Segmenter === 'function'
  ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
  : null;

function emojiSearchTermsFor(value) {
  const literal = literalSearchText(value).toLocaleLowerCase();
  if (!graphemeSegmenter) return [];
  return [...graphemeSegmenter.segment(literal)]
    .map(({ segment }) => segment)
    .filter(isEmojiSearchGrapheme);
}

function emojiGraphemesFor(value) {
  if (!graphemeSegmenter) return [];
  return [...graphemeSegmenter.segment(literalSearchText(value).toLocaleLowerCase())]
    .map(({ segment }) => segment)
    .filter(isEmojiSearchGrapheme);
}

function isEmojiSearchGrapheme(segment) {
  return /[\p{Extended_Pictographic}\p{Regional_Indicator}]/u.test(segment)
    || /^[#*0-9]\u20E3$/u.test(segment);
}

const normalizedSearchCache = new WeakMap();
let lastSearchQuery;

function searchQueryFor(value) {
  if (lastSearchQuery?.value === value) return lastSearchQuery;
  const normalized = normalizeSearchText(value);
  lastSearchQuery = {
    value,
    terms: normalized ? normalized.split(' ') : [],
    emojiTerms: emojiSearchTermsFor(value),
    literal: normalized ? '' : literalSearchText(value),
  };
  return lastSearchQuery;
}

export function matchesFilm(film, filters, sourceListUrls = film._sourceListUrls || [], sourceListLabels = [], searchText = buildSearchText(film, sourceListLabels)) {
  const genres = Array.isArray(film.genres) ? film.genres : [];
  if (filters.genres?.length && !(filters.genreMode === 'any'
    ? filters.genres.some((genre) => genres.includes(genre))
    : filters.genres.every((genre) => genres.includes(genre)))) return false;
  const directors = Array.isArray(film.directors) ? film.directors : [];
  if (filters.directors?.length && !filters.directors.some((director) => directors.includes(director))) return false;
  if (filters.sourceLists?.length && !(filters.sourceListMode === 'all'
    ? filters.sourceLists.every((url) => sourceListUrls.includes(url))
    : filters.sourceLists.some((url) => sourceListUrls.includes(url)))) return false;
  if (filters.country && !(Array.isArray(film.countries) && film.countries.includes(filters.country))) return false;
  if (filters.language) {
    const code = canonicalLanguageCode(film.original_language) || 'unknown';
    if (code !== canonicalLanguageCode(filters.language)) return false;
  }
  if (filters.decade !== undefined && filters.decade !== '') {
    const decades = decadeValues(filters.decade);
    if (decades.length && !decades.includes(filmDecade(film))) return false;
  }
  if (filters.runtime) {
    const runtime = Number(film.runtime_minutes);
    if (!Number.isInteger(runtime) || runtime <= 0) return false;
    if (filters.runtime === 'under-90' && runtime >= 90) return false;
    if (filters.runtime === '90-120' && (runtime < 90 || runtime > 120)) return false;
    if (filters.runtime === 'over-120' && runtime <= 120) return false;
  }
  if (!filters.query) return true;
  const { terms, emojiTerms, literal } = searchQueryFor(filters.query);
  let cached = normalizedSearchCache.get(film);
  if (!cached || cached.source !== searchText) {
    cached = {
      source: searchText,
      normalized: normalizeSearchText(searchText),
      joined: internalSearchPunctuation.test(searchText) ? joinedSearchText(searchText) : '',
      literal: literalSearchText(searchText).toLocaleLowerCase(),
    };
    normalizedSearchCache.set(film, cached);
  }
  if (emojiTerms.some((term) => !cached.literal.includes(term))) return false;
  if (emojiTerms.length && !cached.emojiGraphemes) cached.emojiGraphemes = new Set(emojiGraphemesFor(searchText));
  if (!terms.length) {
    const otherLiteral = emojiTerms.reduce((remaining, term) => remaining.replaceAll(term, ''), literal.toLocaleLowerCase()).trim();
    return emojiTerms.every((term) => cached.emojiGraphemes?.has(term))
      && (!otherLiteral || cached.literal.includes(otherLiteral));
  }
  const normalizedText = cached.normalized;
  return terms.every((term) => normalizedText.includes(term) || cached.joined.includes(term))
    && emojiTerms.every((term) => cached.emojiGraphemes?.has(term));
}

export function createCatalogueSelection({ matches, matchesSearchScope, matchesWatch }) {
  const selection = { matching: [], watchedCount: 0, unwatchedCount: 0, searchScopeCount: 0, highestScore: 1 };

  function addFilm(film) {
    const inWatchTab = matchesWatch(film);
    // Search scope ignores the query, and watch badges ignore the active watch tab.
    if (inWatchTab && matchesSearchScope(film)) selection.searchScopeCount += 1;
    if (!matches(film)) return;
    if (film.watched) selection.watchedCount += 1;
    else selection.unwatchedCount += 1;
    if (!inWatchTab) return;
    selection.matching.push(film);
    selection.highestScore = Math.max(selection.highestScore, Number(film.liked_in) || 0);
  }

  return { selection, addFilm };
}

function titleSortKey(value) {
  const title = String(value || '').trim();
  const withoutArticle = title.replace(/^the\s+(.+)$/i, '$1');
  return withoutArticle || title;
}

export function compareAlphabeticallyIgnoringThe(left, right) {
  const leftText = String(left || '').trim();
  const rightText = String(right || '').trim();
  return titleSortKey(leftText).localeCompare(titleSortKey(rightText))
    || leftText.localeCompare(rightText);
}

export function compareFilms(left, right, sort, rankByFilm) {
  const leftRank = rankByFilm.get(left) ?? 0;
  const rightRank = rankByFilm.get(right) ?? 0;
  if (sort === 'title') return compareAlphabeticallyIgnoringThe(left.title, right.title) || leftRank - rightRank;
  if (sort === 'runtime-shortest' || sort === 'runtime-longest') {
    const runtime = (film) => Number.isInteger(Number(film.runtime_minutes)) && Number(film.runtime_minutes) > 0
      ? Number(film.runtime_minutes) : null;
    const a = runtime(left);
    const b = runtime(right);
    if ((a === null) !== (b === null)) return a === null ? 1 : -1;
    return (sort === 'runtime-shortest' ? a - b : b - a) || leftRank - rightRank;
  }
  if (sort === 'lists-most' || sort === 'lists-fewest') {
    const a = Number(left.liked_in) || 0;
    const b = Number(right.liked_in) || 0;
    return (sort === 'lists-most' ? b - a : a - b) || leftRank - rightRank;
  }
  if (sort === 'year-newest' || sort === 'year-oldest') {
    const leftYear = filmYearNumberFor(left);
    const rightYear = filmYearNumberFor(right);
    const leftHasYear = leftYear !== null;
    const rightHasYear = rightYear !== null;
    if (leftHasYear !== rightHasYear) return leftHasYear ? -1 : 1;
    const difference = sort === 'year-newest' ? rightYear - leftYear : leftYear - rightYear;
    return difference || leftRank - rightRank;
  }
  return leftRank - rightRank;
}

function relevanceContext(query) {
  const normalizedQuery = normalizeSearchText(query);
  return { normalizedQuery, terms: normalizedQuery ? normalizedQuery.split(' ') : [], literal: normalizedQuery ? '' : literalSearchText(query), rawQuery: String(query || '') };
}

function titleRelevanceScore(titleValues, normalizedTitles, query) {
  const exactQuery = normalizeSearchText(query, { preserveArabicMarks: true });
  if (titleValues.some((value) => normalizeSearchText(value, { preserveArabicMarks: true }) === exactQuery)) return 0;
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedTitles.includes(normalizedQuery)) return null;
  return 1;
}

function relevanceScoreForContext(film, { normalizedQuery, terms, literal, rawQuery }) {
  if (!normalizedQuery) {
    if (!literal) return 99;
    const titles = [film.title, film.letterboxd_title, film.original_title].map(literalSearchText);
    if (titles.includes(literal)) return 0;
    return titles.some((value) => value.includes(literal)) ? 1 : 3;
  }
  const titleValues = [film.title, film.letterboxd_title, film.original_title].map((value) => String(value || ''));
  const normalizedTitles = titleValues.map(normalizeSearchText);
  const title = normalizedTitles[0] || '';
  const letterboxdTitle = normalizedTitles[1] || '';
  const originalTitle = normalizedTitles[2] || '';
  const directors = (Array.isArray(film.directors) ? film.directors : []).map(normalizeSearchText);
  const titleScore = titleRelevanceScore(titleValues, normalizedTitles, rawQuery);
  if (titleScore !== null) return titleScore;
  if (titleValues.some((value) => internalSearchPunctuation.test(value) && joinedSearchText(value) === normalizedQuery)) return 0;
  const withoutYear = terms.filter((term) => !/^\d{4}$/.test(term)).join(' ');
  const yearTerms = terms.filter((term) => /^\d{4}$/.test(term));
  const knownYears = [filmYearFor(film), supportedYear(film.letterboxd_year)].filter(Boolean);
  const yearsMatch = yearTerms.length > 0 && yearTerms.every((term) => knownYears.includes(term));
  if (yearsMatch) {
    const rawWithoutYear = normalizeSearchText(rawQuery, { preserveArabicMarks: true })
      .split(' ')
      .filter((term) => !/^\d{4}$/.test(term))
      .join(' ');
    const yearlessTitleScore = titleRelevanceScore(titleValues, normalizedTitles, rawWithoutYear);
    if (yearlessTitleScore !== null && normalizedTitles.includes(withoutYear)) return yearlessTitleScore;
  }
  const meaningfulTerms = terms.filter((term) => term.length >= 3);
  const wordTerms = terms.filter((term) => !/^\d{4}$/.test(term));
  if (wordTerms.length && wordTerms.every((term) => term.length >= 1)
    && normalizedTitles.some((value) => wordTerms.every((term) => value.split(' ').includes(term)))) return 1;
  if (wordTerms.length && wordTerms.every((term) => term.length >= 2)
    && normalizedTitles.some((value) => wordTerms.every((term) => value.includes(term)))) return 1.5;
  if (meaningfulTerms.length && titleValues.some((value) => internalSearchPunctuation.test(value)
    && meaningfulTerms.every((term) => joinedSearchText(value).includes(term)))) return 1.5;
  if ([title, letterboxdTitle, originalTitle].some((value) => value && withoutYear && value === withoutYear)) return 1;
  if ([title, letterboxdTitle, originalTitle].some((value) => value && meaningfulTerms.some((term) => value.includes(term)))) return 1.5;
  const directorTerms = terms.filter((term) => !yearTerms.includes(term) && term.length >= 3);
  if (directorTerms.length && Array.isArray(film.directors)
    && film.directors.some((value) => internalSearchPunctuation.test(value)
      && directorTerms.every((term) => joinedSearchText(value).includes(term)))) return 2;
  if (directorTerms.length && directors.some((value) => directorTerms.every((term) => value.includes(term)))) return 2;
  return 3;
}

export function relevanceScore(film, query) {
  return relevanceScoreForContext(film, relevanceContext(query));
}

export function compareRelevance(left, right, query, rankByFilm) {
  return relevanceScore(left, query) - relevanceScore(right, query)
    || compareFilms(left, right, 'rank', rankByFilm);
}

export function bestRelevanceFilm(films, query, rankByFilm) {
  const context = relevanceContext(query);
  let best = null;
  let bestScore = Infinity;
  let bestRank = Infinity;
  for (const film of films) {
    const score = relevanceScoreForContext(film, context);
    const rank = rankByFilm.get(film) ?? 0;
    if (score < bestScore || (score === bestScore && rank < bestRank)) {
      best = film;
      bestScore = score;
      bestRank = rank;
    }
  }
  return best;
}

export async function bestRelevanceFilmInChunks(films, query, rankByFilm, isCancelled = () => false) {
  const context = relevanceContext(query);
  let best = null;
  let bestScore = Infinity;
  let bestRank = Infinity;
  for (let index = 0; index < films.length; index += 1) {
    const film = films[index];
    const score = relevanceScoreForContext(film, context);
    const rank = rankByFilm.get(film) ?? 0;
    if (score < bestScore || (score === bestScore && rank < bestRank)) {
      best = film;
      bestScore = score;
      bestRank = rank;
    }
    if (index > 0 && index % 500 === 0) {
      await yieldToCatalogueTask();
      if (isCancelled()) return undefined;
    }
  }
  return best;
}

export async function sortFilmsInChunks(films, compare, isCancelled = () => false) {
  if (isCancelled()) return undefined;
  if (films.length < 2) return films.slice();
  let source = films.slice();
  let target = new Array(films.length);
  let nextYieldAt = (globalThis.performance?.now?.() ?? Date.now()) + 8;

  for (let width = 1; width < films.length; width *= 2) {
    let work = 0;
    for (let start = 0; start < films.length; start += width * 2) {
      const middle = Math.min(start + width, films.length);
      const end = Math.min(start + width * 2, films.length);
      let left = start;
      let right = middle;
      let output = start;
      while (left < middle && right < end) {
        target[output++] = compare(source[left], source[right]) <= 0 ? source[left++] : source[right++];
        work += 1;
        if (work >= 500) {
          work = 0;
          if ((globalThis.performance?.now?.() ?? Date.now()) >= nextYieldAt) {
            await yieldToCatalogueTask();
            if (isCancelled()) return undefined;
            nextYieldAt = (globalThis.performance?.now?.() ?? Date.now()) + 8;
          }
        }
      }
      while (left < middle) {
        target[output++] = source[left++];
        work += 1;
        if (work >= 500) {
          work = 0;
          if ((globalThis.performance?.now?.() ?? Date.now()) >= nextYieldAt) {
            await yieldToCatalogueTask();
            if (isCancelled()) return undefined;
            nextYieldAt = (globalThis.performance?.now?.() ?? Date.now()) + 8;
          }
        }
      }
      while (right < end) {
        target[output++] = source[right++];
        work += 1;
        if (work >= 500) {
          work = 0;
          if ((globalThis.performance?.now?.() ?? Date.now()) >= nextYieldAt) {
            await yieldToCatalogueTask();
            if (isCancelled()) return undefined;
            nextYieldAt = (globalThis.performance?.now?.() ?? Date.now()) + 8;
          }
        }
      }
    }
    if ((globalThis.performance?.now?.() ?? Date.now()) >= nextYieldAt) {
      await yieldToCatalogueTask();
      if (isCancelled()) return undefined;
    }
    [source, target] = [target, source];
  }
  return source;
}

export async function sortFilmsByRelevanceInChunks(films, query, rankByFilm, isCancelled = () => false) {
  const context = relevanceContext(query);
  const scored = [];
  for (let index = 0; index < films.length; index += 1) {
    const film = films[index];
    scored.push({ film, score: relevanceScoreForContext(film, context), rank: rankByFilm.get(film) ?? 0 });
    if (index > 0 && index % 500 === 0) {
      await yieldToCatalogueTask();
      if (isCancelled()) return undefined;
    }
  }
  const sorted = await sortFilmsInChunks(scored, (left, right) => left.score - right.score || left.rank - right.rank, isCancelled);
  return sorted?.map(({ film }) => film);
}
