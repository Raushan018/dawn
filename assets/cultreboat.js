// Dawn owns header interactions; this class exposes scroll state for visual treatments.
(() => {
  const update = () => document.documentElement.classList.toggle('cb-scrolled', window.scrollY > 24);
  update();
  window.addEventListener('scroll', update, { passive: true });

  const observer = 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add('cb-visible'); observer.unobserve(entry.target); }
    });
  }, { threshold: 0.08 }) : null;
  function init(root) {
    if (observer && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.querySelectorAll('.cb-reveal:not(.cb-ready)').forEach((el) => { el.classList.add('cb-ready'); observer.observe(el); });
    }
    root.querySelectorAll('[data-cb-carousel]:not([data-cb-initialized])').forEach((carousel) => {
      carousel.dataset.cbInitialized = 'true';
      const track = carousel.querySelector('.cb-arrivals__track');
      const scope = carousel.closest('.cb-container');
      const progress = carousel.querySelector('.cb-arrivals__progress span');
      const refresh = () => {
        const max = track.scrollWidth - track.clientWidth;
        progress.style.setProperty('--cb-progress', max > 0 ? String((track.scrollLeft + track.clientWidth) / track.scrollWidth) : '1');
        scope.querySelector('[data-cb-prev]').disabled = track.scrollLeft <= 1;
        scope.querySelector('[data-cb-next]').disabled = track.scrollLeft >= max - 1;
      };
      const move = (direction) => track.scrollBy({ left: direction * track.clientWidth * 0.8, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      scope.querySelector('[data-cb-prev]').addEventListener('click', () => move(-1));
      scope.querySelector('[data-cb-next]').addEventListener('click', () => move(1));
      track.addEventListener('scroll', refresh, { passive: true });
      window.addEventListener('resize', refresh, { passive: true });
      refresh();
    });
  }
  init(document);
  document.addEventListener('shopify:section:load', (event) => init(event.target));
})();
// Mirrors the main product form; Dawn remains responsible for variant selection and cart submission.
(() => {
  let cleanup = () => {};
  function setup() {
    cleanup();
    const bar = document.querySelector('[data-cb-sticky-buy]');
    if (!bar) return;
    const info = document.getElementById(`MainProduct-${bar.dataset.sectionId}`);
    const mainButton = info?.querySelector('.product-form__submit');
    if (!info || !mainButton || !('IntersectionObserver' in window)) return;
    const price = bar.querySelector('[data-cb-sticky-price]');
    const variant = bar.querySelector('[data-cb-sticky-variant]');
    const button = bar.querySelector('[data-cb-sticky-submit]');
    let submittedFromBar = false;
    const sync = () => {
      const error = info.querySelector('.product-form__error-message-wrapper');
      if (submittedFromBar && error && !error.hidden) { submittedFromBar = false; error.scrollIntoView({ block: 'center' }); }
      const priceSource = info.querySelector(`[id="price-${bar.dataset.sectionId}"] .price-item--sale`) || info.querySelector(`[id="price-${bar.dataset.sectionId}"] .price-item--regular`);
      price.textContent = priceSource?.textContent.trim() || '';
      try {
        const data = info.querySelector('[data-selected-variant]');
        const selected = data ? JSON.parse(data.textContent) : null;
        variant.textContent = selected?.title && selected.title !== 'Default Title' ? selected.title : '';
      } catch { variant.textContent = ''; }
      button.disabled = mainButton.disabled || mainButton.getAttribute('aria-disabled') === 'true';
      button.textContent = mainButton.querySelector('span:not(.sold-out-message)')?.textContent.trim() || mainButton.textContent.trim();
    };
    const visibility = new IntersectionObserver(([entry]) => { bar.hidden = entry.isIntersecting || entry.boundingClientRect.bottom > 0; }, { threshold: 0 });
    const changes = new MutationObserver(sync);
    visibility.observe(mainButton);
    changes.observe(info, { subtree: true, childList: true, attributes: true, characterData: true });
    const submit = () => { if (!button.disabled) { submittedFromBar = true; mainButton.click(); } };
    button.addEventListener('click', submit);
    sync();
    cleanup = () => { visibility.disconnect(); changes.disconnect(); button.removeEventListener('click', submit); };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup, { once: true }); else setup();
  document.addEventListener('shopify:section:load', setup);
  document.addEventListener('product-info:loaded', (event) => { if (event.target.id?.startsWith('MainProduct-')) setup(); });
})();
// Delegate gallery controls so they continue to work after theme editor reloads.
document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-category-prev], [data-category-next]');
  if (!button) return;
  const track = button.closest('.cb-container')?.querySelector('[data-category-track]');
  if (!track) return;
  const direction = button.hasAttribute('data-category-next') ? 1 : -1;
  track.scrollBy({ left: direction * track.clientWidth * 0.75, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
