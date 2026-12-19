(() => {
  const root = document.documentElement;
  if (root.hasAttribute('data-theme-ready')) return;
  root.setAttribute('data-theme-ready', '');

  const themes = ['light', 'dark', 'honey', 'clay', 'mango', 'olive'];
  const storageKey = 'mahanti-theme';
  const defaultTheme = root.dataset.defaultTheme || 'light';

  function applyTheme(theme) {
    root.dataset.siteTheme = themes.includes(theme) ? theme : defaultTheme;
  }

  try {
    applyTheme(localStorage.getItem(storageKey));
  } catch {
    applyTheme(defaultTheme);
  }

  window.addEventListener('storage', event => {
    if (event.key === storageKey || event.key === null) applyTheme(event.newValue);
  });

  // The iPhone haptic label wraps the whole page, including its empty space.
  const content = [
    'a', 'button', 'input', 'select', 'textarea', 'summary', 'label:not(.site-haptic-surface)',
    '[contenteditable]', '[tabindex]', '[onclick]', '[role="button"]', '[role="link"]',
    'img', 'picture', 'svg', 'canvas', 'iframe', 'audio', 'video', 'object', 'embed', 'hr',
    '.carousel', '.image-carousel', '.inline-zoom-target', '[data-zoomable]', 'dialog'
  ].join(',');

  function isBackground({ target, clientX, clientY }) {
    if (!(target instanceof Element) || target.closest(content)) return false;

    // A short line can occupy a full-width block. Only exclude the rendered text.
    for (const node of target.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) {
        if (clientX >= rect.left && clientX <= rect.right &&
            clientY >= rect.top && clientY <= rect.bottom) return false;
      }
    }
    return true;
  }

  let start;
  document.addEventListener('pointerdown', event => {
    start = event.isPrimary && event.button === 0 && window.getSelection().isCollapsed &&
      isBackground(event) ? { x: event.clientX, y: event.clientY } : null;
  }, true);

  function cancelDrag(event) {
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 6) start = null;
  }
  document.addEventListener('pointermove', cancelDrag, true);
  document.addEventListener('pointercancel', () => { start = null; }, true);

  document.addEventListener('click', event => {
    cancelDrag(event);
    if (!start) return;
    start = null;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || !window.getSelection().isCollapsed || !isBackground(event)) return;

    const next = (themes.indexOf(root.dataset.siteTheme) + 1) % themes.length;
    applyTheme(themes[next]);
    try {
      localStorage.setItem(storageKey, themes[next]);
    } catch {
      // Keep the chosen theme for this page if storage is blocked.
    }
  });
})();
