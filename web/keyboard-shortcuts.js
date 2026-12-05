// Keyboard shortcuts for the catalogue: slash to search and Escape to close or clear.
export function bindKeyboardShortcuts({ elements, state, actions, catalogueHistory, mobileFilterDialog }) {
  const {
    programmeShareDetails, filmDetailDialog, posterViewerDialog, searchInput, genreFilter, genreFilterTrigger,
    sourceListFilter, catalogFilters, catalogFiltersTrigger, catalogFilterDialog, scoreKey, scoreKeySummary,
    catalogueToolsDisclosure
  } = elements;

  document.addEventListener('keydown', (event) => {
    if (filmDetailDialog.open || posterViewerDialog.open) return;
    if (event.key === 'Escape' && catalogFilterDialog.open) {
      event.preventDefault();
      mobileFilterDialog.close();
      return;
    }
    if (event.key === 'Escape' && document.activeElement === searchInput) {
      catalogueHistory.cancelPendingSearchUpdate();
      if (!state.searchEditing && !searchInput.value.trim()) {
        searchInput.blur();
        return;
      }
      actions.clearQuery();
      searchInput.blur();
      return;
    }
    if (event.key === 'Escape' && scoreKey.open) {
      event.preventDefault();
      const restoreFocus = scoreKey.contains(document.activeElement);
      scoreKey.open = false;
      if (restoreFocus) scoreKeySummary.focus();
      return;
    }
    if (event.key === 'Escape' && genreFilter.open && genreFilter.getClientRects().length > 0) {
      event.preventDefault();
      genreFilter.open = false;
      genreFilterTrigger.focus();
      return;
    }
    if (event.key === 'Escape' && sourceListFilter.open && sourceListFilter.getClientRects().length > 0) {
      event.preventDefault();
      sourceListFilter.open = false;
      sourceListFilter.querySelector('summary').focus();
      return;
    }
    if (
      event.key === 'Escape'
      && programmeShareDetails.open
      && programmeShareDetails.contains(document.activeElement)
      && programmeShareDetails.getClientRects().length > 0
    ) {
      event.preventDefault();
      programmeShareDetails.open = false;
      programmeShareDetails.querySelector('summary').focus();
      return;
    }
    const focusedOpenDisclosure = document.activeElement.closest('details[open]');
    if (event.key === 'Escape' && focusedOpenDisclosure && catalogFilters.contains(focusedOpenDisclosure)) {
      event.preventDefault();
      focusedOpenDisclosure.open = false;
      focusedOpenDisclosure.querySelector(':scope > summary')?.focus();
      return;
    }
    const openCatalogueToolGroup = [...document.querySelectorAll('.catalogue-tool-group[open]')]
      .find((disclosure) => disclosure.getClientRects().length > 0);
    if (event.key === 'Escape' && openCatalogueToolGroup) {
      event.preventDefault();
      openCatalogueToolGroup.open = false;
      openCatalogueToolGroup.querySelector('summary').focus();
      return;
    }
    if (event.key === 'Escape' && catalogueToolsDisclosure.open) {
      event.preventDefault();
      catalogueToolsDisclosure.open = false;
      catalogueToolsDisclosure.querySelector('summary').focus();
      return;
    }
    if (event.key === 'Escape' && catalogFilters.open) {
      event.preventDefault();
      catalogFilters.open = false;
      catalogFiltersTrigger.focus();
      return;
    }
    if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === 'Enter' && document.activeElement === searchInput) {
      catalogueHistory.commitSearchEdit();
      searchInput.blur();
    }
  });
}
