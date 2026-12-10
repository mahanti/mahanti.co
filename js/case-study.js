const dialog = document.querySelector('.case-study-dialog');

if (dialog?.showModal) {
  const panel = dialog.querySelector('.case-study-panel');
  const scrim = dialog.querySelector('.case-study-scrim');
  const close = dialog.querySelector('.case-study-close');
  const scroll = dialog.querySelector('.case-study-scroll');
  const content = dialog.querySelector('.case-study-content');

  const normalize = pathname => pathname.replace(/\/$/, '');
  const listingLinks = [...document.querySelectorAll('[data-case-study-link]')];
  const keyFor = link => link.dataset.patent || normalize(link.pathname);
  const links = new Map();
  const fragments = new Map();
  const patents = new Map([...document.querySelectorAll('[data-patent-content]')]
    .map(template => [template.dataset.patentContent, template]));

  function registerLinks(anchors) {
    for (const link of anchors) {
      const key = keyFor(link);
      if (links.has(key)) continue;
      const title = link.querySelector('.title')?.textContent || link.dataset.sheetTitle || link.textContent;
      links.set(key, {
        href: link.href,
        pathname: link.pathname,
        title: title.trim(),
        framed: link.hasAttribute('data-sheet-frame')
      });
    }
  }

  registerLinks(listingLinks);

  let revision = 0;
  let leaving = false;
  let opener;
  let mounted;

  function loadFragment(path) {
    if (!fragments.has(path)) {
      const request = fetch(`${path}/content.html`, { signal: AbortSignal.timeout(15000) })
        .then(async response => {
          if (!response.ok) throw new Error(`Page fragment request failed: ${response.status}`);
          const template = document.createElement('template');
          template.innerHTML = await response.text();
          if (!template.content.querySelector('[data-case-study-content]')) {
            throw new Error('Page fragment content is missing');
          }
          return template.content;
        })
        .catch(error => {
          fragments.delete(path);
          throw error;
        });
      fragments.set(path, request);
    }
    return fragments.get(path);
  }

  function mountVideos(signal) {
    const videos = [...content.querySelectorAll('video[data-sheet-autoplay], video[data-project-preview]')];
    if (!videos.length) return;

    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const observer = new IntersectionObserver(entries => {
      if (signal.aborted) return;
      for (const { target, isIntersecting } of entries) {
        target.controls = reduceMotion.matches && !target.closest('a');
        if (isIntersecting && !reduceMotion.matches) {
          if (target.dataset.previewSrc && !target.getAttribute('src')) {
            target.src = target.dataset.previewSrc;
          }
          target.play().catch(() => {});
        } else {
          target.pause();
        }
      }
    }, { root: scroll });
    videos.forEach(video => observer.observe(video));
    signal.addEventListener('abort', () => {
      observer.disconnect();
      videos.forEach(video => video.pause());
    }, { once: true });
  }

  async function showSheet(key) {
    const current = ++revision;
    const page = links.get(key);
    const patent = patents.get(key);
    const title = patent?.content.querySelector('.title')?.textContent || page.title;
    dialog.setAttribute('aria-label', title);
    mounted?.abort();
    mounted = null;

    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    status.textContent = 'Loading…';
    content.replaceChildren(status);
    content.classList.toggle('case-study-framed', page.framed);

    dialog.removeAttribute('data-closing');
    if (!dialog.open) dialog.showModal();
    close.focus({ preventScroll: true });
    scroll.scrollTop = 0;

    if (patent) {
      content.replaceChildren(patent.content.cloneNode(true));
      return;
    }

    if (page.framed) {
      const frame = document.createElement('iframe');
      frame.title = dialog.getAttribute('aria-label');
      frame.src = page.href;
      frame.dataset.pageSheetFrame = '';
      frame.addEventListener('page-sheet:dismiss', dismiss);
      content.replaceChildren(frame);
      return;
    }

    try {
      const fragment = await loadFragment(normalize(page.pathname));
      if (current !== revision) return;
      const view = fragment.cloneNode(true);
      view.querySelectorAll('img:not([loading])').forEach(image => { image.loading = 'lazy'; });
      for (const video of view.querySelectorAll('video[autoplay]')) {
        video.autoplay = false;
        video.preload = 'none';
        video.dataset.sheetAutoplay = '';
      }
      content.replaceChildren(view);
      registerLinks(content.querySelectorAll('[data-case-study-link]'));
      const heading = content.querySelector('.title');
      if (heading) dialog.setAttribute('aria-label', heading.textContent.trim());
      mounted = new AbortController();
      mountVideos(mounted.signal);
      dialog.dispatchEvent(new CustomEvent('case-study:mount', {
        detail: { scroll, signal: mounted.signal }
      }));
      if (content.querySelector('vector-reveal')) {
        import('./vector-reveal/vector-reveal.js?v=hover-divider').catch(console.error);
      }
    } catch {
      if (current !== revision) return;
      status.textContent = 'This page couldn’t load.';
      const fallback = document.createElement('a');
      fallback.href = page.href;
      fallback.textContent = 'Open the full page';
      content.append(fallback);
    }
  }

  async function hideSheet() {
    const current = ++revision;
    leaving = false;
    if (!dialog.open) return;
    dialog.setAttribute('data-closing', '');
    mounted?.abort();
    mounted = null;
    content.querySelectorAll('video').forEach(video => video.pause());
    const backgroundMotion = document.body.getAnimations().filter(animation =>
      ['transform', 'opacity'].includes(animation.transitionProperty)
    );
    await Promise.allSettled([...panel.getAnimations(), ...backgroundMotion]
      .map(animation => animation.finished));
    if (current !== revision) return;
    dialog.close();
    dialog.removeAttribute('data-closing');
    content.replaceChildren();
    opener?.focus({ preventScroll: true });
    opener = null;
  }

  function dismiss() {
    if (leaving || !history.state?.pageSheet) return;
    leaving = true;
    history.back();
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-case-study-link]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
        event.ctrlKey || event.shiftKey || event.altKey || link.hasAttribute('download')) return;

    const key = keyFor(link);
    const patent = patents.has(key);
    if (!patent && (link.target || link.origin !== location.origin || link.hash)) return;
    if (!links.has(key)) return;
    event.preventDefault();

    const url = patent ? location.href : link.href;
    if (dialog.open) {
      if (leaving || !history.state?.pageSheet || history.state.pageSheet === key) return;
      // Keep one history entry for the sheet so Close returns to the listing.
      history.replaceState({ ...history.state, pageSheet: key }, '', url);
    } else {
      opener = link;
      history.pushState({ pageSheet: key, sheetOpener: listingLinks.indexOf(link) }, '', url);
    }
    showSheet(key);
  });

  close.addEventListener('click', dismiss);
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    dismiss();
  });

  let pressedScrim = false;
  dialog.addEventListener('pointerdown', event => {
    pressedScrim = event.target === scrim && event.button === 0;
  });
  dialog.addEventListener('pointercancel', () => { pressedScrim = false; });
  scrim.addEventListener('click', () => {
    if (pressedScrim) dismiss();
    pressedScrim = false;
  });

  window.addEventListener('popstate', event => {
    const state = event.state;
    if (links.has(state?.pageSheet)) {
      leaving = false;
      opener = listingLinks[state.sheetOpener];
      showSheet(state.pageSheet);
    } else {
      hideSheet();
    }
  });
}
