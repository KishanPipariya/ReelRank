import { filmYearFor } from './catalog.js';
import { setGenreLabel } from './film-components.js';
import { filmIdentifier } from './film-navigation.js';
import { canonicalLanguageCode } from './language-label.js';
import { runtimeLabelFor } from './runtime-label.js';
import { languageNameFor } from './catalogue-text.js';
import { filmSourceListUrls, sourceListsBySize } from './source-lists.js';

export function makeLink(label, href, className = '') {
  const link = document.createElement('a');
  link.textContent = label;
  link.href = href;
  link.target = '_blank';
  link.rel = 'noreferrer';
  link.setAttribute('aria-label', `${label}, opens in a new tab`);
  if (className) link.className = className;
  return link;
}

// Builds the small DOM pieces that film cards, ledger rows, and film details share.
export function createFilmFragments({
  state, store, sourceLabels,
  toggleGenre, toggleDirector, toggleCountry, focusCollectionTitleAfterFilter,
  openFilmDetails, getFilmDetailUrl,
}) {
  const filmMetadataBatchSize = 8;

  function scoreMeterFor(film, className) {
    const score = Number(film.liked_in) || 0;
    const meter = document.createElement('span');
    meter.className = className;
    meter.setAttribute('aria-hidden', 'true');
    meter.style.setProperty('--score-share', `${Math.max(0, Math.min(100, (score / store.currentHighestScore) * 100))}%`);
    meter.append(document.createElement('span'));
    return meter;
  }

  function genreChipFor(genre) {
    const tag = document.createElement('button');
    tag.type = 'button';
    tag.className = 'genre-tag';
    tag.dataset.genre = genre;
    setGenreLabel(tag, genre);
    tag.setAttribute('aria-label', `Filter by ${genre}`);
    tag.setAttribute('aria-pressed', String(state.genres.includes(genre)));
    tag.addEventListener('click', () => {
      toggleGenre(genre);
      focusCollectionTitleAfterFilter();
    });
    return tag;
  }

  function directorCreditFor(directors, className, beforeFilter) {
    if (!directors.length) return null;
    const credit = document.createElement('p');
    credit.className = className;
    credit.dir = 'ltr';
    credit.append(document.createTextNode('Directed by '));
    const initialCount = Math.min(2, directors.length);
    let visibleCount = initialCount;
    const appendDirector = (director, index) => {
      const before = credit.querySelector('.director-more-button');
      if (index) credit.insertBefore(document.createTextNode(', '), before);
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'director-filter';
      button.dataset.director = director;
      button.textContent = director;
      button.dir = 'auto';
      button.title = director;
      button.setAttribute('aria-pressed', String(state.directors.includes(director)));
      button.setAttribute('aria-label', `Filter by director ${director}`);
      button.addEventListener('click', () => {
        beforeFilter?.();
        toggleDirector(director);
      });
      credit.insertBefore(button, before);
      return button;
    };
    directors.slice(0, initialCount).forEach(appendDirector);
    if (directors.length > initialCount) {
      const more = document.createElement('button');
      more.type = 'button';
      more.className = 'director-more-button';
      const updateMoreLabel = () => {
        const remaining = directors.length - visibleCount;
        const nextBatch = Math.min(filmMetadataBatchSize, remaining);
        more.textContent = remaining ? `Show ${nextBatch} more` : 'Show fewer';
        more.setAttribute('aria-label', remaining
          ? `Show ${nextBatch} more ${nextBatch === 1 ? 'director' : 'directors'}; ${remaining} remaining for ${directors[0]}`
          : 'Show fewer directors');
      };
      updateMoreLabel();
      more.setAttribute('aria-expanded', 'false');
      more.addEventListener('click', () => {
        let firstAddedDirector = null;
        if (visibleCount < directors.length) {
          const end = Math.min(directors.length, visibleCount + filmMetadataBatchSize);
          for (let index = visibleCount; index < end; index += 1) {
            const button = appendDirector(directors[index], index);
            button.dataset.extra = 'true';
            firstAddedDirector ||= button;
          }
          visibleCount = end;
        } else {
          credit.querySelectorAll('.director-filter[data-extra="true"]').forEach((button) => {
            button.previousSibling?.remove();
            button.remove();
          });
          visibleCount = initialCount;
        }
        const expanded = visibleCount > initialCount;
        credit.classList.toggle('is-expanded', expanded);
        more.setAttribute('aria-expanded', String(expanded));
        updateMoreLabel();
        if (expanded) firstAddedDirector?.focus();
      });
      credit.append(more);
    }
    return credit;
  }

  function originalFilmFactsFor(film) {
    const originalTitle = typeof film.original_title === 'string' ? film.original_title.trim() : '';
    const canonicalCode = canonicalLanguageCode(film.original_language);
    const languageCode = canonicalCode === 'unknown' ? '' : canonicalCode;
    const hasDistinctTitle = originalTitle && originalTitle.localeCompare(film.title || '', undefined, { sensitivity: 'accent' }) !== 0;
    const hasNonEnglishLanguage = languageCode && languageCode.toLocaleLowerCase().split('-')[0] !== 'en';
    if (!hasDistinctTitle && !hasNonEnglishLanguage) return null;
    const languageName = languageNameFor(canonicalCode);
    const facts = document.createElement('dl');
    facts.className = 'original-film-facts';
    if (hasDistinctTitle) {
      const titleLabel = document.createElement('dt');
      titleLabel.textContent = 'Original title';
      const titleValue = document.createElement('dd');
      if (hasNonEnglishLanguage) titleValue.lang = languageCode;
      titleValue.textContent = originalTitle;
      facts.append(titleLabel, titleValue);
    }
    if (hasNonEnglishLanguage) {
      const languageLabel = document.createElement('dt');
      languageLabel.textContent = 'Original language';
      const languageValue = document.createElement('dd');
      languageValue.textContent = `${languageName} (${languageCode.toUpperCase()})`;
      facts.append(languageLabel, languageValue);
    }
    return facts;
  }

  function countryRuntimeMetaFor(film, className, { beforeFilter } = {}) {
    const countries = [...new Set(Array.isArray(film.countries) ? film.countries.filter((name) => typeof name === 'string' && name.trim()) : [])];
    const runtime = Number.isInteger(film.runtime_minutes) && film.runtime_minutes > 0 ? film.runtime_minutes : null;
    if (!countries.length && !runtime) return null;

    const meta = document.createElement('p');
    meta.className = className;
    if (countries.length) {
      const countryGroup = document.createElement('span');
      countryGroup.className = 'cinephile-country-group';
      countryGroup.setAttribute('role', 'group');
      countryGroup.setAttribute('aria-label', `Production countries for ${film.title}`);
      const countryButtonFor = (country, className, tabIndex = 0) => {
        const button = document.createElement('button');
        button.className = className;
        button.type = 'button';
        const label = document.createElement('span');
        label.textContent = country;
        button.append(label);
        button.dataset.country = country;
        button.tabIndex = tabIndex;
        button.setAttribute('aria-label', `Filter by production country ${country}`);
        button.setAttribute('aria-pressed', String(state.country === country));
        button.addEventListener('click', (event) => {
          beforeFilter?.();
          toggleCountry(country);
        });
        return button;
      };
      const primaryCountry = countryButtonFor(countries[0], 'cinephile-country-primary country-filter-button');
      countryGroup.append(primaryCountry);

      if (countries.length > 1) {
        countryGroup.classList.add('has-more');
        const extraCountries = document.createElement('span');
        extraCountries.className = 'cinephile-country-extra';
        extraCountries.setAttribute('aria-hidden', 'true');
        extraCountries.inert = true;
        const toggle = document.createElement('button');
        toggle.className = 'country-more-button';
        toggle.dir = 'ltr';
        toggle.type = 'button';
        toggle.setAttribute('aria-expanded', 'false');
        let visibleCount = 1;
        const updateCountryToggle = () => {
          const remaining = countries.length - visibleCount;
          const nextBatch = Math.min(filmMetadataBatchSize, remaining);
          toggle.textContent = remaining ? `+${remaining}` : 'Show fewer';
          toggle.setAttribute('aria-label', remaining
            ? `Show ${nextBatch} more ${nextBatch === 1 ? 'country' : 'countries'}; ${remaining} remaining for ${film.title}`
            : `Show fewer countries for ${film.title}`);
        };
        updateCountryToggle();
        toggle.addEventListener('click', () => {
          if (visibleCount < countries.length) {
            const end = Math.min(countries.length, visibleCount + filmMetadataBatchSize);
            for (let index = visibleCount; index < end; index += 1) {
              if (index > 1) extraCountries.append(document.createTextNode(', '));
              extraCountries.append(countryButtonFor(countries[index], 'country-filter-button', -1));
            }
            visibleCount = end;
          } else {
            extraCountries.replaceChildren();
            visibleCount = 1;
          }
          const expanded = visibleCount > 1;
          extraCountries.setAttribute('aria-hidden', String(!expanded));
          extraCountries.inert = !expanded;
          extraCountries.querySelectorAll('.country-filter-button').forEach((button) => {
            button.tabIndex = expanded ? 0 : -1;
          });
          meta.classList.toggle('is-expanded', expanded);
          countryGroup.classList.toggle('is-expanded', expanded);
          toggle.setAttribute('aria-expanded', String(expanded));
          updateCountryToggle();
        });
        countryGroup.append(toggle, extraCountries);
      }
      meta.append(countryGroup);
    }

    if (runtime) {
      const runtimeLabel = document.createElement('span');
      runtimeLabel.className = 'cinephile-runtime';
      const formattedRuntime = runtimeLabelFor(runtime);
      runtimeLabel.textContent = formattedRuntime;
      runtimeLabel.title = `${runtime.toLocaleString('en-US')} minutes`;
      runtimeLabel.setAttribute('aria-label', `${runtime.toLocaleString('en-US')} minutes (${formattedRuntime})`);
      meta.append(runtimeLabel);
    }
    return meta;
  }

  function sourceListNotesFor(film, visibleCount = 4) {
    const sourceListUrls = filmSourceListUrls(film);
    if (!sourceListUrls.length) return null;
    const section = document.createElement('section');
    section.className = 'film-note-section film-note-sources';
    section.tabIndex = -1;
    section.setAttribute('aria-label', `Source lists containing ${film.title}`);
    const heading = document.createElement('h4');
    heading.textContent = `${sourceListUrls.length.toLocaleString('en-US')} linked source ${sourceListUrls.length === 1 ? 'list' : 'lists'}`;
    const list = document.createElement('ol');
    list.className = 'list-links film-note-list-links';
    const entries = sourceListsBySize(sourceListUrls, store.sourceListCounts, sourceLabels.compareSourceListUrls).map((url) => {
      const item = document.createElement('li');
      const content = document.createElement('div');
      content.append(makeLink(sourceLabels.listLabel(url), url));
      const count = store.sourceListCounts.get(url);
      if (count !== undefined) {
        const label = document.createElement('small');
        label.className = 'source-list-film-count';
        label.textContent = `${count.toLocaleString('en-US')} ${count === 1 ? 'film' : 'films'} in catalogue`;
        content.append(label);
      }
      item.append(content);
      return item;
    });
    list.append(...entries.slice(0, visibleCount));
    const hiddenEntries = entries.slice(visibleCount);
    hiddenEntries.forEach((entry) => {
      entry.hidden = true;
      list.append(entry);
    });
    section.append(heading, list);
    if (hiddenEntries.length) {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'list-links-toggle';
      toggle.textContent = `Show all ${sourceListUrls.length.toLocaleString('en-US')} lists`;
      toggle.setAttribute('aria-expanded', 'false');
      toggle.addEventListener('click', () => {
        const expanded = toggle.getAttribute('aria-expanded') !== 'true';
        hiddenEntries.forEach((entry) => { entry.hidden = !expanded; });
        toggle.setAttribute('aria-expanded', String(expanded));
        toggle.textContent = expanded ? 'Show fewer lists' : `Show all ${sourceListUrls.length.toLocaleString('en-US')} lists`;
        if (expanded) hiddenEntries[0]?.querySelector('a')?.focus();
      });
      section.append(toggle);
    }
    return section;
  }

  function filmProgrammeNotesFor(film, { includeOriginalFacts = true } = {}) {
    const notes = document.createElement('section');
    notes.className = 'film-notes';
    notes.setAttribute('aria-label', 'Film details');
    const body = document.createElement('div');
    body.className = 'film-notes-body';
    const synopsisText = film.detail_overview ?? film.overview;
    if (synopsisText) {
      const section = document.createElement('section');
      section.className = 'film-note-section';
      const heading = document.createElement('h4');
      heading.textContent = 'Synopsis';
      const synopsis = document.createElement('p');
      synopsis.className = 'film-note-synopsis';
      synopsis.textContent = synopsisText;
      section.append(heading, synopsis);
      body.append(section);
    }
    const originalFacts = includeOriginalFacts ? originalFilmFactsFor(film) : null;
    if (originalFacts) {
      const section = document.createElement('section');
      section.className = 'film-note-section';
      const heading = document.createElement('h4');
      const hasOriginalTitle = [...originalFacts.querySelectorAll('dt')]
        .some((label) => label.textContent === 'Original title');
      const hasOriginalLanguage = [...originalFacts.querySelectorAll('dt')]
        .some((label) => label.textContent === 'Original language');
      heading.textContent = hasOriginalTitle && hasOriginalLanguage
        ? 'Original title & language'
        : hasOriginalTitle ? 'Original title' : 'Original language';
      section.append(heading, originalFacts);
      body.append(section);
    }
    const sourceNotes = sourceListNotesFor(film);
    if (sourceNotes) body.append(sourceNotes);
    if (!body.childElementCount) return null;
    const heading = document.createElement('h3');
    heading.className = 'film-notes-heading';
    heading.textContent = 'Film details';
    notes.append(heading, body);
    return notes;
  }

  function filmDetailButtonFor(film) {
    const button = document.createElement('a');
    button.href = getFilmDetailUrl(film).href;
    button.className = 'film-detail-trigger';
    button.textContent = 'Film details';
    const year = filmYearFor(film);
    button.setAttribute('aria-label', `Read film details for ${[film.title, year].filter(Boolean).join(', ')}`);
    button.addEventListener('click', (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault(); openFilmDetails(film);
    });
    return button;
  }

  function filmAppearanceCountFor(film, className = 'film-count') {
    const likedListCount = Number(film.liked_in) || 0;
    const appearanceLabel = `${likedListCount.toLocaleString('en-US')} ${likedListCount === 1 ? 'list appearance' : 'list appearances'}`;
    const sourceLists = filmSourceListUrls(film);
    const count = document.createElement(sourceLists.length ? 'button' : 'p');
    if (count instanceof HTMLButtonElement) {
      count.type = 'button';
      count.dataset.filmOpener = filmIdentifier(film);
      const sourceListLabel = sourceLists.length === 1 ? 'linked source list' : 'linked source lists';
      count.setAttribute('aria-label', `View ${sourceLists.length.toLocaleString('en-US')} ${sourceListLabel} for ${film.title}; ${appearanceLabel}`);
      count.addEventListener('click', () => openFilmDetails(film, { focusProvenance: true }));
    } else {
      count.setAttribute('aria-label', appearanceLabel);
    }
    count.className = className;
    const countValue = document.createElement('strong');
    countValue.textContent = likedListCount.toLocaleString('en-US');
    count.classList.toggle('has-long-count', countValue.textContent.length > 12);
    const countLabel = document.createElement('span');
    countLabel.textContent = likedListCount === 1 ? 'list appearance' : 'list appearances';
    count.append(countValue, countLabel, scoreMeterFor(film, className === 'featured-film-count' ? 'featured-score-meter' : 'film-score-meter'));
    return count;
  }

  return {
    scoreMeterFor,
    genreChipFor,
    directorCreditFor,
    originalFilmFactsFor,
    countryRuntimeMetaFor,
    sourceListNotesFor,
    filmProgrammeNotesFor,
    filmDetailButtonFor,
    filmAppearanceCountFor,
  };
}
