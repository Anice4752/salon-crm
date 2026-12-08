/* The home hero stays visible without JavaScript or when motion is reduced. */
(() => {
  const hero = document.querySelector('.home-hero');
  const content = document.querySelector('.home-hero-content');
  if (!hero || !content || !window.matchMedia || !window.requestAnimationFrame) return;

  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.site-header');
  let frame = 0;
  let enabled = false;
  let resizeObserver;
  let heroTop = 0;
  let range = 1;
  let distance = 0;
  let currentOffset = 0;

  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  // Measure only on setup or layout changes, not during scrolling. The content
  // wrapper has large padding, so use the bounds of its visible children.
  function measure() {
    const scroll = window.scrollY;
    const heroRect = hero.getBoundingClientRect();
    heroTop = heroRect.top + scroll;
    const heroBottom = heroRect.bottom + scroll;
    range = Math.max(1, heroRect.height * .2);
    const visible = Array.from(content.children).filter(child => {
      const style = getComputedStyle(child);
      return style.display !== 'none' && style.visibility !== 'hidden' && child.getClientRects().length;
    });
    if (!visible.length) { distance = 0; return; }
    const boxes = visible.map(child => child.getBoundingClientRect());
    const groupTop = Math.min(...boxes.map(box => box.top)) + scroll - currentOffset;
    const groupBottom = Math.max(...boxes.map(box => box.bottom)) + scroll - currentOffset;
    const targetScroll = heroTop + range;
    let navBottom = 0;
    if (header) {
      const rect = header.getBoundingClientRect();
      const style = getComputedStyle(header);
      const matrix = style.transform === 'none' || !window.DOMMatrixReadOnly ? null : new window.DOMMatrixReadOnly(style.transform);
      const settledBottom = rect.bottom - (matrix ? matrix.m42 : 0);
      navBottom = /fixed|sticky/.test(style.position)
        ? settledBottom
        : settledBottom + scroll - targetScroll;
    }
    const safeTop = Math.max(0, heroTop - targetScroll, navBottom);
    const safeBottom = Math.min(window.innerHeight, heroBottom - targetScroll);
    const groupHeight = groupBottom - groupTop;
    if (safeBottom - safeTop < groupHeight) { distance = 0; return; }
    const desired = targetScroll + (safeTop + safeBottom) / 2 - (groupTop + groupBottom) / 2;
    const lowerBound = targetScroll + safeTop - groupTop;
    const upperBound = targetScroll + safeBottom - groupBottom;
    distance = clamp(desired, lowerBound, upperBound);
    // Small screens favor a stable booking button over a forced centered layout.
    if (window.innerWidth <= 700) distance = clamp(distance, -16, 16);
  }

  function render() {
    frame = 0;
    if (!enabled) return;
    const progress = clamp((window.scrollY - heroTop) / range, 0, 1);
    const eased = progress * progress * (3 - 2 * progress);
    currentOffset = distance * eased;
    content.style.setProperty('--hero-scroll-y', `${currentOffset.toFixed(2)}px`);
    content.style.setProperty('--hero-scroll-opacity', (0.8 + 0.2 * eased).toFixed(3));
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(render);
  }
  function onResize() { if (enabled) { measure(); schedule(); } }
  function start() {
    if (enabled || preference.matches) return;
    enabled = true;
    measure();
    content.classList.add('hero-scroll-ready');
    render();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    if ('ResizeObserver' in window) {
      resizeObserver = new ResizeObserver(onResize);
      resizeObserver.observe(hero);
      resizeObserver.observe(content);
      if (header) resizeObserver.observe(header);
    }
  }
  function stop() {
    enabled = false;
    window.removeEventListener('scroll', schedule);
    window.removeEventListener('resize', onResize);
    resizeObserver?.disconnect();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    currentOffset = 0;
    content.classList.remove('hero-scroll-ready');
    content.style.removeProperty('--hero-scroll-y');
    content.style.removeProperty('--hero-scroll-opacity');
  }
  function onPreferenceChange() { if (preference.matches) stop(); else start(); }
  function listenPreference() {
    if (preference.addEventListener) preference.addEventListener('change', onPreferenceChange);
    else preference.addListener(onPreferenceChange);
  }
  function unlistenPreference() {
    if (preference.removeEventListener) preference.removeEventListener('change', onPreferenceChange);
    else preference.removeListener(onPreferenceChange);
  }
  listenPreference();
  window.addEventListener('load', onResize, { once: true });
  window.addEventListener('pagehide', () => { stop(); unlistenPreference(); });
  window.addEventListener('pageshow', event => { if (event.persisted) { listenPreference(); start(); } });
  start();
})();
