// Page-level behaviour that does not depend on catalogue data:
// input modality, hero notes, top-billed placement, and the score key popover.
export function bindPageChrome({ elements }) {
  const {
    topBilled, statusMessage, topBilledMobileLayout, heroCatalogueNotes, scoreKey, scoreKeySummary,
    scoreKeyCopy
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

  let scoreKeyPositionFrame = 0;
  function scheduleScoreKeyPosition() {
    if (!scoreKey.open || scoreKeyPositionFrame) return;
    scoreKeyPositionFrame = window.requestAnimationFrame(() => {
      scoreKeyPositionFrame = 0;
      if (!scoreKey.open) return;
      const trigger = scoreKeySummary.getBoundingClientRect();
      if (trigger.bottom <= 0 || trigger.top >= window.innerHeight) {
        scoreKey.open = false;
        return;
      }
      const margin = 16;
      const width = scoreKeyCopy.getBoundingClientRect().width;
      const left = Math.max(margin, Math.min(trigger.left, window.innerWidth - width - margin));
      const copyHeight = scoreKeyCopy.getBoundingClientRect().height;
      const below = trigger.bottom + 8;
      const preferredTop = below + copyHeight <= window.innerHeight - margin
        ? below
        : trigger.top - copyHeight - 8;
      const maxTop = Math.max(margin, window.innerHeight - copyHeight - margin);
      const top = Math.max(margin, Math.min(preferredTop, maxTop));
      scoreKeyCopy.style.left = `${left}px`;
      scoreKeyCopy.style.top = `${top}px`;
      scoreKeyCopy.classList.add('is-positioned');
    });
  }
  scoreKey.addEventListener('toggle', () => {
    if (!scoreKey.open) {
      scoreKeyCopy.classList.remove('is-positioned');
      return;
    }
    scoreKeyCopy.classList.remove('is-positioned');
    scheduleScoreKeyPosition();
  });
  scoreKey.addEventListener('focusout', (event) => {
    if (!scoreKey.contains(event.relatedTarget)) scoreKey.open = false;
  });
  window.addEventListener('resize', scheduleScoreKeyPosition);
  document.addEventListener('scroll', scheduleScoreKeyPosition, { capture: true, passive: true });
}
