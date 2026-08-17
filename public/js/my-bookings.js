/**
 * My Bookings Hub Logic — View, Cancel & Modify Trips
 */

let myBookings = [];
let currentBookingToModify = null;

async function loadMyBookings() {
  const user = getCurrentUser();
  const container = document.getElementById('my-bookings-container');
  const countEl = document.getElementById('my-bookings-count');
  if (!container) return;

  if (!user || !getToken()) {
    container.innerHTML = `
      <div style="text-align: center; padding: 60px 20px; background: #fff; border: 1px solid var(--border); border-radius: var(--radius-lg);">
        <div style="font-size: 3rem; margin-bottom: 12px;">🔒</div>
        <h3>Please sign in to view your bookings</h3>
        <p style="color: var(--text-muted); margin-top: 6px;">Sign in to view all your multi-service travel bookings, modify dates, or download receipts.</p>
        <a href="/login.html?redirect=my-bookings.html" class="btn btn-primary" style="margin-top: 16px;">Sign In Now</a>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div style="text-align: center; padding: 60px 0; color: var(--text-muted);">
      <div style="font-size: 2rem; margin-bottom: 10px;">⏳</div>
      <p>Retrieving your travel itineraries...</p>
    </div>
  `;

  try {
    const data = await apiRequest('/bookings/my');
    myBookings = data.bookings || [];

    if (countEl) countEl.textContent = `${myBookings.length} Trip${myBookings.length === 1 ? '' : 's'} Booked`;

    if (myBookings.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 60px 20px; background: #fff; border: 1px solid var(--border); border-radius: var(--radius-lg);">
          <div style="font-size: 3.5rem; margin-bottom: 14px;">✈️</div>
          <h3>No bookings found yet</h3>
          <p style="color: var(--text-muted); margin-top: 6px;">Start exploring top destinations and bundle hotels, cabs, buses, and tours into your first trip.</p>
          <a href="/services.html" class="btn btn-primary" style="margin-top: 18px;">Browse Services</a>
        </div>
      `;
      return;
    }

    container.innerHTML = myBookings.map(b => renderBookingCard(b)).join('');
  } catch (err) {
    console.error('Error fetching bookings:', err);
    container.innerHTML = `<p style="color: var(--danger); text-align: center;">Failed to load bookings: ${err.message}</p>`;
  }
}

function renderBookingCard(booking) {
  const itemsHtml = (booking.items || []).map(item => `
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: var(--bg-subtle); border-radius: var(--radius-md); margin-bottom: 8px;">
      <div style="display: flex; align-items: center; gap: 12px;">
        <span class="service-pill ${item.service_type || 'hotel'}">${item.service_type}</span>
        <div>
          <div style="font-weight: 700; font-size: 0.95rem;">${item.service_name}</div>
          <div style="font-size: 0.8rem; color: var(--text-muted);">⏰ ${item.timing} • Qty: ${item.quantity}</div>
        </div>
      </div>
      <div style="font-weight: 700; font-size: 0.95rem;">
        ${formatPrice(item.item_price * item.quantity)}
      </div>
    </div>
  `).join('');

  return `
    <div class="checkout-card" style="margin-bottom: 24px; position: relative;">
      <div style="display: flex; align-items: flex-start; justify-content: space-between; flex-wrap: wrap; gap: 12px; margin-bottom: 16px; padding-bottom: 14px; border-bottom: 1px solid var(--border);">
        <div>
          <div style="display: flex; align-items: center; gap: 10px;">
            <h3 style="font-size: 1.25rem;">📍 ${booking.place} Trip</h3>
            <span class="status-badge ${booking.status}">${booking.status}</span>
          </div>
          <div style="font-size: 0.85rem; color: var(--text-muted); margin-top: 4px;">
            Booking ID: <strong>#TRIP-${booking.id}</strong> • Booked on ${new Date(booking.created_at).toLocaleDateString()}
          </div>
        </div>
        <div style="text-align: right;">
          <div style="font-size: 0.75rem; color: var(--text-muted);">Total Amount</div>
          <div style="font-size: 1.35rem; font-weight: 800; color: var(--text-main);">${formatPrice(booking.total_price)}</div>
        </div>
      </div>

      <div style="display: flex; gap: 24px; margin-bottom: 16px; font-size: 0.9rem; color: var(--text-muted);">
        <div>📅 <strong>Travel Dates:</strong> ${booking.start_date} to ${booking.end_date}</div>
        ${booking.promo_code ? `<div>🏷️ <strong>Promo Code:</strong> <span style="color: var(--success); font-weight: 700;">${booking.promo_code}</span></div>` : ''}
      </div>

      <div style="margin-bottom: 18px;">
        <div style="font-size: 0.82rem; font-weight: 700; text-transform: uppercase; color: var(--text-muted); margin-bottom: 8px;">Bundled Services (${booking.items ? booking.items.length : 0})</div>
        ${itemsHtml}
      </div>

      <div style="display: flex; align-items: center; justify-content: flex-end; gap: 10px; border-top: 1px solid var(--border); padding-top: 14px;">
        <button class="btn btn-secondary btn-sm" onclick="printReceipt(${booking.id})">
          📄 View Receipt
        </button>
        ${booking.status !== 'cancelled' ? `
          <button class="btn btn-secondary btn-sm" onclick="openModifyModal(${booking.id})">
            ✏️ Modify Dates
          </button>
          <button class="btn btn-danger btn-sm" onclick="cancelBooking(${booking.id})">
            Cancel Booking
          </button>
        ` : '<span style="font-size: 0.85rem; color: var(--danger); font-weight: 600;">Trip Cancelled</span>'}
      </div>
    </div>
  `;
}

// Cancel Booking
async function cancelBooking(bookingId) {
  if (!confirm(`Are you sure you want to cancel booking #TRIP-${bookingId}? Available units will be restored.`)) {
    return;
  }

  try {
    await apiRequest(`/bookings/${bookingId}`, {
      method: 'DELETE'
    });

    showToast('Booking cancelled successfully.', 'info');
    loadMyBookings();
  } catch (err) {
    showToast(err.message || 'Failed to cancel booking.', 'error');
  }
}

// Modify Booking Modal
function openModifyModal(bookingId) {
  const booking = myBookings.find(b => b.id === bookingId);
  if (!booking) return;

  currentBookingToModify = booking;
  const modal = document.getElementById('modify-booking-modal');
  const placeInput = document.getElementById('modify-place');
  const startInput = document.getElementById('modify-start-date');
  const endInput = document.getElementById('modify-end-date');

  if (placeInput) placeInput.value = booking.place;
  if (startInput) startInput.value = booking.start_date;
  if (endInput) endInput.value = booking.end_date;

  if (modal) modal.classList.add('open');
}

function closeModifyModal() {
  const modal = document.getElementById('modify-booking-modal');
  if (modal) modal.classList.remove('open');
}

async function submitModifyBooking() {
  if (!currentBookingToModify) return;

  const place = document.getElementById('modify-place')?.value;
  const startDate = document.getElementById('modify-start-date')?.value;
  const endDate = document.getElementById('modify-end-date')?.value;

  if (!place || !startDate || !endDate) {
    showToast('All fields are required.', 'error');
    return;
  }

  try {
    await apiRequest(`/bookings/${currentBookingToModify.id}`, {
      method: 'PUT',
      body: {
        place,
        start_date: startDate,
        end_date: endDate
      }
    });

    showToast('Booking updated successfully!', 'success');
    closeModifyModal();
    loadMyBookings();
  } catch (err) {
    showToast(err.message || 'Failed to modify booking.', 'error');
  }
}

function printReceipt(bookingId) {
  const booking = myBookings.find(b => b.id === bookingId);
  if (!booking) return;

  const receiptWindow = window.open('', '_blank');
  receiptWindow.document.write(`
    <html>
      <head>
        <title>Receipt — #TRIP-${booking.id}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, sans-serif; padding: 40px; color: #0f172a; max-width: 700px; margin: 0 auto; }
          .header { border-bottom: 2px solid #0284c7; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; }
          .item { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px dashed #e2e8f0; }
          .total { font-size: 1.3rem; font-weight: bold; margin-top: 20px; text-align: right; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <h1 style="margin:0; font-size: 1.5rem; color:#0284c7;">Voyage Travel Agency</h1>
            <p style="margin:4px 0 0; color:#64748b;">Official Booking Invoice</p>
          </div>
          <div style="text-align: right;">
            <h3 style="margin:0;">#TRIP-${booking.id}</h3>
            <p style="margin:4px 0 0; font-size:0.85rem;">${new Date(booking.created_at).toLocaleDateString()}</p>
          </div>
        </div>
        <p><strong>Destination:</strong> ${booking.place}</p>
        <p><strong>Travel Dates:</strong> ${booking.start_date} to ${booking.end_date}</p>
        <p><strong>Status:</strong> ${booking.status.toUpperCase()}</p>
        <hr style="margin: 20px 0; border: none; border-top: 1px solid #e2e8f0;">
        <h3>Itemized Services:</h3>
        ${(booking.items || []).map(i => `
          <div class="item">
            <span><strong>[${i.service_type.toUpperCase()}]</strong> ${i.service_name} (${i.timing}) × ${i.quantity}</span>
            <span>${formatPrice(i.item_price * i.quantity)}</span>
          </div>
        `).join('')}
        <div class="total">Total Paid: ${formatPrice(booking.total_price)}</div>
        <div style="text-align: center; margin-top: 40px; color: #94a3b8; font-size: 0.85rem;">
          Thank you for traveling with Voyage! Have a safe journey.
        </div>
        <script>window.print();</script>
      </body>
    </html>
  `);
  receiptWindow.document.close();
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('my-bookings-container')) {
    loadMyBookings();
  }

  const closeBtn = document.getElementById('close-modify-modal-btn');
  if (closeBtn) closeBtn.addEventListener('click', closeModifyModal);

  const saveBtn = document.getElementById('save-modify-booking-btn');
  if (saveBtn) saveBtn.addEventListener('click', submitModifyBooking);
});
