(() => {
  const themes = ['light', 'dark', 'blueprint', 'plum', 'oxblood', 'honey',
    'pear', 'clay', 'mist', 'paper', 'mango', 'olive'];
  const storageKey = 'mahanti-theme';
  const root = document.documentElement;
  const defaultTheme = root.dataset.defaultTheme || 'light';

  function applyTheme(theme) {
    root.dataset.siteTheme = themes.includes(theme) ? theme : defaultTheme;
    document.querySelectorAll('.theme-option').forEach(option => {
      option.setAttribute('aria-pressed', String(option.dataset.theme === root.dataset.siteTheme));
    });
  }

  if (!root.hasAttribute('data-theme-ready')) {
    root.setAttribute('data-theme-ready', '');
    try {
      applyTheme(localStorage.getItem(storageKey));
    } catch {
      applyTheme(defaultTheme);
    }

    window.addEventListener('storage', event => {
      if (event.key === storageKey || event.key === null) applyTheme(event.newValue);
    });
  }

  function initThemePicker() {
    const picker = document.querySelector('[data-theme-picker]');
    if (!picker || picker.hasAttribute('data-ready')) return;
    picker.setAttribute('data-ready', '');

    const trigger = picker.querySelector('.theme-trigger');
    const options = picker.querySelector('.theme-options');
    const logo = trigger.querySelector('.site-logo');
    let returningOption;

    themes.forEach((theme, index) => {
      const option = document.createElement('button');
      option.type = 'button';
      option.className = 'theme-option';
      option.dataset.theme = theme;
      option.setAttribute('aria-label', theme[0].toUpperCase() + theme.slice(1));
      option.style.setProperty('--wide-column', index + 1);
      option.style.setProperty('--compact-column', index % 6 + 1);
      option.style.setProperty('--compact-row', Math.floor(index / 6));
      option.append(logo.cloneNode(true));
      options.append(option);
    });
    applyTheme(root.dataset.siteTheme);

    function setOpen(open, animate) {
      if (open) {
        returningOption?.removeAttribute('data-returning');
        returningOption = undefined;
      }
      picker.toggleAttribute('data-motion', animate);
      picker.toggleAttribute('data-open', open);
      trigger.setAttribute('aria-expanded', String(open));
      options.inert = !open;
    }

    trigger.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse') setOpen(true, true);
    });

    picker.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !options.contains(document.activeElement) &&
          picker.hasAttribute('data-open')) setOpen(false, true);
    });

    trigger.addEventListener('click', event => {
      const open = picker.hasAttribute('data-open');
      if (open && event.pointerType === 'mouse') return;
      setOpen(!open, event.detail > 0);
    });

    options.addEventListener('click', event => {
      const option = event.target.closest('.theme-option');
      if (!option) return;
      returningOption = option;
      option.setAttribute('data-returning', '');
      applyTheme(option.dataset.theme);
      try {
        localStorage.setItem(storageKey, option.dataset.theme);
      } catch {
        // Theme selection still works when storage is blocked.
      }
      trigger.focus({ preventScroll: true });
      setOpen(false, event.detail > 0);
    });

    picker.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !picker.hasAttribute('data-open')) return;
      event.preventDefault();
      trigger.focus({ preventScroll: true });
      setOpen(false, false);
    });

    picker.addEventListener('focusout', event => {
      if (!picker.contains(event.relatedTarget) && picker.hasAttribute('data-open')) {
        setOpen(false, false);
      }
    });

    document.addEventListener('pointerdown', event => {
      if (!picker.contains(event.target) && picker.hasAttribute('data-open')) setOpen(false, true);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initThemePicker, { once: true });
  } else {
    initThemePicker();
  }
})();
