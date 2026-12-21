import { registerBackdropDismiss } from './modal-dialogs.js';

// The mobile filter sheet: open, close, result count, and layout sync.
export function createMobileFilterDialog({ elements, state, lockModalScroll, unlockModalScroll, render, resetCatalogView }) {
  const {
    catalogFilters, catalogFiltersTrigger, catalogFilterDialog, mobileFilterDialogBody, catalogFiltersPanel,
    mobileFilterCloseButton, mobileFilterClearButton, mobileFilterShowResultsButton, mobileFilterLayout
  } = elements;
  const zeroHint = document.querySelector('#mobile-filter-zero-hint');

  function setMobileFilterCountPending() {
    zeroHint.hidden = true;
    mobileFilterShowResultsButton.disabled = true;
    mobileFilterShowResultsButton.textContent = 'Show films';
    mobileFilterShowResultsButton.setAttribute('aria-label', 'Show films and close filters. The result count is updating.');
    mobileFilterShowResultsButton.dataset.countPending = 'true';
  }

  function setMobileFilterResultCount(count, isCurrentRequest) {
    if (!isCurrentRequest) return;
    mobileFilterShowResultsButton.disabled = false;
    zeroHint.hidden = count !== 0;
    if (count === 0) {
      zeroHint.textContent = state.genres.length > 1
        ? 'No films match. Films must match every selected genre. Remove a genre, search term, or other filter to broaden the results.'
        : elements.searchInput.value.trim()
          ? 'No films match. Use Clear search above or remove a selected filter to broaden the results.'
          : 'No films match. Remove a selected filter to broaden the results.';
    }
    const formattedCount = count.toLocaleString('en-US');
    mobileFilterShowResultsButton.textContent = `Show ${formattedCount} ${count === 1 ? 'film' : 'films'}`;
    mobileFilterShowResultsButton.setAttribute('aria-label', `Show ${formattedCount} ${count === 1 ? 'film' : 'films'} and close filters`);
    mobileFilterShowResultsButton.dataset.countPending = 'false';
  }

  function closeMobileFilterDialog({ restoreFocus = true } = {}) {
    if (catalogFilterDialog.open) catalogFilterDialog.close();
    unlockModalScroll(catalogFilterDialog);
    if (catalogFilters.open) catalogFilters.open = false;
    if (restoreFocus) catalogFiltersTrigger.focus({ preventScroll: true });
  }

  function openMobileFilterDialog() {
    if (!mobileFilterLayout.matches || catalogFilterDialog.open) return;
    catalogFilterDialog.showModal();
    lockModalScroll(catalogFilterDialog);
    setMobileFilterCountPending();
    mobileFilterCloseButton.focus({ preventScroll: true });
  }

  function syncCatalogFilterDialogLayout() {
    if (mobileFilterLayout.matches) {
      const focused = catalogFiltersPanel.contains(document.activeElement) ? document.activeElement : null;
      if (catalogFiltersPanel.parentElement !== mobileFilterDialogBody) mobileFilterDialogBody.append(catalogFiltersPanel);
      if (catalogFilters.open) {
        const wasDialogOpen = catalogFilterDialog.open;
        openMobileFilterDialog();
        if (focused && !wasDialogOpen) {
          focused.focus({ preventScroll: true });
          focused.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
        if (!wasDialogOpen) void render();
      }
      return;
    }
    const focused = catalogFiltersPanel.contains(document.activeElement) ? document.activeElement : null;
    const wasOpen = catalogFilterDialog.open;
    if (wasOpen) {
      catalogFilterDialog.close();
      unlockModalScroll(catalogFilterDialog);
    }
    if (catalogFiltersPanel.parentElement !== catalogFilters) catalogFilters.insertBefore(catalogFiltersPanel, catalogFilterDialog);
    if (wasOpen) {
      (focused || catalogFiltersTrigger).focus({ preventScroll: true });
      if (focused) focused.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function bind() {
    catalogFilterDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeMobileFilterDialog();
    });
    catalogFilterDialog.addEventListener('close', () => {
      if (catalogFilterDialog.open) return;
      unlockModalScroll(catalogFilterDialog);
      if (!mobileFilterLayout.matches) return;
      if (catalogFilters.open) catalogFilters.open = false;
    });
    registerBackdropDismiss(catalogFilterDialog, () => closeMobileFilterDialog());
    mobileFilterCloseButton.addEventListener('click', () => closeMobileFilterDialog());
    mobileFilterShowResultsButton.addEventListener('click', () => {
      closeMobileFilterDialog({ restoreFocus: false });
      const results = document.querySelector('#catalogue-results');
      results.focus({ preventScroll: true });
      results.scrollIntoView({ block: 'start', behavior: 'instant' });
    });
    mobileFilterClearButton.addEventListener('click', () => resetCatalogView());
    syncCatalogFilterDialogLayout();
    mobileFilterLayout.addEventListener('change', syncCatalogFilterDialogLayout);
  }

  return {
    setCountPending: setMobileFilterCountPending,
    setResultCount: setMobileFilterResultCount,
    close: closeMobileFilterDialog,
    open: openMobileFilterDialog,
    bind,
  };
}
