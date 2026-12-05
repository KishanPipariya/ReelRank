// The mobile filter sheet: open, close, result count, and layout sync.
export function createMobileFilterDialog({ elements, lockModalScroll, unlockModalScroll, render, resetCatalogView }) {
  const {
    catalogFilters, catalogFiltersTrigger, catalogFilterDialog, mobileFilterDialogBody, catalogFiltersPanel,
    mobileFilterCloseButton, mobileFilterClearButton, mobileFilterShowResultsButton, mobileFilterLayout
  } = elements;

  function setMobileFilterCountPending() {
    mobileFilterShowResultsButton.textContent = 'Show films';
    mobileFilterShowResultsButton.setAttribute('aria-label', 'Show films and close filters. The result count is updating.');
    mobileFilterShowResultsButton.dataset.countPending = 'true';
  }

  function setMobileFilterResultCount(count, isCurrentRequest) {
    if (!isCurrentRequest) return;
    const formattedCount = count.toLocaleString('en-US');
    mobileFilterShowResultsButton.textContent = `Show ${formattedCount} ${count === 1 ? 'film' : 'films'}`;
    mobileFilterShowResultsButton.setAttribute('aria-label', `Show ${formattedCount} matching ${count === 1 ? 'film' : 'films'} and close filters`);
    mobileFilterShowResultsButton.dataset.countPending = 'false';
  }

  function closeMobileFilterDialog({ restoreFocus = true } = {}) {
    if (catalogFilterDialog.open) catalogFilterDialog.close();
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
      if (catalogFiltersPanel.parentElement !== mobileFilterDialogBody) mobileFilterDialogBody.append(catalogFiltersPanel);
      if (catalogFilters.open) {
        const wasDialogOpen = catalogFilterDialog.open;
        openMobileFilterDialog();
        if (!wasDialogOpen) void render({ sortGenresOnOpen: true });
      }
      return;
    }
    if (catalogFilterDialog.open) closeMobileFilterDialog();
    if (catalogFiltersPanel.parentElement !== catalogFilters) catalogFilters.insertBefore(catalogFiltersPanel, catalogFilterDialog);
  }

  function bind() {
    catalogFilterDialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      closeMobileFilterDialog();
    });
    catalogFilterDialog.addEventListener('close', () => {
      unlockModalScroll(catalogFilterDialog);
      if (catalogFilters.open) catalogFilters.open = false;
    });
    catalogFilterDialog.addEventListener('click', (event) => {
      if (event.target === catalogFilterDialog) closeMobileFilterDialog();
    });
    mobileFilterCloseButton.addEventListener('click', () => closeMobileFilterDialog());
    mobileFilterShowResultsButton.addEventListener('click', () => closeMobileFilterDialog());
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
