/* Reuses the form's checked inputs and existing summary; it does not own selection state. */
(() => {
  const panel = document.querySelector('.booking-service-options');
  const heading = document.getElementById('booking-selection-count');
  const shortcut = document.getElementById('booking-cart-shortcut');
  const count = document.getElementById('booking-cart-shortcut-count');
  if (!panel || !heading || !shortcut || !count) return;
  let pending = false;
  function updateShortcut() {
    pending = false;
    const rect = heading.getBoundingClientRect();
    const visible = rect.bottom > 0 && rect.top < innerHeight;
    count.textContent = String(document.querySelectorAll('input[name="service"]:checked').length);
    // Only show while the open picker spans the viewport; never cover the form below it.
    shortcut.hidden = !panel.open || visible || rect.top > 0 || panel.getBoundingClientRect().bottom <= 0;
  }
  function schedule() { if (!pending) { pending = true; requestAnimationFrame(updateShortcut); } }
  shortcut.addEventListener('click', event => {
    event.preventDefault();
    const summary = panel.querySelector('summary');
    summary.scrollIntoView({block:'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'});
    summary.focus({preventScroll:true});
  });
  panel.addEventListener('toggle', updateShortcut);
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule, {passive:true});
  const revisions = new WeakMap();
  document.addEventListener('change', event => {
    const input = event.target.closest?.('input[name="service"]');
    if (!input) return;
    const current = (revisions.get(input) || 0) + 1; revisions.set(input, current);
    const revision = () => revisions.get(input);
    window.MY88ServiceMotion?.cancel(input.value);
    updateShortcut();
    if (!input.checked) return;
    // The summary above the cards grows on selection. Wait for scroll anchoring to settle
    // before measuring either endpoint; selection state has already been committed.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (current !== revision() || !input.checked || !input.isConnected || !panel.open) return;
      updateShortcut();
      window.MY88ServiceMotion?.fly(input.closest('.booking-service-card'), shortcut.hidden ? heading : shortcut, input.value);
    }));
  });
  updateShortcut();
})();
