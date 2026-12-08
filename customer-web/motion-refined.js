/* MY88 motion: an optional layer over content that is visible and usable by default. */
(() => {
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (preference.matches || !Element.prototype.animate) return;

  const ease = 'cubic-bezier(.22, 1, .36, 1)';
  const animated = new WeakSet();
  const active = new Set();

  function reveal(element, options = {}) {
    if (!element || animated.has(element) || preference.matches) return;
    animated.add(element);
    const distance = options.distance ?? 16;
    const frames = options.image
      ? [{ opacity: .85, transform: 'scale(1.015)' }, { opacity: 1, transform: 'scale(1)' }]
      : [{ opacity: .85, transform: `translateY(${distance}px)` }, { opacity: 1, transform: 'translateY(0)' }];
    const animation = element.animate(frames, {
      duration: options.duration ?? 650,
      delay: options.delay ?? 0,
      easing: ease,
      fill: 'backwards'
    });
    active.add(animation);
    animation.finished.catch(() => {}).finally(() => active.delete(animation));
  }

  // Entrance is deliberately brief: the interface remains interactive throughout.
  reveal(document.querySelector('.site-header'), { distance: 8, duration: 500 });
  // The home hero has its own scroll-linked motion; don't stack a hidden entrance on it.
  const hero = document.querySelector('.simple-hero > div, .store-hero, .booking-copy, .summary-heading, .auth-header, .gift-choice-intro, .stylist-content');
  if (hero) {
    const children = Array.from(hero.children).filter(child => child.matches('h1, p, a, .eyebrow, .section-mark'));
    children.slice(0, 6).forEach((child, index) => reveal(child, { distance: 14, delay: 55 + index * 65, duration: 620 }));
  }

  let observer;
  // A preference change takes effect immediately, including any active entrance.
  const stop = () => {
    if (!preference.matches) return;
    observer?.disconnect();
    active.forEach(animation => animation.cancel());
    active.clear();
  };
  if (preference.addEventListener) preference.addEventListener('change', stop);
  else if (preference.addListener) preference.addListener(stop);

  if (!('IntersectionObserver' in window)) return;
  observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const target = entry.target;
      observer.unobserve(target);
      const image = target.matches('[data-motion-image]');
      const siblings = Array.from(target.parentElement.children).filter(child => child.matches('[data-motion-reveal], [data-motion-image]'));
      const index = Math.max(0, siblings.indexOf(target));
      reveal(target, { image, distance: 16, delay: Math.min(index * 55, 165), duration: image ? 800 : 650 });
    });
  }, { threshold: .12, rootMargin: '0px 0px -24px 0px' });

  // Chosen editorial moments, not every card or control.
  document.querySelectorAll([
    '.home-services-heading', '.about-copy', '.team-heading', '.home-portfolio-heading',
    '.gallery-heading', '.split-story > div', '.salon-spaces > h2',
    '.catalog-heading', '.gift-choice-heading', '.voucher-section > h2',
    '.home-portfolio-grid img', '.gallery-work', '.simple-hero-media img', '.footer-wordmark-wrap'
  ].join(', ')).forEach(element => {
    if (hero && hero.contains(element)) return;
    if (element.matches('img')) element.setAttribute('data-motion-image', '');
    else element.setAttribute('data-motion-reveal', '');
    observer.observe(element);
  });

})();
