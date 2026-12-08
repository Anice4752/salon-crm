(() => {
  const carousel = document.querySelector('.review-carousel');
  if (!carousel) return;
  const slides = [...carousel.querySelectorAll('.review-slide')];
  if (slides.length < 2) return;
  let current = 0;
  let timer;
  function advance() {
    slides[current].hidden = true;
    current = (current + 1) % slides.length;
    slides[current].hidden = false;
  }
  function schedule() {
    clearInterval(timer);
    if (!document.hidden) timer = setInterval(advance, 5500);
  }
  document.addEventListener('visibilitychange', schedule);
  schedule();
})();
