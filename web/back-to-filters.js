import { decadeDescription } from './decade-selection.js';
import { languageLabel } from './catalogue-text.js';
import { sourceListLabel } from './source-list-label.js';
import { bindLedgerHeading } from './ledger-heading.js';

// The "Back to filters" shortcuts and the ledger overflow hint.
export function createBackToFilters({ elements, state, store, openMobileFilters }) {
  const { filmLedgerView, searchInput, sortSelect, backToFiltersButton, ledgerBackToFiltersButton } = elements;

  function updateBackToFiltersVisibility() {
    const controls = document.querySelector('#collection-controls');
    const bounds = controls.getBoundingClientRect();
    const actionsBounds = document.querySelector('.catalogue-actions').getBoundingClientRect();
    const controlsHavePassed = bounds.bottom <= 0 && actionsBounds.bottom <= 0;
    const inLedger = !filmLedgerView.hidden;
    const hidden = store.currentShownCount === 0 || !controlsHavePassed;
    let floatingHidden = hidden || inLedger;
    if (!floatingHidden) {
      backToFiltersButton.hidden = false;
      if (document.activeElement !== backToFiltersButton) {
        const shortcut = backToFiltersButton.getBoundingClientRect();
        floatingHidden = [...document.querySelectorAll('#main-content a[href], #main-content button:not([disabled]), #main-content summary, #main-content input, #main-content select, #main-content textarea, #main-content [tabindex="0"]')]
          .some((element) => {
            if (element === backToFiltersButton || element === ledgerBackToFiltersButton || element.closest('.film-detail-dialog, .poster-viewer-dialog')) return false;
            const bounds = element.getBoundingClientRect();
            if (bounds.right <= shortcut.left || bounds.left >= shortcut.right
              || bounds.bottom <= shortcut.top || bounds.top >= shortcut.bottom) return false;
            const style = getComputedStyle(element);
            return style.visibility !== 'hidden' && style.pointerEvents !== 'none' && element.getClientRects().length > 0;
          });
      }
    }
    if (backToFiltersButton.hidden !== floatingHidden) backToFiltersButton.hidden = floatingHidden;
    const ledgerShortcutHidden = hidden || !inLedger;
    if (ledgerBackToFiltersButton.hidden !== ledgerShortcutHidden) ledgerBackToFiltersButton.hidden = ledgerShortcutHidden;
    ledgerBackToFiltersButton.parentElement.hidden = ledgerShortcutHidden;
  }

  function updateLedgerOverflowHint() {
    const ledger = document.querySelector('#film-ledger-view');
    const scroll = ledger.querySelector('.film-ledger-scroll');
    const hasOverflow = !ledger.hidden && scroll.scrollWidth > scroll.clientWidth + 1;
    ledger.classList.toggle('has-horizontal-overflow', hasOverflow);
    if (hasOverflow) scroll.setAttribute('aria-describedby', 'film-ledger-scroll-hint');
    else scroll.removeAttribute('aria-describedby');
  }

  function updateBackToFiltersLabel() {
    const filterLabel = state.filter === 'all' ? 'All films' : `${state.filter[0].toLocaleUpperCase()}${state.filter.slice(1)}`;
    const viewDescription = [
      `${filterLabel} filter`,
      state.genres.length ? `genres ${state.genres.join(' and ')}` : '',
      state.directors.length ? `directors ${state.directors.join(' or ')}` : '',
      state.sourceLists.length ? `source lists ${state.sourceLists.map((url) => sourceListLabel(url, store.availableSourceLists)).join(state.sourceListMode === 'all' ? ' and ' : ' or ')}` : '',
      state.country ? `country ${state.country}` : '',
      state.language ? `original language ${languageLabel(state.language === 'unknown' ? '' : state.language)}` : '',
      state.decade !== '' ? `decades ${decadeDescription(state.decade)}` : '',
      state.runtime ? `running time ${state.runtime === 'under-90' ? 'under 90 minutes' : state.runtime === '90-120' ? '90 to 120 minutes' : 'over 120 minutes'}` : '',
      searchInput.value.trim() ? `search ${searchInput.value.trim()}` : '',
      state.sort !== 'rank' ? `sorted by ${sortSelect.options[sortSelect.selectedIndex].text}` : '',
    ].filter(Boolean).join(', ');
    const label = `Showing ${store.currentShownCount} of ${store.currentMatchCount} matching films. ${viewDescription}. Return to search and filters.`;
    backToFiltersButton.setAttribute('aria-label', label);
    ledgerBackToFiltersButton.setAttribute('aria-label', label);
  }

  function returnToFilters(event) {
    if (elements.mobileFilterLayout.matches) {
      event.stopPropagation();
      openMobileFilters();
      return;
    }
    searchInput.focus({ preventScroll: true });
    searchInput.closest('.search-box').scrollIntoView({
      behavior: 'instant',
      block: 'start',
    });
  }

  function bind() {
    bindLedgerHeading(filmLedgerView, ledgerBackToFiltersButton.parentElement);
    filmLedgerView.querySelector('.film-ledger-scroll').addEventListener('focusin', (event) => {
      if (document.documentElement.dataset.inputModality !== 'keyboard') return;
      const target = event.target.closest('a, button, [tabindex]');
      if (!target) return;
      window.requestAnimationFrame(() => {
        if (document.activeElement !== target) return;
        const scroll = filmLedgerView.querySelector('.film-ledger-scroll');
        const scrollBounds = scroll.getBoundingClientRect();
        const targetBounds = target.getBoundingClientRect();
        const shortcut = ledgerBackToFiltersButton.parentElement;
        const shortcutBounds = shortcut.getBoundingClientRect();
        const shortcutIsPinned = !shortcut.hidden && shortcutBounds.top <= 0 && shortcutBounds.bottom > 0;
        const heading = filmLedgerView.querySelector('.ledger-floating-head');
        const headingBottom = heading.hidden ? 0 : heading.getBoundingClientRect().bottom;
        const safeTop = Math.max(scrollBounds.top, shortcutIsPinned ? shortcutBounds.bottom : 0, headingBottom) + 8;
        const block = targetBounds.top < safeTop ? 'start' : targetBounds.bottom > scrollBounds.bottom ? 'end' : 'nearest';
        const inline = targetBounds.left < scrollBounds.left ? 'start' : targetBounds.right > scrollBounds.right ? 'end' : 'nearest';
        target.scrollIntoView({ block, inline, behavior: 'instant' });
      });
    });
    backToFiltersButton.addEventListener('click', returnToFilters);
    ledgerBackToFiltersButton.addEventListener('click', returnToFilters);
    let scrollFrame = 0;
    window.addEventListener('scroll', () => {
      if (scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        updateBackToFiltersVisibility();
      });
    }, { passive: true });
    window.addEventListener('resize', () => {
      updateBackToFiltersVisibility();
      updateLedgerOverflowHint();
    });
    document.addEventListener('focusin', updateBackToFiltersVisibility);
    document.querySelector('#main-content').addEventListener('click', () => requestAnimationFrame(updateBackToFiltersVisibility), true);
  }

  return { updateBackToFiltersVisibility, updateLedgerOverflowHint, updateBackToFiltersLabel, bind };
}
