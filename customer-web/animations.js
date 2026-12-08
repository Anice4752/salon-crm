/* Progressive motion: content is visible even if animation support is absent. */
(() => {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const elements = document.querySelectorAll([
    '.hero-copy', '.hero-media', '.simple-hero > div', '.store-hero',
    '.home-services-heading', '.home-service-grid a', '.about-grid', '.team-heading', '.team-card',
    '.home-portfolio-heading', '.home-portfolio-grid a', '.testimonial', '.location > *',
    '.split-story', '.mini-card', '.portfolio-card', '.gallery-work', '.space-card',
    '.service-item', '.package-card', '.step', '.voucher-cta', '.product-card',
    '.booking-copy', '.summary-heading', '.auth-header', '.stylist-content'
  ].join(', '));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.animate(
        [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 750, easing: 'cubic-bezier(.2,.65,.2,1)' }
      );
      observer.unobserve(entry.target);
    });
  }, { threshold: .08 });
  elements.forEach(element => observer.observe(element));
})();

/* Inner-page details reveal independently without hiding the page by default. */
(() => {
  if (document.body.classList.contains('home-page') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches ||
      !('IntersectionObserver' in window) || !Element.prototype.animate) return;
  const targets = document.querySelectorAll(
    '.simple-hero-media, .stylist-photo, .recommend-service, .service-catalog-card, .gift-option, .gallery-heading, .gift-choice-intro, .account-widget'
  );
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting || entry.target.hidden) return;
      const siblings = Array.from(entry.target.parentElement.children);
      const delay = Math.min(siblings.indexOf(entry.target) % 3 * 65, 130);
      entry.target.animate(
        [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 650, delay, easing: 'cubic-bezier(.2,.65,.2,1)' }
      );
      observer.unobserve(entry.target);
    });
  }, { threshold: .08 });
  targets.forEach(target => observer.observe(target));
})();
