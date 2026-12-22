import { initialFilmLimit } from './catalogue-pagination.js';
import { maxSearchLength, truncateSearch } from './url-state.js';

// Shows how many films the search covers. Returns the update function.
export function createSearchScope({ elements }) {
  const { searchInput, searchScopeLabel, searchHelp } = elements;
  searchHelp.textContent = 'Results follow the selected sort. Press slash to focus search; Escape to clear it.';

  function updateSearchScopeCount(count) {
    searchInput.dataset.searchScopeCount = String(count);
    const formatted = count.toLocaleString('en-US');
    const noun = count === 1 ? 'film' : 'films';
    const label = `Search these ${formatted} ${noun}`;
    const placeholder = `Search ${formatted} ${noun}`;
    const urlNotes = [];
    if (searchInput.dataset.queryMissingFromUrl === 'true') urlNotes.push('This search is too long to keep in a link and will reset if you reload.');
    if (searchInput.dataset.filtersMissingFromUrl === 'true') urlNotes.push('Some active filters or the selected order will reset if you reload because the link is too long.');
    const urlNote = urlNotes.length ? ` ${urlNotes.join(' ')}` : '';
    const help = `Search titles, years, directors, genres and source lists within ${formatted} ${noun} matching the active filters. Available fields depend on film metadata. Results follow the selected sort. Press slash to focus search; Escape to clear it.${urlNote}`;
    if (searchScopeLabel.textContent !== label) searchScopeLabel.textContent = label;
    if (searchInput.placeholder !== placeholder) searchInput.placeholder = placeholder;
    if (searchHelp.textContent !== help) searchHelp.textContent = help;
  }

  return { update: updateSearchScopeCount };
}

// Binds the search box: length limit, composition, live results, and URL updates.
export function bindSearchInput({ elements, state, catalogueHistory, render }) {
  const { searchInput } = elements;
  let searchRenderTimer = 0;
  let searchRevision = 0;

  function enforceSearchLength() {
    const value = searchInput.value;
    const bounded = truncateSearch(value);
    if (bounded === value) return false;
    const start = truncateSearch(value.slice(0, searchInput.selectionStart)).length;
    const end = truncateSearch(value.slice(0, searchInput.selectionEnd)).length;
    searchInput.value = bounded;
    searchInput.setSelectionRange(start, end);
    return true;
  }

  searchInput.addEventListener('beforeinput', (event) => {
    if (event.isComposing || searchInput.dataset.composing === 'true' || !event.inputType?.startsWith('insert')) return;
    const inserted = typeof event.data === 'string'
      ? event.data
      : event.dataTransfer?.getData('text/plain');
    if (typeof inserted !== 'string') return;
    const start = searchInput.selectionStart;
    const end = searchInput.selectionEnd;
    const retainedLength = searchInput.value.length - (end - start);
    const accepted = truncateSearch(inserted, Math.max(0, maxSearchLength - retainedLength));
    if (accepted === inserted && searchInput.value.length <= maxSearchLength) return;
    event.preventDefault();
    if (!accepted && inserted) return;
    searchInput.setRangeText(accepted, start, end, 'end');
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  });

  searchInput.addEventListener('input', (event) => {
    searchRevision += 1;
    if (event.isComposing || searchInput.dataset.composing === 'true') return;
    enforceSearchLength();
    catalogueHistory.beginSearchEdit();
    if (!searchInput.value.trim() && state.sort === 'relevance') state.sort = 'rank';
    state.visibleLimit = initialFilmLimit;
    state.resultWindowStart = 0;
    catalogueHistory.queueSearchUrlUpdate();
    window.clearTimeout(searchRenderTimer);
    searchRenderTimer = window.setTimeout(() => { void render(); }, 120);
  });
  searchInput.addEventListener('compositionstart', () => {
    searchInput.dataset.composing = 'true';
    window.clearTimeout(searchRenderTimer);
    catalogueHistory.cancelPendingSearchUpdate();
  });
  searchInput.addEventListener('compositionend', () => {
    delete searchInput.dataset.composing;
    enforceSearchLength();
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
  searchInput.addEventListener('blur', catalogueHistory.commitSearchEdit);
  return {
    async flush() {
      const revision = searchRevision;
      const query = searchInput.value;
      window.clearTimeout(searchRenderTimer);
      await render();
      return revision === searchRevision && query === searchInput.value;
    },
  };
}
