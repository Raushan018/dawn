(() => {
  const root = () => window.Shopify?.routes?.root || '/';
  const getCart = async () => {
    const response = await fetch(`${root()}cart.js`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Unable to check the cart.');
    return response.json();
  };
  const update = async (updates) => {
    const response = await fetch(`${root()}cart/update.js`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' }, body: JSON.stringify({ updates }) });
    const data = await response.json();
    if (!response.ok || data.status) throw new Error(data.description || data.message || 'Unable to update your cart.');
    return data;
  };
  const removeBox = async (boxId, cart) => {
    const updates = {};
    cart.items.filter((item) => item.properties?._box_id === boxId).forEach((item) => { updates[item.key] = 0; });
    if (Object.keys(updates).length) await update(updates);
    const verified = await getCart();
    if (verified.items.some((item) => item.properties?._box_id === boxId)) throw new Error('The box could not be removed. Please try again.');
    return verified;
  };
  const refresh = async (open, trigger) => {
    const drawer = document.querySelector('cart-drawer');
    if (!drawer || document.querySelector('cart-items')) { window.location.assign(window.routes.cart_url); return; }
    const response = await fetch(`${root()}?sections=cart-drawer,cart-icon-bubble`, { cache: 'no-store' });
    if (!response.ok) throw new Error('Cart updated, but the display could not be refreshed.');
    const sections = await response.json();
    if (!sections['cart-drawer'] || !sections['cart-icon-bubble']) throw new Error('Cart updated, but the display could not be refreshed.');
    const cart = await getCart();
    drawer.classList.toggle('is-empty', cart.item_count === 0);
    if (trigger) drawer.setActiveElement(trigger);
    drawer.renderContents({ sections });
    if (!open && !drawer.classList.contains('active')) drawer.close();
  };
  window.CultreBoatCart = { getCart, update, removeBox, refresh, root };
  document.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-cb-remove-box]');
    if (!button || button.disabled) return;
    const box = button.closest('.cb-cart-box');
    const error = box.querySelector('.cb-cart-box__error');
    button.disabled = true; error.hidden = true;
    try {
      await removeBox(button.dataset.cbRemoveBox, await getCart());
      if (document.querySelector('cart-items')) window.location.reload();
      else await refresh(true, document.querySelector('#cart-icon-bubble'));
    } catch (e) { error.textContent = e.message || 'Unable to remove this box. Please try again.'; error.hidden = false; button.disabled = false; }
  });
})();
