/**
 * Trip Cart System — Multi-Service Bundling Engine
 */

const CART_KEY = 'voyage_trip_cart';

function getCart() {
  const cart = localStorage.getItem(CART_KEY);
  return cart ? JSON.parse(cart) : [];
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
  renderCartDrawer();
}

function addToCart(service, quantity = 1, timing = 'Standard Schedule') {
  const cart = getCart();
  const existingIndex = cart.findIndex(item => item.id === service.id);

  if (existingIndex > -1) {
    cart[existingIndex].quantity += Number(quantity);
    if (timing && timing !== 'Standard Schedule') {
      cart[existingIndex].timing = timing;
    }
  } else {
    cart.push({
      id: service.id,
      name: service.name,
      type: service.type,
      place: service.place,
      price: Number(service.price),
      image_url: service.image_url,
      quantity: Number(quantity) || 1,
      timing: timing || getDefaultTimingForType(service.type)
    });
  }

  saveCart(cart);
  showToast(`Added "${service.name}" to your Trip Cart!`, 'success');
}

function removeFromCart(serviceId) {
  let cart = getCart();
  cart = cart.filter(item => item.id !== Number(serviceId));
  saveCart(cart);
  showToast('Item removed from Trip Cart.', 'info');
}

function updateCartItem(serviceId, updates = {}) {
  const cart = getCart();
  const item = cart.find(i => i.id === Number(serviceId));
  if (item) {
    if (updates.quantity !== undefined) item.quantity = Math.max(1, Number(updates.quantity));
    if (updates.timing !== undefined) item.timing = updates.timing;
    saveCart(cart);
  }
}

function clearCart() {
  localStorage.removeItem(CART_KEY);
  updateCartBadge();
  renderCartDrawer();
}

function getCartTotal() {
  const cart = getCart();
  return cart.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity)), 0);
}

function getDefaultTimingForType(type) {
  switch (type.toLowerCase()) {
    case 'hotel': return '02:00 PM Check-in';
    case 'cab': return '10:00 AM Airport Pickup';
    case 'car': return '09:00 AM Vehicle Delivery';
    case 'bus': return '08:30 PM Departure';
    case 'van': return '09:30 AM Sightseeing Tour';
    default: return '10:00 AM Standard';
  }
}

function updateCartBadge() {
  const cart = getCart();
  const count = cart.reduce((sum, item) => sum + Number(item.quantity), 0);
  const badges = document.querySelectorAll('.cart-badge');
  badges.forEach(b => {
    b.textContent = count;
    b.style.display = count > 0 ? 'flex' : 'none';
  });
}

function renderCartDrawer() {
  const listContainer = document.getElementById('drawer-cart-items');
  const subtotalEl = document.getElementById('drawer-cart-subtotal');
  const checkoutBtn = document.getElementById('drawer-checkout-btn');
  if (!listContainer) return;

  const cart = getCart();
  const total = getCartTotal();

  if (subtotalEl) subtotalEl.textContent = formatPrice(total);

  if (cart.length === 0) {
    listContainer.innerHTML = `
      <div class="cart-empty-state">
        <div class="cart-empty-icon">🎒</div>
        <h4 style="margin-bottom: 6px;">Your Trip Cart is Empty</h4>
        <p style="font-size: 0.85rem;">Bundle hotels, cabs, buses, and tours to save more on your journey.</p>
      </div>
    `;
    if (checkoutBtn) checkoutBtn.disabled = true;
    return;
  }

  if (checkoutBtn) checkoutBtn.disabled = false;

  listContainer.innerHTML = cart.map(item => `
    <div class="cart-item-card">
      <div class="cart-item-top">
        <div>
          <span class="service-pill ${item.type}">${item.type}</span>
          <div class="cart-item-title" style="margin-top: 4px;">${item.name}</div>
          <div class="cart-item-place">📍 ${item.place} • ⏰ ${item.timing}</div>
        </div>
        <button class="remove-cart-btn" onclick="removeFromCart(${item.id})">Remove</button>
      </div>
      <div class="cart-item-bottom">
        <div style="font-size: 0.85rem; color: var(--text-muted);">
          Qty: <strong>${item.quantity}</strong> × ${formatPrice(item.price)}
        </div>
        <div class="cart-item-price">${formatPrice(item.price * item.quantity)}</div>
      </div>
    </div>
  `).join('');
}

// Drawer Toggle Handlers
function openCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const overlay = document.getElementById('cart-drawer-overlay');
  if (drawer && overlay) {
    renderCartDrawer();
    drawer.classList.add('open');
    overlay.classList.add('open');
  }
}

function closeCartDrawer() {
  const drawer = document.getElementById('cart-drawer');
  const overlay = document.getElementById('cart-drawer-overlay');
  if (drawer && overlay) {
    drawer.classList.remove('open');
    overlay.classList.remove('open');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  updateCartBadge();
  renderCartDrawer();

  const triggers = document.querySelectorAll('.cart-trigger-btn');
  triggers.forEach(t => t.addEventListener('click', openCartDrawer));

  const closeBtns = document.querySelectorAll('.close-drawer-btn, #cart-drawer-overlay');
  closeBtns.forEach(b => b.addEventListener('click', closeCartDrawer));
});
