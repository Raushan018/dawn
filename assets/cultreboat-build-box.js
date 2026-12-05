(() => {
  if (window.CultreBoatBuilderLoaded) return;
  window.CultreBoatBuilderLoaded = true;
  const initialized = new WeakSet();
  function init(root) {
    const builder = root.matches?.('[data-cb-builder]') ? root : root.querySelector('[data-cb-builder]');
    if (!builder || initialized.has(builder)) return;
    initialized.add(builder);
    const grid = builder.querySelector('[data-box-grid]');
    const slotsNode = builder.querySelector('[data-box-slots]');
    const status = builder.querySelector('[data-box-status]');
    const error = builder.querySelector('[data-box-error]');
    const add = builder.querySelector('[data-box-add]');
    const search = builder.querySelector('[data-box-search]');
    const category = builder.querySelector('[data-box-category]');
    const count = builder.querySelector('[data-box-count]');
    const total = builder.querySelector('[data-box-total]');
    const filterStatus = builder.querySelector('[data-box-filter-status]');
    const slots = [null, null, null];
    if (window.matchMedia('(max-width: 749px)').matches) builder.querySelector('.cb-box-summary__details').open = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(([entry]) => builder.classList.toggle('cb-builder--outside', !entry.isIntersecting)).observe(builder);
    let replaceIndex = null, busy = false, uncertain = false, loadPromise = null;
    let formatter;
    try { formatter = new Intl.NumberFormat(builder.dataset.locale, { style: 'currency', currency: builder.dataset.currency }); } catch { formatter = null; }
    const money = (amount) => formatter ? formatter.format(amount / 100) : `${(amount / 100).toFixed(2)} ${builder.dataset.currency}`;
    const sayError = (message) => { error.textContent = message; error.hidden = !message; };
    function refreshCategories() {
      if (!grid || !category) return;
      const current = category.value;
      const types = [...new Set([...grid.querySelectorAll('[data-box-product]')].map((card) => card.dataset.productType).filter(Boolean))].sort();
      category.replaceChildren(new Option('All categories', ''), ...types.map((type) => new Option(type, type)));
      category.value = current;
    }
    function applyFilter() {
      if (!grid) return;
      const term = search.value.trim().toLocaleLowerCase();
      let visible = 0;
      grid.querySelectorAll('[data-box-product]').forEach((card) => {
        card.hidden = !card.dataset.productTitle.toLocaleLowerCase().includes(term) || (!!category.value && card.dataset.productType !== category.value);
        if (!card.hidden) visible++;
      });
      builder.querySelector('[data-box-empty]').hidden = visible > 0 || !!builder.querySelector('[data-box-more]');
      filterStatus.textContent = `${visible} products shown`;
    }
    async function loadNext() {
      const more = builder.querySelector('[data-box-more]');
      if (!more) return false;
      const response = await fetch(more.href, { headers: { 'Accept': 'text/html' } });
      if (!response.ok) throw new Error('Unable to load more products.');
      const html = new DOMParser().parseFromString(await response.text(), 'text/html');
      const incoming = html.querySelector('[data-cb-builder]');
      const newGrid = incoming?.querySelector('[data-box-grid]');
      if (!newGrid) throw new Error('Unable to load more products.');
      [...newGrid.children].forEach((card) => grid.append(card));
      const next = incoming.querySelector('[data-box-more]');
      if (next) more.href = next.href; else more.remove();
      refreshCategories(); applyFilter(); render();
      return true;
    }
    async function loadAll() {
      if (loadPromise) return loadPromise;
      loadPromise = (async () => { filterStatus.textContent = 'Loading products…'; while (builder.querySelector('[data-box-more]')) await loadNext(); })();
      try { await loadPromise; } catch (e) { sayError(e.message); } finally { loadPromise = null; applyFilter(); }
    }
    function render() {
      const chosen = slots.filter(Boolean); count.textContent = `${chosen.length} of 3 selected${chosen.length === 3 ? ' — Box Ready' : ''}`;
      total.textContent = money(chosen.reduce((sum, item) => sum + item.price, 0));
      builder.querySelectorAll('.cb-box-summary__progress span').forEach((segment, i) => segment.classList.toggle('is-filled', !!slots[i]));
      slotsNode.replaceChildren();
      slots.forEach((item, index) => {
        const row = document.createElement('div'); row.className = 'cb-box-slot';
        const number = document.createElement('span'); number.className = 'cb-box-slot__number'; number.textContent = `0${index + 1}`; row.append(number);
        const content = document.createElement('div'); content.className = 'cb-box-slot__content';
        if (item) {
          if (item.image) { const image = document.createElement('img'); image.src = item.image; image.alt = ''; image.width = 60; image.height = 75; row.append(image); }
          const title = document.createElement('strong'); title.textContent = item.title; content.append(title);
          const detail = document.createElement('span'); detail.textContent = `${item.variant === 'Default Title' ? '' : item.variant + ' · '}${money(item.price)}`; content.append(detail);
          const actions = document.createElement('div');
          ['Remove', 'Replace'].forEach((action) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = action; b.setAttribute('aria-label', `${action} ${item.title} in slot ${index + 1}`); b.dataset.boxAction = action.toLowerCase(); b.dataset.index = index; b.disabled = busy; actions.append(b); }); content.append(actions);
        } else { content.textContent = ['Choose your first piece.', 'Choose your second piece.', 'Complete your box.'][index]; }
        row.append(content); slotsNode.append(row);
      });
      if (grid) grid.querySelectorAll('[data-box-product]').forEach((card) => {
        const selected = slots.some((item) => item?.productId === card.dataset.productId);
        const select = card.querySelector('[data-box-select]'); const variant = card.querySelector('[data-box-variant]');
        card.classList.toggle('is-selected', selected); select.setAttribute('aria-pressed', String(selected));
        select.disabled = busy || selected || !variant || ![...variant.options].some((o) => !o.disabled);
      });
      add.disabled = chosen.length !== 3 || busy || uncertain;
      if (!busy) status.textContent = replaceIndex !== null ? `Select a replacement for slot 0${replaceIndex + 1}.` : chosen.length === 3 ? '3 of 3 selected. YOUR BOX IS READY.' : `${chosen.length} of 3 selected. Choose three distinct products.`;
    }
    builder.addEventListener('click', async (event) => {
      const more = event.target.closest('[data-box-more]');
      if (more) { event.preventDefault(); if (loadPromise) return; loadPromise = loadNext(); try { await loadPromise; } catch (e) { sayError(e.message); } finally { loadPromise = null; } return; }
      const action = event.target.closest('[data-box-action]');
      if (busy && (action || event.target.closest('[data-box-select]'))) return;
      if (action) { const index = Number(action.dataset.index); if (action.dataset.boxAction === 'remove') { slots[index] = null; replaceIndex = null; } else { replaceIndex = index; grid?.scrollIntoView({ behavior: 'smooth', block: 'start' }); } sayError(''); render(); return; }
      const select = event.target.closest('[data-box-select]');
      if (!select) return;
      const card = select.closest('[data-box-product]'); const option = card.querySelector('[data-box-variant]')?.selectedOptions[0];
      if (!option || option.disabled) { sayError('Choose an available variant.'); return; }
      if (slots.some((item) => item?.productId === card.dataset.productId)) { sayError('Choose three distinct products.'); return; }
      const index = replaceIndex === null ? slots.findIndex((item) => !item) : replaceIndex;
      if (index < 0) { sayError('Your box already has three pieces. Remove or replace one to choose another.'); return; }
      const image = card.querySelector('img');
      slots[index] = { productId: card.dataset.productId, variantId: option.value, variant: option.dataset.label, price: Number(option.dataset.price), title: card.dataset.productTitle, image: image?.currentSrc || image?.src || '' };
      replaceIndex = null; sayError(''); render();
      builder.querySelector('.cb-box-summary__details summary')?.focus({ preventScroll: true });
    });
    let filterTimer;
    const filter = () => {
      applyFilter();
      clearTimeout(filterTimer);
      if (builder.querySelector('[data-box-more]')) filterTimer = setTimeout(loadAll, 300);
    };
    search?.addEventListener('input', filter); category?.addEventListener('change', filter);
    category?.addEventListener('focus', () => { if (builder.querySelector('[data-box-more]')) loadAll(); }, { once: true });
    add.addEventListener('click', async () => {
      if (busy || uncertain || slots.some((item) => !item) || new Set(slots.map((item) => item.productId)).size !== 3) return;
      busy = true; sayError(''); render(); status.textContent = 'Adding your box…';
      let boxId;
      try {
        boxId = crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
      } catch { busy = false; render(); sayError('Unable to create a secure box ID. Please try again in a secure browser.'); return; }
      const selection = slots.map((item) => ({ ...item }));
      let addError = null;
      try {
        const response = await fetch(`${CultreBoatCart.root()}cart/add.js`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ items: selection.map((item, i) => ({ id: item.variantId, quantity: 1, properties: { _box_id: boxId, _box_name: 'CultreBoat Custom Box', _box_slot: String(i + 1) } })) }) });
        const data = await response.json();
        if (!response.ok || data.status) addError = data.description || data.message || 'Could not add your box.';
      } catch { addError = 'The connection was interrupted while adding your box.'; }
      let cart;
      try { cart = await CultreBoatCart.getCart(); } catch { uncertain = true; busy = false; render(); sayError('We could not verify your cart. Check your cart before trying again.'); return; }
      const lines = cart.items.filter((item) => item.properties?._box_id === boxId);
      const valid = lines.length === 3 && selection.every((item, i) => lines.some((line) => String(line.variant_id) === item.variantId && line.quantity === 1 && line.properties?._box_slot === String(i + 1)));
      if (!valid) {
        try { await CultreBoatCart.removeBox(boxId, cart); } catch { uncertain = true; busy = false; render(); sayError('We could not clean up an incomplete box. Check your cart before trying again.'); return; }
        busy = false; render(); sayError(addError || 'A selected variant is no longer available. Please choose again.'); return;
      }
      slots.fill(null); busy = false; render(); status.textContent = 'Your box has been added to your cart.';
      try { await CultreBoatCart.refresh(true, document.querySelector('#cart-icon-bubble')); } catch { window.location.assign(window.routes.cart_url); }
    });
    refreshCategories(); applyFilter(); render();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => init(document), { once: true }); else init(document);
  document.addEventListener('shopify:section:load', (event) => init(event.target));
})();
