// Page-level behaviour that does not depend on catalogue data:
// input modality, hero notes, and top-billed placement.
export function bindPageChrome({ elements }) {
  const {
    topBilled, statusMessage, topBilledMobileLayout, heroCatalogueNotes
  } = elements;

  document.addEventListener('keydown', () => {
    document.documentElement.dataset.inputModality = 'keyboard';
  }, true);
  document.addEventListener('pointerdown', () => {
    document.documentElement.dataset.inputModality = 'pointer';
  }, true);
  document.addEventListener('click', (event) => {
    document.documentElement.dataset.inputModality = event.detail > 0 ? 'pointer' : 'keyboard';
  }, true);

  function updateHeroCatalogueNotes() {
    heroCatalogueNotes.open = !topBilledMobileLayout.matches;
  }
  updateHeroCatalogueNotes();
  topBilledMobileLayout.addEventListener('change', updateHeroCatalogueNotes);
  function placeTopBilledForViewport() {
    if (topBilledMobileLayout.matches) {
      document.querySelector('.catalogue-actions').after(topBilled);
    } else {
      document.querySelector('.catalogue-results').insertBefore(topBilled, statusMessage);
    }
  }
  placeTopBilledForViewport();
  topBilledMobileLayout.addEventListener('change', placeTopBilledForViewport);
}
