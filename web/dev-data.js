import { normalizePercentEncoding } from './source-list-label.js';

const modes = new Set(['demo', 'worst', 'empty', 'one', '100000']);
const stressUsername = 'thisisaverylongusernamethatisallowed'.repeat(4).slice(0, 128);
const schemaMaximumTitle = ('The Long Journey: A Complete Chronicle of Every Crossing and Return — ').repeat(20).slice(0, 1024);
const schemaMaximumOverview = ('The travelers continue across changing landscapes, meeting new people and weighing the choices that shape the journey. ').repeat(200).slice(0, 20000);
const longSourceList = 'https://letterboxd.com/reelrankdemo/list/the-complete-international-cinema-restoration-and-preservation-programme-2026-including-alternate-cuts-and-newly-rediscovered-films/';
const sourceLists = Array.from({ length: 12 }, (_, index) => index === 0 ? longSourceList : index === 1 ? longSourceList.replace(/\/$/, '-directors-cuts-and-extended-editions/') : `https://letterboxd.com/reelrankdemo/list/world-cinema-programme-volume-${index + 1}/`);

function yieldToMainThread() {
  if (typeof globalThis.scheduler?.yield === 'function') return globalThis.scheduler.yield();
  return new Promise((resolve) => setTimeout(resolve, 0));
}

function canonicalStressListUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol !== 'https:' || !['letterboxd.com', 'www.letterboxd.com'].includes(url.hostname)) return '';
    const pathname = normalizePercentEncoding(`${url.pathname.replace(/\/+$/, '')}/`);
    if (!/^\/[^/]+\/list\/[^/]+\/$/.test(pathname)) return '';
    return `https://letterboxd.com${pathname}`;
  } catch {
    return '';
  }
}

function syntheticFilm(base, index, overrides = {}) {
  const generatedTitle = `Stress case film ${String(index + 1).padStart(4, '0')}`;
  return {
    ...base,
    ...overrides,
    original_language: overrides.original_language ?? '',
    title: overrides.title ?? generatedTitle,
    original_title: overrides.original_title ?? overrides.title ?? generatedTitle,
    letterboxd_title: overrides.letterboxd_title ?? overrides.title ?? generatedTitle,
    year: Object.hasOwn(overrides, 'year') ? overrides.year : String(1980 + (index % 45)),
    letterboxd_year: Object.hasOwn(overrides, 'letterboxd_year') ? overrides.letterboxd_year : (Object.hasOwn(overrides, 'year') ? overrides.year : String(1980 + (index % 45))),
    letterboxd_url: `https://letterboxd.com/film/reelrank-stress-${index + 1}/`,
    poster_url: overrides.poster_url ?? '',
    backdrop_url: overrides.backdrop_url ?? '',
    tmdb_id: overrides.tmdb_id ?? null,
    tmdb_url: overrides.tmdb_url ?? '',
    tmdb_rating: overrides.tmdb_rating ?? null,
    metadata_source: overrides.metadata_source ?? '',
    metadata_status: overrides.metadata_status ?? 'unavailable',
    metadata_fetched_at: overrides.metadata_fetched_at ?? '',
    overview: overrides.overview ?? '',
    genres: overrides.genres ?? [],
    directors: overrides.directors ?? [],
    countries: overrides.countries ?? [],
    runtime_minutes: Object.hasOwn(overrides, 'runtime_minutes') ? overrides.runtime_minutes : null,
    watched: overrides.watched ?? index % 2 === 0,
    liked_in: overrides.liked_in ?? Math.max(1, 1000 - index),
    list_ids: [],
    _sourceListUrls: overrides.lists ?? [],
  };
}

function syntheticFilmWithinListCount(snapshot, index) {
  const availableLists = Number.isSafeInteger(snapshot.list_count) ? Math.max(0, snapshot.list_count) : 0;
  const likedIn = Math.min(availableLists, Math.max(1, 1000 - index));
  return syntheticFilm(snapshot.films[0], index, { liked_in: likedIn });
}

export function isLocalDevHost(host = window.location.hostname) {
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function selectedDevDataMode(search = window.location.search) {
  if (!isLocalDevHost()) return '';
  const mode = new URLSearchParams(search).get('data') || '';
  return modes.has(mode) ? mode : '';
}

export function snapshotForDevMode(snapshot, mode, rankingFilms = null) {
  if (!modes.has(mode) || mode === 'demo') return snapshot;
  const base = snapshot.films[0];
  let films;
  if (mode === 'empty') films = [];
  else if (mode === 'one') {
    films = [syntheticFilm(base, 0, {
      title: 'Jo', year: '2026', directors: ['J'], genres: ['Drama'], liked_in: 1, watched: false,
    })];
  } else if (mode === '100000') {
    films = Array.from({ length: 100000 }, (_, index) => {
      const film = rankingFilms?.[index];
      if (!film) return syntheticFilmWithinListCount(snapshot, index);
      return { ...film, _sourceListUrls: film._sourceListUrls ?? film.list_ids.map((id) => snapshot.source_lists[id]) };
    });
  } else {
    films = [
      syntheticFilm(base, 0, {
        title: 'Harakiri', original_title: '切腹', original_language: 'ja', year: '1962',
        directors: ['Masaki Kobayashi'], genres: ['Action', 'Drama', 'History'], countries: ['Japan'], runtime_minutes: 135,
        overview: 'Down-on-his-luck veteran Tsugumo Hanshirō enters the courtyard of the prosperous House of Iyi. Unemployed, and with no family, he hopes to find a place to commit seppuku—and a worthy second to deliver the coup de grâce in his suicide ritual. The senior counselor for the Iyi clan questions the ronin’s resolve and integrity, suspecting Hanshirō of seeking charity rather than an honorable end. What follows is a pair of interlocking stories which lay bare the difference between honor and respect, and promises to examine the legendary foundations of the Samurai code.',
        liked_in: 1284, watched: false, lists: sourceLists,
      }),
      syntheticFilm(base, 1, {
        title: 'Logistics', original_title: 'Logistics', original_language: 'xx', year: '2012',
        directors: ['Erika Magnusson', 'Daniel Andersson'], genres: ['Documentary'],
        countries: ['Sweden', 'China', 'Germany', 'Netherlands', 'Spain'], runtime_minutes: 51420,
        overview: 'An experimental art film following a pedometer through a 35-day journey. This stress row uses its commonly reported 51,420-minute runtime.',
        tmdb_id: 421017, tmdb_url: 'https://www.themoviedb.org/movie/421017',
        poster_url: 'https://image.tmdb.org/t/p/w500/reelrank-missing-poster.jpg', liked_in: 1284, watched: true,
      }),
      syntheticFilm(base, 2, {
        title: 'Dr. Strangelove or: How I Learned to Stop Worrying and Love the Bomb',
        year: '1964', directors: ['Stanley Kubrick'], genres: ['Comedy', 'War'],
        countries: ['United Kingdom', 'United States of America'], runtime_minutes: 95,
        overview: 'After the insane General Jack D. Ripper initiates a nuclear strike on the Soviet Union, a war room full of politicians, generals and a Russian diplomat all frantically try to stop it.',
        liked_in: 1283, watched: false,
      }),
      syntheticFilm(base, 3, {
        title: 'The Iron Giant', year: '1999', directors: ['Brad Bird'],
        genres: ['Animation', 'Drama', 'Family', 'Science Fiction', 'Adventure'],
        countries: ['United States of America'], runtime_minutes: 86, liked_in: 42, watched: false,
      }),
      syntheticFilm(base, 4, {
        title: 'Fantasia', year: '1940', directors: ['Bill Roberts', 'Paul Satterfield', 'Wilfred Jackson', 'Ben Sharpsteen', 'James Algar', 'T. Hee', 'Hamilton Luske', 'Samuel Armstrong', 'Jim Handley', 'Norman Ferguson', 'David Hand', 'Ford Beebe Jr.'],
        genres: ['Animation', 'Family', 'Fantasy'], countries: ['United States of America'], runtime_minutes: 124,
        liked_in: 21, watched: true,
      }),
      syntheticFilm(base, 5, {
        title: 'Breaking the Waves', year: '1996', directors: ['Lars von Trier'],
        genres: ['Drama', 'Romance'],
        countries: ['Denmark', 'France', 'Netherlands', 'Norway', 'Sweden', 'Finland', 'Iceland', 'United Kingdom', 'Italy', 'Belgium', 'Germany', 'Switzerland', 'United States of America'],
        runtime_minutes: 159, liked_in: 20, watched: false,
      }),
      syntheticFilm(base, 6, {
        title: '王秀英', original_title: '王秀英', year: '', directors: ['نور الهدى عبد الرحمن'],
        genres: ['Documentary'], liked_in: 1, watched: false,
      }),
      syntheticFilm(base, 7, {
        title: '🦊 Fox', directors: [], genres: [], overview: '', liked_in: 0, watched: true,
      }),
      syntheticFilm(base, 8, {
        title: '<script>alert(1)</script> &amp; **bold**', directors: ['Seán O’Brien-Ó Súilleabháin'],
        genres: ['Drama', 'Comedy', 'Music', 'History'], liked_in: 19, watched: false,
      }),
      syntheticFilm(base, 9, {
        title: schemaMaximumTitle, year: '2026', overview: schemaMaximumOverview,
        directors: ['Đặng Thị Ngọc Hân', 'نور الهدى عبد الرحمن'],
        genres: ['Documentary', 'Drama', 'History'], countries: ['Viet Nam', 'United States of America'],
        runtime_minutes: 999, liked_in: 18, watched: false,
      }),
      syntheticFilm(base, 10, {
        title: 'The Cure for Insomnia', year: '1987', directors: ['John Henry Timmis IV'],
        genres: ['Experimental', 'Documentary'], runtime_minutes: 5220, liked_in: 12,
        overview: 'An 87-hour experimental film. This fixture checks a real multi-day running time.',
        lists: [longSourceList],
      }),
      syntheticFilm(base, 11, {
        title: 'Đặng Thị Ngọc Hân — نور الهدى عبد الرحمن — 👩🏽‍💻 Priya', year: '',
        directors: ['Aleksandra Wiśniewska-Kowalczyk', 'Christopher Alexander Montgomery III', 'J', 'Jo'],
        genres: ['customer-feedback-from-enterprise-onboarding', 'Benachrichtigungseinstellungen', 'Drama'],
        countries: ['United States of America'], liked_in: 1,
        overview: 'Imported catalogue entry with a long tag, mixed writing systems, and short and long credit names.',
      }),
      syntheticFilm(base, 12, {
        title: 'Beijing 2003', original_title: 'Beijing 2003', year: '2004',
        letterboxd_title: 'Beijing 2003', letterboxd_year: '2004',
        tmdb_id: 197299, tmdb_url: 'https://www.themoviedb.org/movie/197299',
        runtime_minutes: 9000, liked_in: 1, watched: false,
        overview: 'The longest running time in the local snapshot for a TMDB-linked film: 9,000 minutes.',
      }),
      syntheticFilm(base, 13, {
        title: 'Schema boundary: archive compilation',
        year: '2026FestivalthéâtreInternationalRestorationPremiereArchiveMaster', letterboxd_year: '1926',
        genres: ['International cinema preservation and restoration programme — '.repeat(10).slice(0, 512)],
        directors: ['Archive collective — '.repeat(30).slice(0, 512)],
        liked_in: Number.MAX_SAFE_INTEGER,
        overview: 'The snapshot schema accepts these exact numeric and text limits. This row checks that contract rather than a typical film.',
      }),
      syntheticFilm(base, 14, {
        title: '#️⃣ Festival selection', original_language: 'el',
        lists: ['https://letterboxd.com/list/list/festival-favorites/'],
      }),
      syntheticFilm(base, 15, {
        title: '*️⃣ Festival selection', original_language: 'ro',
        lists: ['https://letterboxd.com/cinephile/list/festival-favorites/'],
      }),
      syntheticFilm(base, 16, {
        title: '1️⃣ Festival selection', original_language: 'mo',
        year: '1990', letterboxd_year: '1971', tmdb_id: 1,
        lists: ['https://letterboxd.com/cineaste/list/%C3%89t%C3%A9-au-cin%C3%A9ma/'],
      }),
      syntheticFilm(base, 17, {
        title: 'Landscape in the Mist', original_title: 'Τοπίο στην ομίχλη', original_language: 'el',
      }),
      syntheticFilm(base, 18, {
        title: 'Greek diaeresis search case', original_title: 'Μαΐου', original_language: 'el',
      }),
      syntheticFilm(base, 19, {
        title: 'Undetermined-language film', original_title: 'Titre inconnu', original_language: 'und',
      }),
      syntheticFilm(base, 20, {
        title: 'Hebrew legacy-code film', original_title: 'הסרט הישן', original_language: 'iw',
      }),
      syntheticFilm(base, 21, {
        title: 'Hebrew modern-code film', original_title: 'הסרט החדש', original_language: 'he',
      }),
      syntheticFilm(base, 22, {
        title: 'Letterboxd year fallback film', original_title: 'Letterboxd year fallback film',
        year: '', letterboxd_year: '1926',
        lists: ['https://letterboxd.com/cineaste/list/%c3%89t%c3%a9-au-cin%c3%a9ma/'],
      }),
      syntheticFilm(base, 23, {
        title: 'Arabic optional vowel mark case', original_title: 'هٰذا الفيلم', original_language: 'ar',
      }),
      syntheticFilm(base, 24, {
        title: 'هذا الفيلم', original_title: 'هذا الفيلم', original_language: 'ar', year: '2003', letterboxd_year: '2003',
      }),
      syntheticFilm(base, 25, {
        title: 'Unsupported TMDB year fallback', year: '12024', letterboxd_year: '1924',
      }),
      syntheticFilm(base, 26, {
        title: 'First contact list entry', lists: ['https://letterboxd.com/fixture/list/first-contact/'],
      }),
      syntheticFilm(base, 27, {
        title: 'Encoded first contact list entry', lists: ['https://letterboxd.com/fixture/list/first%2Dcontact/'],
      }),
    ];
  }
  const listIndex = new Map();
  films = films.map(({ _sourceListUrls, ...film }) => {
    film.list_ids = _sourceListUrls.map((url) => {
      if (!listIndex.has(url)) listIndex.set(url, listIndex.size);
      return listIndex.get(url);
    });
    return film;
  });
  const fixtureSourceLists = [...listIndex.keys()];
  const unwatchedCount = films.filter((film) => !film.watched).length;
  const stressSnapshot = {
    ...snapshot,
    ...(mode === 'worst' ? {
      username: stressUsername,
      profile_url: `https://letterboxd.com/${stressUsername}/`,
    } : {}),
    film_count: films.length,
    displayed_film_count: films.length,
    unwatched_count: unwatchedCount,
    displayed_unwatched_count: unwatchedCount,
    ...(mode === '100000' ? {} : {
      tmdb_match_count: 0,
      list_count: mode === 'one' || mode === 'empty' ? (mode === 'one' ? 1 : 0) : mode === 'worst' ? Number.MAX_SAFE_INTEGER : 1284,
    }),
    films,
    source_lists: fixtureSourceLists,
  };
  delete stressSnapshot.ranking_csv_url;
  delete stressSnapshot.ranking_gzip_url;
  delete stressSnapshot.catalogue_index_url;
  if (mode !== 'worst' && mode !== '100000') delete stressSnapshot.poster_gallery_url;
  delete stressSnapshot.local_metadata_edition;
  return stressSnapshot;
}

export async function snapshotForDevModeInChunks(snapshot, mode, rankingFilms = null) {
  if (mode !== '100000') return snapshotForDevMode(snapshot, mode, rankingFilms);
  const films = new Array(100000);
  const base = snapshot.films[0];
  for (let index = 0; index < films.length; index += 1) {
    const film = rankingFilms?.[index];
    films[index] = film
      ? { ...film, _sourceListUrls: film._sourceListUrls ?? film.list_ids.map((id) => snapshot.source_lists[id]) }
      : syntheticFilmWithinListCount(snapshot, index);
    if (index > 0 && index % 500 === 0) await yieldToMainThread();
  }
  const listIndex = new Map();
  const canonicalListCache = new Map();
  const canonicalizeList = (url) => {
    if (!canonicalListCache.has(url)) canonicalListCache.set(url, canonicalStressListUrl(url));
    return canonicalListCache.get(url);
  };
  let unwatchedCount = 0;
  for (let index = 0; index < films.length; index += 1) {
    const film = films[index];
    film._sourceListUrls = [...new Set(film._sourceListUrls.map(canonicalizeList).filter(Boolean))];
    film.list_ids = film._sourceListUrls.map((url) => {
      if (!listIndex.has(url)) listIndex.set(url, listIndex.size);
      return listIndex.get(url);
    });
    if (!film.watched) unwatchedCount += 1;
    if (index > 0 && index % 500 === 0) await yieldToMainThread();
  }
  const stressSnapshot = {
    ...snapshot,
    film_count: films.length,
    displayed_film_count: films.length,
    unwatched_count: unwatchedCount,
    displayed_unwatched_count: unwatchedCount,
    films,
    source_lists: [...listIndex.keys()],
  };
  delete stressSnapshot.ranking_csv_url;
  delete stressSnapshot.ranking_gzip_url;
  delete stressSnapshot.catalogue_index_url;
  delete stressSnapshot.local_metadata_edition;
  return stressSnapshot;
}
