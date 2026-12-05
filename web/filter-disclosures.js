// Opens, closes, and dismisses the filter panel and the catalogue tool disclosures.
export function bindFilterDisclosures({ elements, mobileFilterDialog, facetOptions, render }) {
  const {
    genreFilter, genreFilterTrigger, closeGenresButton, sourceListFilter, closeSourceListsButton,
    catalogFilters, catalogFilterDialog, scoreKey, catalogueToolsDisclosure
  } = elements;

  document.querySelectorAll('.more-filter-group').forEach((group) => {
    group.addEventListener('toggle', () => {
      if (!group.open) return;
      document.querySelectorAll('.more-filter-group[open]').forEach((other) => {
        if (other !== group) other.open = false;
      });
    });
  });
  catalogFilters.addEventListener('toggle', () => {
    if (catalogFilters.open) {
      mobileFilterDialog.open();
      void render({ sortGenresOnOpen: true });
    } else {
      if (catalogFilterDialog.open) catalogFilterDialog.close();
      facetOptions.setFilterCountsUpdating(false);
    }
  });
  genreFilter.addEventListener('toggle', () => {
    if (!genreFilter.open) return;
    void render({ sortGenresOnOpen: true });
  });
  closeGenresButton.addEventListener('click', () => {
    genreFilter.open = false;
    genreFilterTrigger.focus();
  });
  closeSourceListsButton.addEventListener('click', () => {
    sourceListFilter.open = false;
    sourceListFilter.querySelector('summary').focus();
  });
  catalogFilters.addEventListener('toggle', () => {
    if (catalogFilters.open) return;
    genreFilter.open = false;
    sourceListFilter.open = false;
  });
  document.addEventListener('click', (event) => {
    const eventPath = event.composedPath();
    if (genreFilter.open && !eventPath.includes(genreFilter)) genreFilter.open = false;
    if (sourceListFilter.open && !eventPath.includes(sourceListFilter)) sourceListFilter.open = false;
    if (scoreKey.open && !eventPath.includes(scoreKey)) scoreKey.open = false;
    if (catalogueToolsDisclosure.open && !eventPath.includes(catalogueToolsDisclosure)) catalogueToolsDisclosure.open = false;
    if (catalogFilters.open && !eventPath.includes(catalogFilters)) catalogFilters.open = false;
    const presetStatusRegion = document.querySelector('#preset-status');
    document.querySelectorAll('.catalogue-tool-group[open]').forEach((disclosure) => {
      if (!eventPath.includes(disclosure) && !eventPath.includes(presetStatusRegion)) disclosure.open = false;
    });
  });
  catalogueToolsDisclosure.addEventListener('toggle', () => {
    if (catalogueToolsDisclosure.open) return;
    catalogueToolsDisclosure.querySelectorAll('.catalogue-tool-group[open]').forEach((disclosure) => {
      disclosure.open = false;
    });
  });
}
