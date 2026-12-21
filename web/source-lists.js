import { compareAlphabeticallyIgnoringThe } from './catalog.js';
import { isLocalDevHost, selectedDevDataMode } from './dev-data.js';
import { safeUrl } from './safe-url.js';
import { normalizePercentEncoding, sourceListLabelForUrl } from './source-list-label.js';

// Holds the display label for each source list URL.
export function createSourceListLabels() {
  let labelByUrl = new Map();

  function setLabels(labels) {
    labelByUrl = labels;
  }

  function listLabel(value) {
    return labelByUrl.get(value)
      || sourceListLabelForUrl(value);
  }

  function compareSourceListUrls(left, right) {
    return compareAlphabeticallyIgnoringThe(listLabel(left), listLabel(right)) || left.localeCompare(right);
  }

  return { setLabels, listLabel, compareSourceListUrls };
}

export function sourceListUrl(value) {
  const safeListUrl = safeUrl(value, ['letterboxd.com']);
  if (!safeListUrl) return '';
  const url = new URL(safeListUrl);
  if (url.hostname === 'www.letterboxd.com') url.hostname = 'letterboxd.com';
  url.search = '';
  url.hash = '';
  url.pathname = normalizePercentEncoding(`${url.pathname.replace(/\/+$/, '')}/`);
  if (!/^\/[^/]+\/list\/[^/]+\/$/.test(url.pathname)) return '';
  return url.href;
}

export function canonicalSourceLists(values, normalize = sourceListUrl) {
  return [...new Set(values.map(normalize).filter(Boolean))];
}

export function prepareFilmsWithSourceLists(records, sourceLists) {
  if (isLocalDevHost() && selectedDevDataMode() === '100000' && records.every((film) => Array.isArray(film._sourceListUrls))) return records;
  const canonicalListUrls = new Map();
  const normalize = (url) => {
    if (!canonicalListUrls.has(url)) canonicalListUrls.set(url, sourceListUrl(url));
    return canonicalListUrls.get(url);
  };
  return records.map((film) => {
    const urls = film._sourceListUrls ?? film.list_ids.map((id) => sourceLists[id]);
    return { ...film, _sourceListUrls: canonicalSourceLists(urls, normalize) };
  });
}

export function filmSourceListUrls(film) {
  return film._sourceListUrls;
}

// Use full-catalogue counts. Put lists with unknown counts last.
export function sourceListsBySize(urls, counts, compareLabels) {
  return [...urls].sort((left, right) => {
    const leftCount = counts.get(left) ?? Infinity;
    const rightCount = counts.get(right) ?? Infinity;
    return (leftCount < rightCount ? -1 : leftCount > rightCount ? 1 : 0)
      || compareLabels(left, right);
  });
}
