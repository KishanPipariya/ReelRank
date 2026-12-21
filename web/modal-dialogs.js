// Scroll locking and backdrop dismissal for modal dialogs.
export function createModalScrollLock() {
  const lockedDialogs = new Set();
  let lockedPageScrollY = 0;
  let bodyStylesBeforeModalLock;

  function lockModalScroll(dialog) {
    if (lockedDialogs.has(dialog)) return;
    if (lockedDialogs.size === 0) {
      lockedPageScrollY = window.scrollY;
      const body = document.body;
      bodyStylesBeforeModalLock = {
        position: body.style.position,
        top: body.style.top,
        left: body.style.left,
        right: body.style.right,
        width: body.style.width,
        overflow: body.style.overflow,
        paddingRight: body.style.paddingRight,
      };
      const scrollbarGap = Math.max(0, window.innerWidth - document.documentElement.clientWidth);
      document.documentElement.dataset.modalScrollLocked = 'true';
      body.style.position = 'fixed';
      body.style.top = `-${lockedPageScrollY}px`;
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
      body.style.overflow = 'hidden';
      body.style.paddingRight = `${scrollbarGap}px`;
    }
    lockedDialogs.add(dialog);
  }

  function unlockModalScroll(dialog) {
    if (dialog.open || !lockedDialogs.delete(dialog) || lockedDialogs.size > 0) return;
    const body = document.body;
    document.documentElement.removeAttribute('data-modal-scroll-locked');
    for (const [property, value] of Object.entries(bodyStylesBeforeModalLock || {})) {
      body.style[property] = value;
    }
    bodyStylesBeforeModalLock = null;
    window.scrollTo(0, lockedPageScrollY);
  }

  return { lockModalScroll, unlockModalScroll };
}

export function registerBackdropDismiss(dialog, onDismiss = () => dialog.close()) {
  let outsidePointerId = null;
  const clearTrackedPointer = (pointerId, releaseCapture = false) => {
    if (outsidePointerId !== pointerId) return;
    outsidePointerId = null;
    if (releaseCapture && dialog.hasPointerCapture?.(pointerId)) dialog.releasePointerCapture(pointerId);
  };
  const isOutsideDialog = (event) => {
    const bounds = dialog.getBoundingClientRect();
    return event.clientX < bounds.left || event.clientX > bounds.right
      || event.clientY < bounds.top || event.clientY > bounds.bottom;
  };

  dialog.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || outsidePointerId !== null) return;
    if (!isOutsideDialog(event)) return;
    outsidePointerId = event.pointerId;
    try {
      dialog.setPointerCapture(event.pointerId);
    } catch { /* Keep the pointer ID so a normal pointerup can still close the dialog. */ }
  });
  dialog.addEventListener('pointerup', (event) => {
    if (outsidePointerId !== event.pointerId) return;
    const shouldClose = isOutsideDialog(event);
    clearTrackedPointer(event.pointerId, true);
    if (shouldClose && dialog.open) onDismiss();
  });
  dialog.addEventListener('pointercancel', (event) => clearTrackedPointer(event.pointerId));
  dialog.addEventListener('lostpointercapture', (event) => clearTrackedPointer(event.pointerId));
  dialog.addEventListener('close', () => {
    if (outsidePointerId !== null) clearTrackedPointer(outsidePointerId, true);
  });
}
