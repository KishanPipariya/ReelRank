// Keyboard shortcuts for the catalogue: slash to search and Escape to close or clear.
export function bindKeyboardShortcuts({ elements, state, actions, catalogueHistory, mobileFilterDialog, searchControls }) {
  const {
    filmDetailDialog, posterViewerDialog, searchInput, catalogFilters, catalogFiltersTrigger, catalogFilterDialog,
    catalogueToolsDisclosure
  } = elements;

  document.addEventListener('keydown', async (event) => {
    if (event.isComposing || event.keyCode === 229 || searchInput.dataset.composing === 'true') return;
    if (filmDetailDialog.open || posterViewerDialog.open) return;
    const focusedOpenDisclosure = document.activeElement.closest('details[open]');
    if (event.key === 'Escape' && focusedOpenDisclosure
      && (catalogFilters.contains(focusedOpenDisclosure) || catalogFilterDialog.contains(focusedOpenDisclosure))
      && focusedOpenDisclosure !== catalogFilters) {
      event.preventDefault();
      focusedOpenDisclosure.open = false;
      focusedOpenDisclosure.querySelector(':scope > summary')?.focus();
      return;
    }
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
      event.preventDefault();
      actions.clearQuery();
      return;
    }
    if (event.key === 'Escape' && focusedOpenDisclosure
      && catalogueToolsDisclosure.contains(focusedOpenDisclosure)) {
      event.preventDefault();
      focusedOpenDisclosure.open = false;
      focusedOpenDisclosure.querySelector(':scope > summary')?.focus();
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
    if (event.key === '/' && !event.defaultPrevented && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey
      && !catalogFilterDialog.open
      && !document.activeElement.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) {
      event.preventDefault();
      searchInput.focus();
    }
    if (event.key === 'Enter' && document.activeElement === searchInput) {
      event.preventDefault();
      catalogueHistory.commitSearchEdit();
      const current = await searchControls.flush();
      if (!current || document.activeElement !== searchInput) return;
      const results = document.querySelector('#catalogue-results');
      results.focus({ preventScroll: true });
      results.scrollIntoView({ block: 'start', behavior: 'instant' });
    }
  });
}
