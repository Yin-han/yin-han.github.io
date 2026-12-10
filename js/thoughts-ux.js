(() => {
  const labels = document.documentElement.lang === 'en' ? {
    save: 'Save article',
    saved: 'Saved',
    savedNotice: 'Article saved',
    removedNotice: 'Article removed from saved items'
  } : {
    save: '收藏文章',
    saved: '已收藏',
    savedNotice: '已收藏文章',
    removedNotice: '已取消收藏'
  };
  const sections = [...document.querySelectorAll('#contents a')].map(link => ({
    link,
    section: document.getElementById(link.hash.slice(1))
  }));
  const footer = document.querySelector('.article-footer');
  const header = document.querySelector('.archive-bar');
  const languageLink = document.querySelector('.language-link');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let headerCollapse = 0;
  let scheduled = false;

  function updateReadingState() {
    const scrolled = Math.max(0, window.scrollY);
    const collapse = reducedMotion.matches ? 0 : Math.min(20, scrolled / 5);
    if (collapse !== headerCollapse) {
      headerCollapse = collapse;
      document.documentElement.style.setProperty('--bar-collapse', `${collapse}px`);
    }

    let active = null;
    const readingLine = header.offsetHeight + collapse + 26;
    for (const entry of sections) {
      if (entry.section.getBoundingClientRect().top > readingLine) break;
      active = entry.link;
    }
    if (footer.getBoundingClientRect().top <= window.innerHeight) active = sections.at(-1).link;
    languageLink.hash = active?.hash || '';
    for (const { link } of sections) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    scheduled = false;
  }

  function scheduleReadingUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateReadingState);
  }

  window.addEventListener('scroll', scheduleReadingUpdate, { passive: true });
  window.addEventListener('resize', scheduleReadingUpdate);
  window.addEventListener('pageshow', scheduleReadingUpdate);
  reducedMotion.addEventListener('change', scheduleReadingUpdate);
  updateReadingState();

  const storageKey = 'design-archive:trust-latency:saved';
  const saveButtons = document.querySelectorAll('[data-save]');
  const bookmarkNotice = document.querySelector('.bookmark-notice');
  let noticeTimer;
  let saved = false;
  try {
    saved = localStorage.getItem(storageKey) === 'true';
  } catch {
    // Keep the in-page bookmark usable when storage is unavailable.
  }

  function updateBookmark() {
    for (const button of saveButtons) {
      button.setAttribute('aria-pressed', String(saved));
      const label = button.querySelector('[data-save-label]');
      if (label) label.textContent = saved ? labels.saved : labels.save;
    }
  }

  for (const button of saveButtons) {
    button.addEventListener('click', () => {
      saved = !saved;
      updateBookmark();
      bookmarkNotice.textContent = saved ? labels.savedNotice : labels.removedNotice;
      clearTimeout(noticeTimer);
      noticeTimer = setTimeout(() => { bookmarkNotice.textContent = ''; }, 3500);
      try {
        localStorage.setItem(storageKey, String(saved));
      } catch {
        // The current page still reflects the selection.
      }
    });
  }
  updateBookmark();

  const figureDialog = document.getElementById('figure-dialog');
  const enlargedImage = figureDialog.querySelector('img');
  const enlargedCaption = figureDialog.querySelector('figcaption');
  for (const link of document.querySelectorAll('.zoom-image')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-controls', 'figure-dialog');
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      enlargedImage.src = link.href;
      enlargedImage.alt = link.querySelector('img').alt;
      enlargedCaption.textContent = link.closest('figure').querySelector('figcaption').textContent;
      figureDialog.showModal();
    });
  }
  function isOutsideFigure(event) {
    const { left, right, top, bottom } = figureDialog.getBoundingClientRect();
    return event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom;
  }

  let startedOutside = false;
  figureDialog.addEventListener('pointerdown', event => { startedOutside = isOutsideFigure(event); });
  figureDialog.addEventListener('click', event => {
    if (startedOutside && isOutsideFigure(event)) figureDialog.close();
    startedOutside = false;
  });
})();
