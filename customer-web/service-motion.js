/* Presentation only: selection state is committed by the calling page first. */
(() => {
  const running = new Map();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const onScreen = rect => rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
  function cancel(key) { running.get(key)?.cancel(); }
  function fly(source, target, key) {
    cancel(key);
    if (reducedMotion.matches || !source || !target || !Element.prototype.animate) return;
    const start = source.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    if (!onScreen(start) || !onScreen(end)) return;
    const sx = Math.max(14, Math.min(innerWidth - 14, start.left + start.width / 2));
    const sy = Math.max(14, Math.min(innerHeight - 14, start.top + start.height / 2));
    const ex = Math.max(14, Math.min(innerWidth - 14, end.left + end.width / 2));
    const ey = Math.max(14, Math.min(innerHeight - 14, end.top + end.height / 2));
    const distance = Math.hypot(ex - sx, ey - sy);
    const cx = (sx + ex) / 2;
    const cy = Math.max(14, Math.min(sy, ey) - Math.min(110, distance * .25));
    const item = document.createElement('span');
    item.className = 'service-flight'; item.setAttribute('aria-hidden', 'true'); item.append(window.MY88Icons.create('sparkle'));
    document.body.append(item);
    const frames = Array.from({length: 17}, (_, i) => {
      const t = i / 16, inv = 1 - t;
      const x = inv * inv * sx + 2 * inv * t * cx + t * t * ex;
      const y = inv * inv * sy + 2 * inv * t * cy + t * t * ey;
      return { transform: `translate3d(${x - 15}px, ${y - 15}px, 0) scale(${1 - .65 * t})`, opacity: t < .8 ? 1 : (1 - t) * 5 };
    });
    let animation;
    try { animation = item.animate(frames, {duration: 650, easing:'cubic-bezier(.22,.65,.25,1)', fill:'forwards'}); }
    catch (error) { item.remove(); return; }
    // Limit simultaneous decorative elements; old animations never control selection state.
    if (running.size >= 5) running.values().next().value.cancel();
    running.set(key, animation);
    const stopForViewportChange = () => animation.cancel();
    window.addEventListener('scroll', stopForViewportChange, {passive:true, capture:true});
    window.addEventListener('resize', stopForViewportChange, {passive:true});
    const timer = setTimeout(() => animation.cancel(), 1500);
    function cleanup() {
      clearTimeout(timer); item.remove();
      window.removeEventListener('scroll', stopForViewportChange, true);
      window.removeEventListener('resize', stopForViewportChange);
      if (running.get(key) === animation) running.delete(key);
    }
    animation.oncancel = cleanup;
    animation.onfinish = () => {
      cleanup();
      if (!reducedMotion.matches && target.isConnected && onScreen(target.getBoundingClientRect())) {
        target.animate([{transform:'scale(1)'},{transform:'scale(1.06)',offset:.45},{transform:'scale(1)'}], {duration:300, easing:'ease-out'});
      }
    };
  }
  window.MY88ServiceMotion = { fly, cancel };
})();
