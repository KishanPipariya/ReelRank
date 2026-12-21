// Mirror the table headings while the page scrolls vertically. The table
// retains its own headings for screen readers and horizontal scrolling.
export function bindLedgerHeading(view, shortcut) {
  const scroll = view.querySelector('.film-ledger-scroll');
  const table = scroll.querySelector('table');
  const head = table.tHead;
  const mirror = view.querySelector('.ledger-floating-head');
  const track = document.createElement('div');
  track.className = 'ledger-floating-track';
  mirror.append(track);
  let frame = 0;
  let widths = '';

  function update() {
    frame = 0;
    if (view.hidden || window.matchMedia('(max-width: 700px)').matches) {
      mirror.hidden = true;
      return;
    }
    const bounds = scroll.getBoundingClientRect();
    const heading = head.getBoundingClientRect();
    const shortcutBounds = shortcut.getBoundingClientRect();
    const top = !shortcut.hidden && shortcutBounds.top <= 0 && shortcutBounds.bottom > 0
      ? shortcutBounds.bottom : 0;
    if (heading.bottom > top || bounds.bottom <= top + heading.height) {
      mirror.hidden = true;
      return;
    }
    const cells = [...head.rows[0].cells];
    const sizes = cells.map((cell) => cell.getBoundingClientRect().width);
    const key = sizes.join(',');
    if (key !== widths) {
      widths = key;
      track.replaceChildren(...cells.map((cell, index) => {
        const item = document.createElement('span');
        item.textContent = cell.textContent;
        item.style.width = `${sizes[index]}px`;
        return item;
      }));
      track.style.width = `${sizes.reduce((sum, size) => sum + size, 0)}px`;
    }
    [...track.children].forEach((item, index) => {
      const style = getComputedStyle(cells[index]);
      item.classList.toggle('is-frozen', style.position === 'sticky');
      item.style.insetInlineStart = style.position === 'sticky' ? style.insetInlineStart : '';
    });
    mirror.style.top = `${Math.min(top, bounds.bottom - heading.height)}px`;
    mirror.style.left = `${bounds.left + scroll.clientLeft}px`;
    mirror.style.width = `${scroll.clientWidth}px`;
    mirror.hidden = false;
    mirror.scrollLeft = scroll.scrollLeft;
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  scroll.addEventListener('scroll', schedule, { passive: true });
  scroll.addEventListener('focusin', schedule);
  scroll.addEventListener('focusout', schedule);
  const observer = new ResizeObserver(schedule);
  observer.observe(table);
  observer.observe(scroll);
  schedule();
}
