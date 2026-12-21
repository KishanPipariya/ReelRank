import { safeUrl } from './safe-url.js';

let media;
let artworkUrl = '';

export function updateHeroArtwork(film) {
  const image = document.querySelector('#hero-artwork');
  const hero = image.closest('.hero');
  if (!media) {
    media = window.matchMedia('(min-width: 701px) and (forced-colors: none)');
    image.addEventListener('load', () => hero.classList.add('has-artwork'));
    image.addEventListener('error', () => hero.classList.remove('has-artwork'));
    media.addEventListener('change', () => updateHeroArtwork({ backdrop_url: artworkUrl }));
  }
  artworkUrl = safeUrl(film?.backdrop_url, ['image.tmdb.org']);
  const source = media.matches ? artworkUrl : '';
  if ((image.getAttribute('src') || '') === source) return;
  hero.classList.remove('has-artwork');
  if (source) image.src = source;
  else image.removeAttribute('src');
}
