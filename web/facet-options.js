import { decadeValues } from './decade-selection.js';
import { compareAlphabeticallyIgnoringThe, filmDecade } from './catalog.js';
import { languageLabel } from './catalogue-text.js';
import { countLanguages } from './facet-counts.js';
import { sourceListLabelsForUrls } from './source-list-label.js';
import { canonicalSourceLists, filmSourceListUrls } from './source-lists.js';

// Builds the genre, source list, country, decade, runtime, and language filter options.
// Also updates their counts and decides which options are visible.
export function createFacetOptions({
  elements, state, store, sourceLabels, createCatalogueFacetCounter, actions, syncControls, updateUrlState,
}) {
  const {
    countryIndexToggle, countryIndex, countryIndexHeading, countryIndexSearch, countryIndexSearchControl,
    countryIndexEmpty, languageIndex, languageIndexOptions, languageIndexHeading, languageIndexToggle,
    languageIndexSearch, languageIndexSearchControl, languageIndexEmpty, searchInput, countryIndexOptions,
    decadeOptions, decadeIndexToggle, runtimeFilter, runtimeOptions, genreFilter, genreOptions,
    genreSearchInput, genreEmptyState, sourceListFilter, sourceListOptions, sourceListSearch, sourceListEmpty,
    catalogFilters, filterCountStatus, genreOptionsToggle, sourceListOptionsToggle
  } = elements;
  const facetQuickPickLimit = 4;
  let availableDecades = [];
  let leadingDecades = [];
  let countryAtlasSize = 0;
  let languageAtlasSize = 0;

  function setFilterCountsUpdating(updating) {
    filterCountStatus.hidden = !updating;
    filterCountStatus.textContent = updating ? 'Updating filter counts…' : '';
    const panel = catalogFilters.querySelector('.catalog-filters-panel');
    if (updating) panel.setAttribute('aria-busy', 'true');
    else panel.removeAttribute('aria-busy');
  }

  function updateFacetOptionCounts({ countries, decades, decadeTotal, genres, sourceLists, runtimes }) {
    countryIndexOptions.querySelectorAll('[data-country]').forEach((button) => {
      const count = countries.get(button.dataset.country) || 0;
      button.querySelector('small').textContent = count.toLocaleString('en-US');
      button.setAttribute('aria-label', `Filter by production country ${button.dataset.country}, ${count} ${count === 1 ? 'film' : 'films'}`);
    });
    decadeOptions.querySelectorAll('[data-decade]').forEach((button) => {
      const count = button.dataset.decade === '' ? decadeTotal : decades.get(Number(button.dataset.decade)) || 0;
      button.querySelector('.decade-option-count').textContent = count.toLocaleString('en-US');
    });
    genreOptions.querySelectorAll('.genre-option').forEach((option) => {
      const count = genres.get(option.querySelector('input').value) || 0;
      option.dataset.currentGenreCount = String(count);
      option.querySelector('.genre-option-count').textContent = count.toLocaleString('en-US');
    });
    sourceListOptions.querySelectorAll('.genre-option').forEach((option) => {
      option.querySelector('.genre-option-count').textContent = (sourceLists.get(option.dataset.sourceList) || 0).toLocaleString('en-US');
    });
    runtimeOptions.querySelectorAll('[data-runtime]').forEach((button) => {
      const count = runtimes.get(button.dataset.runtime) || 0;
      button.querySelector('.runtime-option-count').textContent = count.toLocaleString('en-US');
      button.setAttribute('aria-label', `${button.firstChild.textContent.trim()}, ${count} ${count === 1 ? 'film' : 'films'}`);
    });
  }

  function updateLanguageOptionCounts(counts) {
    languageIndexOptions.querySelectorAll('[data-language]').forEach((button) => {
      const count = counts.get(button.dataset.language) || 0;
      button.querySelector('small').textContent = count.toLocaleString('en-US');
      const label = button.querySelector('span')?.textContent || button.dataset.languageLabel;
      button.setAttribute('aria-label', `Filter by original language ${label}, ${count} ${count === 1 ? 'film' : 'films'}`);
    });
  }

  function setCountryIndexExpanded(expanded) {
    countryIndex.classList.toggle('is-expanded', expanded);
    countryIndexOptions.classList.toggle('is-expanded', expanded);
    countryIndexSearchControl.hidden = !expanded;
    if (!expanded) countryIndexSearch.value = '';
    countryIndexHeading.textContent = expanded ? 'Production countries' : 'Most common countries';
    countryIndexToggle.setAttribute('aria-expanded', String(expanded));
    countryIndexToggle.textContent = expanded ? `Show leading ${facetQuickPickLimit}` : `Show all ${countryAtlasSize} countries`;
    updateCountryIndexVisibility();
  }

  function updateCountryIndexVisibility() {
    const expanded = countryIndexOptions.classList.contains('is-expanded');
    const query = countryIndexSearch.value.trim().toLocaleLowerCase();
    let visibleCount = 0;
    countryIndexOptions.querySelectorAll('[data-country]').forEach((button, index) => {
      const inQuickPicks = index < facetQuickPickLimit;
      const matchesSearch = button.dataset.country.toLocaleLowerCase().includes(query);
      button.hidden = button.dataset.country !== state.country && ((!expanded && !inQuickPicks) || !matchesSearch);
      if (!button.hidden) visibleCount += 1;
    });
    countryIndexEmpty.hidden = !expanded || visibleCount > 0;
  }

  function setLanguageIndexExpanded(expanded) {
    languageIndex.classList.toggle('is-expanded', expanded);
    languageIndexOptions.classList.toggle('is-expanded', expanded);
    languageIndexSearchControl.hidden = !expanded;
    if (!expanded) languageIndexSearch.value = '';
    languageIndexHeading.textContent = expanded ? 'Original languages' : 'Most common languages';
    languageIndexToggle.setAttribute('aria-expanded', String(expanded));
    languageIndexToggle.textContent = expanded ? `Show leading ${facetQuickPickLimit}` : `Show all ${languageAtlasSize} languages`;
    updateLanguageIndexVisibility();
  }

  function setDecadeIndexExpanded(expanded) {
    decadeOptions.classList.toggle('is-expanded', expanded);
    decadeIndexToggle.setAttribute('aria-expanded', String(expanded));
    decadeIndexToggle.textContent = expanded ? 'Show leading decades' : `Show all ${availableDecades.length} decades`;
    updateDecadeIndexVisibility();
  }

  function updateDecadeIndexVisibility() {
    const expanded = decadeOptions.classList.contains('is-expanded');
    decadeOptions.querySelectorAll('[data-decade]').forEach((button) => {
      const value = button.dataset.decade;
      const isLeading = value === '' || leadingDecades.includes(Number(value));
      const isSelected = value !== '' && decadeValues(state.decade).includes(Number(value));
      button.hidden = !expanded && !isLeading && !isSelected;
    });
  }

  function updateLanguageIndexVisibility() {
    const expanded = languageIndexOptions.classList.contains('is-expanded');
    const query = languageIndexSearch.value.trim().toLocaleLowerCase();
    let visibleCount = 0;
    languageIndexOptions.querySelectorAll('[data-language]').forEach((button, index) => {
      const inQuickPicks = index < facetQuickPickLimit;
      const matchesSearch = button.dataset.languageLabel.includes(query);
      button.hidden = button.dataset.language !== state.language && ((!expanded && !inQuickPicks) || !matchesSearch);
      if (!button.hidden) visibleCount += 1;
    });
    languageIndexEmpty.hidden = !expanded || visibleCount > 0;
  }

  function buildGenreFilter() {
    const counts = new Map();
    store.films.forEach((film) => {
      [...new Set(Array.isArray(film.genres) ? film.genres : [])].forEach((genre) => {
        if (typeof genre === 'string' && genre.trim()) counts.set(genre, (counts.get(genre) || 0) + 1);
      });
    });
    const availableGenres = [...counts.keys()].sort((left, right) => counts.get(right) - counts.get(left) || left.localeCompare(right));
    genreFilter.hidden = availableGenres.length === 0;
    genreOptions.replaceChildren();
    availableGenres.forEach((genre, index) => {
      const label = document.createElement('label');
      label.className = 'genre-option';
      label.dataset.catalogueRank = String(index);
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = genre;
      checkbox.addEventListener('change', () => actions.toggleGenre(genre));
      const name = document.createElement('span');
      name.textContent = genre;
      const count = document.createElement('small');
      count.className = 'genre-option-count';
      count.textContent = counts.get(genre).toLocaleString('en-US');
      label.dataset.currentGenreCount = String(counts.get(genre));
      label.append(checkbox, name, count);
      genreOptions.append(label);
    });
    genreOptionsToggle.setAttribute('aria-expanded', 'false');
    genreOptionsToggle.hidden = availableGenres.length <= facetQuickPickLimit;
    genreSearchInput.value = '';
    updateGenreOptionVisibility();
    buildCatalogFilters();
    syncControls();
  }

  function buildCatalogFilters() {
    const sourceListCounts = new Map();
    for (const film of store.films) {
      for (const url of filmSourceListUrls(film)) {
        sourceListCounts.set(url, (sourceListCounts.get(url) || 0) + 1);
      }
    }
    store.sourceListCounts = sourceListCounts;
    const sourceListLabelByUrl = sourceListLabelsForUrls([...sourceListCounts.keys()]);
    sourceLabels.setLabels(sourceListLabelByUrl);
    store.availableSourceLists = [...sourceListCounts]
      .map(([url, count]) => ({ url, count, label: sourceListLabelByUrl.get(url) }))
      .sort((left, right) => right.count - left.count || compareAlphabeticallyIgnoringThe(left.label, right.label));
    sourceListOptionsToggle.setAttribute('aria-expanded', 'false');
    sourceListOptionsToggle.hidden = store.availableSourceLists.length <= facetQuickPickLimit;
    sourceListSearch.value = '';
    state.sourceLists = canonicalSourceLists(state.sourceLists).sort(sourceLabels.compareSourceListUrls);
    sourceListFilter.hidden = store.availableSourceLists.length === 0;
    sourceListOptions.replaceChildren(...store.availableSourceLists.map((sourceList) => {
      const option = document.createElement('label');
      option.className = 'genre-option';
      option.dataset.sourceList = sourceList.url;
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.value = sourceList.url;
      checkbox.addEventListener('change', () => actions.toggleSourceList(sourceList.url));
      const name = document.createElement('span');
      name.textContent = sourceList.label;
      const count = document.createElement('small');
      count.className = 'genre-option-count';
      count.textContent = sourceList.count.toLocaleString('en-US');
      option.append(checkbox, name, count);
      return option;
    }));
    updateSourceListOptionVisibility();

    const countryCounts = new Map();
    store.films.forEach((film) => {
      [...new Set(Array.isArray(film.countries) ? film.countries : [])].forEach((country) => {
        if (typeof country === 'string' && country.trim()) countryCounts.set(country, (countryCounts.get(country) || 0) + 1);
      });
    });
    const decadeCounts = new Map();
    store.films.forEach((film) => {
      const decade = filmDecade(film);
      if (decade !== null) decadeCounts.set(decade, (decadeCounts.get(decade) || 0) + 1);
    });
    const decades = [...decadeCounts.keys()].sort((a, b) => a - b);
    availableDecades = decades;
    leadingDecades = [...decades]
      .sort((a, b) => decadeCounts.get(b) - decadeCounts.get(a) || b - a)
      .slice(0, 3)
      .sort((a, b) => a - b);
    const countryAtlas = [...countryCounts].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
    countryAtlasSize = countryAtlas.length;
    countryIndexOptions.replaceChildren(...countryAtlas.map(([country, count], index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'country-index-option';
      button.hidden = index >= facetQuickPickLimit;
      button.dataset.country = country;
      button.setAttribute('aria-pressed', 'false');
      button.setAttribute('aria-label', `Filter by production country ${country}, ${count} films`);
      const name = document.createElement('span');
      name.textContent = country;
      const total = document.createElement('small');
      total.textContent = count.toLocaleString('en-US');
      button.append(name, total);
      button.addEventListener('click', () => actions.toggleCountry(country));
      return button;
    }));
    countryIndexToggle.hidden = countryAtlasSize <= facetQuickPickLimit;
    const allEras = document.createElement('button');
    allEras.type = 'button';
    allEras.className = 'decade-option decade-option-all';
    allEras.dataset.decade = '';
    allEras.setAttribute('aria-pressed', 'true');
    allEras.append(decadeOptionLabel('All eras', store.films.length));
    decadeOptions.replaceChildren(allEras, ...decades.map((decade) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'decade-option';
      button.dataset.decade = String(decade);
      button.setAttribute('aria-pressed', 'false');
      button.append(decadeOptionLabel(`${decade}s`, decadeCounts.get(decade)));
      return button;
    }));
    decadeIndexToggle.hidden = decades.length <= 3;
    setDecadeIndexExpanded(decadeValues(state.decade).some((year) => !leadingDecades.includes(year)));
    runtimeFilter.hidden = !store.films.some((film) => Number.isInteger(film.runtime_minutes) && film.runtime_minutes > 0);
    runtimeFilter.closest('.runtime-filter-group').hidden = runtimeFilter.hidden;
    setCountryIndexExpanded(countryIndexOptions.classList.contains('is-expanded'));
    updateUrlState({ replace: true });
  }

  function decadeOptionLabel(label, count) {
    const name = document.createElement('span');
    name.className = 'decade-option-label';
    name.textContent = label;
    const total = document.createElement('small');
    total.className = 'decade-option-count';
    total.textContent = count.toLocaleString('en-US');
    const fragment = document.createDocumentFragment();
    fragment.append(name, total);
    return fragment;
  }

  function updateGenreOptionVisibility() {
    const query = genreSearchInput.value.trim().toLocaleLowerCase();
    const options = [...genreOptions.querySelectorAll('.genre-option')];
    let visibleCount = 0;
    const expanded = genreOptionsToggle.getAttribute('aria-expanded') === 'true';
    options.forEach((option, index) => {
      const matches = option.querySelector('input').value.toLocaleLowerCase().includes(query);
      const selected = state.genres.includes(option.querySelector('input').value);
      option.hidden = !matches || (!query && !expanded && index >= facetQuickPickLimit && !selected);
      if (matches) visibleCount += 1;
    });
    genreOptionsToggle.hidden = options.length <= facetQuickPickLimit || Boolean(query);
    genreOptionsToggle.textContent = expanded ? `Show top ${facetQuickPickLimit}` : `Show all ${options.length.toLocaleString('en-US')} genres`;
    genreEmptyState.hidden = visibleCount > 0;
  }

  function sortGenreOptionsByCurrentCount() {
    // Keep the focused option attached while a pending count update completes.
    if (genreOptions.contains(document.activeElement)) return;
    const options = [...genreOptions.querySelectorAll('.genre-option')];
    const catalogueRank = (option) => Number(option.dataset.catalogueRank) || 0;
    const count = (option) => Number(option.dataset.currentGenreCount) || 0;
    const selected = options.filter((option) => state.genres.includes(option.querySelector('input').value));
    const unselected = options.filter((option) => !state.genres.includes(option.querySelector('input').value));
    selected.sort((left, right) => catalogueRank(left) - catalogueRank(right));
    unselected.sort((left, right) => count(right) - count(left) || catalogueRank(left) - catalogueRank(right));
    genreOptions.replaceChildren(...selected, ...unselected);
    updateGenreOptionVisibility();
  }

  function updateSourceListOptionVisibility() {
    const query = sourceListSearch.value.trim().toLocaleLowerCase();
    let visibleCount = 0;
    const options = [...sourceListOptions.querySelectorAll('.genre-option')];
    const expanded = sourceListOptionsToggle.getAttribute('aria-expanded') === 'true';
    options.forEach((option, index) => {
      const matches = [option.querySelector('span').textContent, option.dataset.sourceList].some((value) => value.toLocaleLowerCase().includes(query));
      const selected = state.sourceLists.includes(option.dataset.sourceList);
      option.hidden = !matches || (!query && !expanded && index >= facetQuickPickLimit && !selected);
      if (matches) visibleCount += 1;
    });
    sourceListOptionsToggle.hidden = options.length <= facetQuickPickLimit || Boolean(query);
    sourceListOptionsToggle.textContent = expanded ? `Show top ${facetQuickPickLimit}` : `Show all ${options.length.toLocaleString('en-US')} lists`;
    sourceListEmpty.hidden = visibleCount > 0;
  }

  function renderLanguageOptions(contextCounts) {
    const focusedCode = languageIndexOptions.contains(document.activeElement) ? document.activeElement.dataset.language : undefined;
    if (!contextCounts) {
      const { counts, addLanguage } = createCatalogueFacetCounter(searchInput.value.trim().toLocaleLowerCase());
      store.films.forEach(addLanguage);
      contextCounts = counts.languages;
    }

    const atlas = [...countLanguages(store.films)]
      .map(([code, total]) => ({ code, total, label: languageLabel(code) }))
      .sort((left, right) => right.total - left.total || left.label.localeCompare(right.label));
    languageAtlasSize = atlas.length;
    languageIndex.hidden = atlas.length === 0;
    languageIndexToggle.hidden = atlas.length <= facetQuickPickLimit;
    let focusReplacement;
    languageIndexOptions.replaceChildren(...atlas.map((language, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'country-index-option';
      button.hidden = index >= facetQuickPickLimit;
      button.dataset.language = language.code;
      if (language.code === focusedCode) focusReplacement = button;
      button.dataset.languageLabel = language.label.toLocaleLowerCase();
      button.setAttribute('aria-pressed', String(language.code === state.language));
      const name = document.createElement('span');
      name.textContent = language.label;
      button.append(name, document.createElement('small'));
      button.addEventListener('click', () => actions.toggleLanguage(language.code));
      return button;
    }));
    updateLanguageOptionCounts(contextCounts);
    setLanguageIndexExpanded(languageIndexOptions.classList.contains('is-expanded'));
    if (focusReplacement && !focusReplacement.hidden) focusReplacement.focus({ preventScroll: true });
    else if (focusedCode !== undefined) languageIndex.closest('details')?.querySelector('summary')?.focus({ preventScroll: true });
  }

  function bind() {
    genreSearchInput.addEventListener('input', updateGenreOptionVisibility);
    genreOptionsToggle.addEventListener('click', () => {
      genreOptionsToggle.setAttribute('aria-expanded', String(genreOptionsToggle.getAttribute('aria-expanded') !== 'true'));
      updateGenreOptionVisibility();
    });
    sourceListSearch.addEventListener('input', updateSourceListOptionVisibility);
    sourceListOptionsToggle.addEventListener('click', () => {
      sourceListOptionsToggle.setAttribute('aria-expanded', String(sourceListOptionsToggle.getAttribute('aria-expanded') !== 'true'));
      updateSourceListOptionVisibility();
    });
    countryIndexToggle.addEventListener('click', () => {
      setCountryIndexExpanded(countryIndexToggle.getAttribute('aria-expanded') !== 'true');
    });
    countryIndexSearch.addEventListener('input', updateCountryIndexVisibility);
    languageIndexToggle.addEventListener('click', () => {
      setLanguageIndexExpanded(languageIndexToggle.getAttribute('aria-expanded') !== 'true');
    });
    languageIndexSearch.addEventListener('input', updateLanguageIndexVisibility);
    decadeIndexToggle.addEventListener('click', () => {
      setDecadeIndexExpanded(decadeIndexToggle.getAttribute('aria-expanded') !== 'true');
    });
  }

  return {
    setFilterCountsUpdating,
    updateFacetOptionCounts,
    updateLanguageOptionCounts,
    setCountryIndexExpanded,
    setLanguageIndexExpanded,
    updateCountryIndexVisibility,
    updateLanguageIndexVisibility,
    setDecadeIndexExpanded,
    updateDecadeIndexVisibility,
    buildGenreFilter,
    updateGenreOptionVisibility,
    sortGenreOptionsByCurrentCount,
    updateSourceListOptionVisibility,
    renderLanguageOptions,
    bind,
  };
}
