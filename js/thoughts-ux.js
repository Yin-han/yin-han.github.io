(() => {
  const labels = document.documentElement.lang === 'en' ? {
    savedNotice: 'Article saved',
    removedNotice: 'Article removed from saved items'
  } : {
    savedNotice: '已收藏文章',
    removedNotice: '已取消收藏'
  };
  const sections = [...document.querySelectorAll('#contents a')].map(link => ({
    link,
    section: document.getElementById(link.hash.slice(1))
  }));
  const contentsList = document.querySelector('#contents ol');
  const footer = document.querySelector('.article-footer');
  const header = document.querySelector('.archive-bar');
  const languageLink = document.querySelector('.language-link');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const languageSwitch = languageLink.closest('.language-switch');
  languageLink.addEventListener('click', event => {
    if (reducedMotion.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (languageSwitch.classList.contains('is-switching')) return;
    languageSwitch.classList.add('is-switching');
    const destination = languageLink.href;
    window.setTimeout(() => window.location.assign(destination), 400);
  });
  window.addEventListener('pageshow', () => languageSwitch.classList.remove('is-switching'));
  let scheduled = false;
  let jumpTarget = null;
  let jumpTimer;

  function settleChapterJump() {
    window.clearTimeout(jumpTimer);
    jumpTimer = window.setTimeout(() => {
      jumpTarget = null;
      scheduleReadingUpdate();
    }, 180);
  }

  for (const { link } of sections) {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      jumpTarget = link;
      settleChapterJump();
      scheduleReadingUpdate();
    });
  }

  function updateReadingState() {
    let active = null;
    const readingLine = header.offsetHeight + 26;
    for (const entry of sections) {
      if (entry.section.getBoundingClientRect().top > readingLine) break;
      active = entry.link;
    }
    if (footer.getBoundingClientRect().top <= window.innerHeight) active = sections.at(-1).link;
    active = jumpTarget || active;
    languageLink.hash = active?.hash || '';
    for (const { link } of sections) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    contentsList.classList.toggle('has-active-chapter', Boolean(active));
    if (active) {
      contentsList.style.setProperty('--chapter-x', `${active.offsetLeft}px`);
      contentsList.style.setProperty('--chapter-y', `${active.offsetTop}px`);
      contentsList.style.setProperty('--chapter-width', `${active.offsetWidth}px`);
      contentsList.style.setProperty('--chapter-height', `${active.offsetHeight}px`);
    }
    scheduled = false;
  }

  function scheduleReadingUpdate() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(updateReadingState);
  }

  window.addEventListener('scroll', () => {
    if (jumpTarget) settleChapterJump();
    scheduleReadingUpdate();
  }, { passive: true });
  window.addEventListener('resize', scheduleReadingUpdate);
  window.addEventListener('pageshow', scheduleReadingUpdate);
  updateReadingState();

  const articleId = document.body.dataset.articleId || 'trust-latency';
  const storageKey = `design-archive:${articleId}:saved`;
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
  if (!figureDialog) return;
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
