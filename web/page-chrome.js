// Page-level behaviour that does not depend on catalogue data:
// input modality and hero notes.
export function bindPageChrome({ elements }) {
  const {
    topBilledMobileLayout, heroCatalogueNotes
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
}
