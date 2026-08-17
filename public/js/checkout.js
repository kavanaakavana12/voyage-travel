/**
 * Checkout & Bundled Multi-Service Booking Logic
 */

let appliedPromo = null;

function initCheckoutPage() {
  const cart = getCart();
  const container = document.getElementById('checkout-items-list');
  const emptyState = document.getElementById('checkout-empty-state');
  const checkoutLayout = document.getElementById('checkout-active-layout');

  if (!cart || cart.length === 0) {
    if (emptyState) emptyState.style.display = 'block';
    if (checkoutLayout) checkoutLayout.style.display = 'none';
    return;
  }

  if (emptyState) emptyState.style.display = 'none';
  if (checkoutLayout) checkoutLayout.style.display = 'grid';

  // Render items with schedule/timing inputs
  if (container) {
    container.innerHTML = cart.map(item => `
      <div class="item-schedule-row" data-id="${item.id}">
        <div class="item-schedule-header">
          <div>
            <span class="service-pill ${item.type}">${item.type}</span>
            <span style="font-weight: 700; margin-left: 6px;">${item.name}</span>
            <span style="color: var(--text-muted); font-size: 0.85rem;">(📍 ${item.place})</span>
          </div>
          <div style="font-weight: 700; color: var(--primary);">
            ${formatPrice(item.price)} each
          </div>
        </div>
        <div class="item-inputs-grid">
          <div>
            <label class="form-label" style="font-size: 0.75rem;">Timing / Schedule (Check-in / Pickup)</label>
            <input type="text" class="form-input item-timing-input" value="${item.timing || getDefaultTimingForType(item.type)}" placeholder="e.g. 10:30 AM Pickup" onchange="updateItemTiming(${item.id}, this.value)">
          </div>
          <div>
            <label class="form-label" style="font-size: 0.75rem;">Quantity (Rooms / Seats / Vehicles)</label>
            <input type="number" class="form-input item-qty-input" value="${item.quantity}" min="1" max="100" onchange="updateItemQuantity(${item.id}, this.value)">
          </div>
        </div>
      </div>
    `).join('');
  }

  // Pre-fill destination from first item
  const placeInput = document.getElementById('checkout-place');
  if (placeInput && !placeInput.value && cart.length > 0) {
    placeInput.value = cart[0].place;
  }

  // Set default travel dates
  const startInput = document.getElementById('checkout-start-date');
  const endInput = document.getElementById('checkout-end-date');
  if (startInput && !startInput.value) {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 4);
    startInput.value = today.toISOString().split('T')[0];
    endInput.value = nextWeek.toISOString().split('T')[0];
  }

  recalculateOrderSummary();
}

function updateItemTiming(serviceId, timing) {
  updateCartItem(serviceId, { timing });
}

function updateItemQuantity(serviceId, quantity) {
  const qty = parseInt(quantity, 10);
  if (isNaN(qty) || qty < 1) {
    showToast('Quantity must be at least 1.', 'error');
    initCheckoutPage();
    return;
  }
  updateCartItem(serviceId, { quantity: qty });
  recalculateOrderSummary();
}

function recalculateOrderSummary() {
  const subtotal = getCartTotal();
  const subtotalEl = document.getElementById('summary-subtotal');
  const discountRow = document.getElementById('summary-discount-row');
  const discountEl = document.getElementById('summary-discount-val');
  const totalEl = document.getElementById('summary-final-total');
  const payBtnText = document.getElementById('pay-button-amount');

  if (subtotalEl) subtotalEl.textContent = formatPrice(subtotal);

  let discountAmount = 0;
  if (appliedPromo) {
    discountAmount = (subtotal * appliedPromo.discount_percent) / 100;
    if (discountRow) discountRow.style.display = 'flex';
    if (discountEl) discountEl.textContent = `- ${formatPrice(discountAmount)} (${appliedPromo.discount_percent}%)`;
  } else {
    if (discountRow) discountRow.style.display = 'none';
  }

  const finalTotal = Math.max(0, subtotal - discountAmount);
  if (totalEl) totalEl.textContent = formatPrice(finalTotal);
  if (payBtnText) payBtnText.textContent = formatPrice(finalTotal);
}

async function applyPromoCode() {
  const codeInput = document.getElementById('promo-code-input');
  if (!codeInput || !codeInput.value.trim()) {
    showToast('Please enter a valid coupon code.', 'error');
    return;
  }

  const subtotal = getCartTotal();

  try {
    const data = await apiRequest('/promo/apply', {
      method: 'POST',
      body: {
        code: codeInput.value.trim(),
        subtotal
      }
    });

    appliedPromo = data;
    showToast(data.message || `Code ${data.code} applied!`, 'success');
    recalculateOrderSummary();
  } catch (err) {
    showToast(err.message || 'Invalid promo code.', 'error');
    appliedPromo = null;
    recalculateOrderSummary();
  }
}

async function handleCompleteBooking(e) {
  if (e) e.preventDefault();

  const user = getCurrentUser();
  if (!user || !getToken()) {
    showToast('Please sign in to complete your booking.', 'error');
    setTimeout(() => window.location.href = '/login.html?redirect=checkout.html', 1000);
    return;
  }

  const cart = getCart();
  if (cart.length === 0) {
    showToast('Your trip cart is empty.', 'error');
    return;
  }

  const place = document.getElementById('checkout-place')?.value || cart[0].place;
  const startDate = document.getElementById('checkout-start-date')?.value;
  const endDate = document.getElementById('checkout-end-date')?.value;

  if (!place || !startDate || !endDate) {
    showToast('Please provide destination place and travel dates.', 'error');
    return;
  }

  const submitBtn = document.getElementById('complete-booking-btn');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>Processing Mock Payment... 💳</span>';
  }

  // Build items payload
  const items = cart.map(item => ({
    service_listing_id: item.id,
    timing: item.timing || getDefaultTimingForType(item.type),
    quantity: item.quantity,
    item_price: item.price
  }));

  const subtotal = getCartTotal();
  const discountAmount = appliedPromo ? (subtotal * appliedPromo.discount_percent) / 100 : 0;
  const finalTotal = Math.max(0, subtotal - discountAmount);

  try {
    const payload = {
      place,
      start_date: startDate,
      end_date: endDate,
      promo_code: appliedPromo ? appliedPromo.code : null,
      total_price: finalTotal,
      items
    };

    const res = await apiRequest('/bookings', {
      method: 'POST',
      body: payload
    });

    // Clear cart on success
    clearCart();

    // Show Confirmation Modal
    showConfirmationModal(res.booking);
  } catch (err) {
    showToast(err.message || 'Failed to complete booking transaction.', 'error');
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Complete Booking & Pay (<span id="pay-button-amount">${formatPrice(finalTotal)}</span>)</span>`;
    }
  }
}

function showConfirmationModal(booking) {
  const modal = document.getElementById('booking-confirmed-modal');
  const modalBody = document.getElementById('confirmation-modal-body');
  if (!modal || !modalBody) return;

  const itemsHtml = (booking.items || []).map(item => `
    <div style="display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px dashed var(--border); font-size: 0.9rem;">
      <div>
        <span class="service-pill ${item.service_type || 'hotel'}">${item.service_type}</span>
        <strong>${item.service_name}</strong> (${item.timing}) × ${item.quantity}
      </div>
      <div style="font-weight: 700;">${formatPrice(item.item_price * item.quantity)}</div>
    </div>
  `).join('');

  modalBody.innerHTML = `
    <div style="text-align: center; margin-bottom: 20px;">
      <div style="font-size: 3.5rem; margin-bottom: 10px;">🎉</div>
      <h2 style="font-size: 1.6rem; color: var(--success); margin-bottom: 4px;">Trip Booked Successfully!</h2>
      <p style="color: var(--text-muted);">Booking Reference: <strong style="color: var(--text-main);">#TRIP-${booking.id}</strong></p>
    </div>

    <div style="background: var(--bg-subtle); border-radius: var(--radius-md); padding: 16px; margin-bottom: 20px;">
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.88rem;">
        <span style="color: var(--text-muted);">Destination:</span>
        <strong>📍 ${booking.place}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.88rem;">
        <span style="color: var(--text-muted);">Dates:</span>
        <strong>📅 ${booking.start_date} → ${booking.end_date}</strong>
      </div>
      <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.88rem;">
        <span style="color: var(--text-muted);">Status:</span>
        <span class="status-badge ${booking.status}">${booking.status}</span>
      </div>
      ${booking.promo_code ? `
        <div style="display: flex; justify-content: space-between; margin-bottom: 8px; font-size: 0.88rem; color: var(--success);">
          <span>Promo Code Applied:</span>
          <strong>${booking.promo_code}</strong>
        </div>
      ` : ''}
    </div>

    <h4 style="font-size: 0.95rem; margin-bottom: 10px;">Bundled Trip Items:</h4>
    <div style="margin-bottom: 20px;">
      ${itemsHtml}
    </div>

    <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 14px; border-top: 2px solid var(--border); font-size: 1.25rem; font-weight: 800;">
      <span>Total Paid:</span>
      <span style="color: var(--primary);">${formatPrice(booking.total_price)}</span>
    </div>
  `;

  modal.classList.add('open');
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('checkout-items-list')) {
    initCheckoutPage();
  }

  const applyPromoBtn = document.getElementById('apply-promo-btn');
  if (applyPromoBtn) applyPromoBtn.addEventListener('click', applyPromoCode);

  const completeBtn = document.getElementById('complete-booking-btn');
  if (completeBtn) completeBtn.addEventListener('click', handleCompleteBooking);
});
