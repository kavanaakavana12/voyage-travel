/**
 * Services Catalog & Detail Modal Logic
 */

let allServices = [];
let currentServiceModal = null;

async function loadServices() {
  const container = document.getElementById('services-grid-container');
  const countEl = document.getElementById('results-count-label');
  if (!container) return;

  container.innerHTML = `
    <div style="grid-column: 1/-1; text-align: center; padding: 60px 0; color: var(--text-muted);">
      <div style="font-size: 2rem; margin-bottom: 10px;">⏳</div>
      <p>Discovering available travel services...</p>
    </div>
  `;

  // Read URL query params
  const urlParams = new URLSearchParams(window.location.search);
  const placeParam = urlParams.get('place') || '';
  const typeParam = urlParams.get('type') || '';
  const searchParam = urlParams.get('search') || '';

  // Pre-fill filter inputs if present
  const placeFilter = document.getElementById('filter-place');
  const typeFilter = document.getElementById('filter-type');
  const searchFilter = document.getElementById('filter-search');

  if (placeFilter && placeParam) placeFilter.value = placeParam;
  if (typeFilter && typeParam) typeFilter.value = typeParam;
  if (searchFilter && searchParam) searchFilter.value = searchParam;

  try {
    const data = await apiRequest(`/services?${urlParams.toString()}`);
    allServices = data.services || [];

    if (countEl) countEl.textContent = `Showing ${allServices.length} available service${allServices.length === 1 ? '' : 's'}`;

    if (allServices.length === 0) {
      container.innerHTML = `
        <div style="grid-column: 1/-1; text-align: center; padding: 60px 0; background: #fff; border: 1px solid var(--border); border-radius: var(--radius-lg);">
          <div style="font-size: 3rem; margin-bottom: 12px;">🔍</div>
          <h3>No matching services found</h3>
          <p style="color: var(--text-muted); margin-top: 6px;">Try adjusting your filters or destination keywords.</p>
          <button class="btn btn-secondary btn-sm" onclick="resetFilters()" style="margin-top: 16px;">Clear All Filters</button>
        </div>
      `;
      return;
    }

    container.innerHTML = allServices.map(service => renderServiceCard(service)).join('');
  } catch (err) {
    console.error('Error fetching services:', err);
    container.innerHTML = `<p style="grid-column: 1/-1; color: var(--danger); text-align: center;">Failed to load services.</p>`;
  }
}

function renderServiceCard(service) {
  const defaultImg = 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1000&q=80';
  const imgUrl = service.image_url || defaultImg;
  const ratingText = service.avg_rating > 0 ? `★ ${service.avg_rating} (${service.review_count})` : '★ New';

  const priceUnitLabel = {
    hotel: '/ night',
    cab: '/ trip',
    car: '/ day',
    bus: '/ seat',
    van: '/ day tour'
  }[service.type] || '/ unit';

  return `
    <div class="service-card">
      <div class="service-card-img-wrap">
        <img src="${imgUrl}" alt="${service.name}" class="service-card-img" onerror="this.src='${defaultImg}'">
        <div class="card-top-badges">
          <span class="service-pill ${service.type}">${service.type}</span>
        </div>
        <div class="card-rating-badge">${ratingText}</div>
      </div>
      <div class="service-card-body">
        <div class="card-location">📍 ${service.place}</div>
        <h3 class="card-title">${service.name}</h3>
        <p class="card-desc">${service.description}</p>
        <div class="card-meta-row">
          <div class="card-price-wrap">
            <span class="card-price-label">Price from</span>
            <span class="card-price-val">${formatPrice(service.price)} <small style="font-size: 0.75rem; font-weight: normal; color: var(--text-muted);">${priceUnitLabel}</small></span>
          </div>
          <div class="card-units-left">${service.available_units > 0 ? `${service.available_units} left` : '<span style="color:var(--danger)">Sold Out</span>'}</div>
        </div>
        <div class="card-actions-row">
          <button class="btn btn-secondary btn-sm" onclick="viewServiceModal(${service.id})">
            Details
          </button>
          <button class="btn btn-primary btn-sm" onclick='quickAddToCart(${JSON.stringify(service).replace(/'/g, "&apos;")})' ${service.available_units <= 0 ? 'disabled' : ''}>
            + Add to Trip
          </button>
        </div>
      </div>
    </div>
  `;
}

function quickAddToCart(service) {
  addToCart(service, 1);
}

function applyFilters() {
  const place = document.getElementById('filter-place')?.value || '';
  const type = document.getElementById('filter-type')?.value || '';
  const maxPrice = document.getElementById('filter-max-price')?.value || '';
  const search = document.getElementById('filter-search')?.value || '';

  const params = new URLSearchParams();
  if (place && place !== 'all') params.append('place', place);
  if (type && type !== 'all') params.append('type', type);
  if (maxPrice) params.append('max_price', maxPrice);
  if (search.trim()) params.append('search', search.trim());

  window.history.replaceState({}, '', `${window.location.pathname}?${params.toString()}`);
  loadServices();
}

function resetFilters() {
  const form = document.getElementById('services-filter-form');
  if (form) form.reset();
  window.history.replaceState({}, '', window.location.pathname);
  loadServices();
}

// Service Details & Reviews Modal
async function viewServiceModal(serviceId) {
  const modal = document.getElementById('service-detail-modal');
  const modalBody = document.getElementById('service-modal-body');
  if (!modal || !modalBody) return;

  modalBody.innerHTML = `<div style="text-align: center; padding: 40px;"><p>Loading details & traveler reviews...</p></div>`;
  modal.classList.add('open');

  try {
    const data = await apiRequest(`/services/${serviceId}`);
    currentServiceModal = data.service;
    const reviews = data.reviews || [];

    const defaultImg = 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1000&q=80';
    const imgUrl = currentServiceModal.image_url || defaultImg;

    modalBody.innerHTML = `
      <div style="display: flex; flex-direction: column; gap: 20px;">
        <div style="position: relative; height: 260px; border-radius: var(--radius-md); overflow: hidden;">
          <img src="${imgUrl}" alt="${currentServiceModal.name}" style="width: 100%; height: 100%; object-fit: cover;">
          <div style="position: absolute; top: 12px; left: 12px;">
            <span class="service-pill ${currentServiceModal.type}">${currentServiceModal.type}</span>
          </div>
        </div>

        <div>
          <div style="font-size: 0.88rem; font-weight: 600; color: var(--primary); margin-bottom: 4px;">📍 ${currentServiceModal.place}</div>
          <h2 style="font-size: 1.5rem; margin-bottom: 8px;">${currentServiceModal.name}</h2>
          <p style="color: var(--text-muted); font-size: 0.95rem; line-height: 1.6;">${currentServiceModal.description}</p>
        </div>

        <div style="display: flex; align-items: center; justify-content: space-between; background: var(--bg-subtle); padding: 14px 18px; border-radius: var(--radius-md);">
          <div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">Pricing rate</div>
            <div style="font-size: 1.4rem; font-weight: 800; color: var(--text-main);">${formatPrice(currentServiceModal.price)}</div>
          </div>
          <div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">Availability</div>
            <div style="font-weight: 700; color: ${currentServiceModal.available_units > 0 ? 'var(--success)' : 'var(--danger)'};">
              ${currentServiceModal.available_units > 0 ? `${currentServiceModal.available_units} units left` : 'Fully Booked'}
            </div>
          </div>
          <div>
            <button class="btn btn-primary" onclick='addToCartAndCloseModal()' ${currentServiceModal.available_units <= 0 ? 'disabled' : ''}>
              + Add to Trip Cart
            </button>
          </div>
        </div>

        <!-- Reviews Section -->
        <div style="border-top: 1px solid var(--border); padding-top: 20px;">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 16px;">
            <h3 style="font-size: 1.15rem;">Customer Reviews & Ratings (${reviews.length})</h3>
            <div style="font-weight: 700; color: var(--accent);">★ ${currentServiceModal.avg_rating} / 5.0</div>
          </div>

          <!-- Add Review Form -->
          <div style="background: #ffffff; border: 1px solid var(--border); border-radius: var(--radius-md); padding: 16px; margin-bottom: 20px;">
            <h4 style="font-size: 0.95rem; margin-bottom: 10px;">Leave your review</h4>
            <div style="display: flex; gap: 12px; align-items: center; margin-bottom: 10px;">
              <label style="font-size: 0.85rem; font-weight: 600;">Rating:</label>
              <select id="review-rating-select" class="form-select" style="width: auto; padding: 4px 10px;">
                <option value="5">★★★★★ (5 - Excellent)</option>
                <option value="4">★★★★☆ (4 - Very Good)</option>
                <option value="3">★★★☆☆ (3 - Average)</option>
                <option value="2">★★☆☆☆ (2 - Poor)</option>
                <option value="1">★☆☆☆☆ (1 - Terrible)</option>
              </select>
            </div>
            <textarea id="review-comment-input" class="form-textarea" rows="2" placeholder="Share your experience with this service..."></textarea>
            <button class="btn btn-secondary btn-sm" onclick="submitServiceReview(${serviceId})" style="margin-top: 10px;">
              Post Review
            </button>
          </div>

          <!-- Existing Reviews List -->
          <div style="display: flex; flex-direction: column; gap: 12px; max-height: 240px; overflow-y: auto;">
            ${reviews.length === 0 ? '<p style="color: var(--text-muted); font-size: 0.9rem;">No reviews yet. Be the first to leave feedback!</p>' : ''}
            ${reviews.map(r => `
              <div style="background: var(--bg-subtle); padding: 12px; border-radius: var(--radius-sm); border: 1px solid var(--border);">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                  <div style="display: flex; align-items: center; gap: 8px;">
                    <img src="${r.profile_image_url || 'https://ui-avatars.com/api/?name=' + encodeURIComponent(r.user_name)}" alt="${escapeHtml(r.user_name)}" style="width: 24px; height: 24px; border-radius: 50%;">
                    <span style="font-weight: 700; font-size: 0.88rem;">${escapeHtml(r.user_name)}</span>
                  </div>
                  <span style="color: var(--accent); font-weight: 700; font-size: 0.85rem;">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                </div>
                <div style="font-size: 0.88rem; color: var(--text-main); word-break: break-word;">${escapeHtml(r.comment)}</div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    modalBody.innerHTML = `<p style="color: var(--danger); text-align: center;">${err.message}</p>`;
  }
}

function addToCartAndCloseModal() {
  if (currentServiceModal) {
    addToCart(currentServiceModal, 1);
    closeServiceModal();
  }
}

function closeServiceModal() {
  const modal = document.getElementById('service-detail-modal');
  if (modal) modal.classList.remove('open');
}

async function submitServiceReview(serviceId) {
  const user = getCurrentUser();
  if (!user || !getToken()) {
    showToast('Please sign in to post a review.', 'error');
    setTimeout(() => window.location.href = '/login.html', 1000);
    return;
  }

  const rating = document.getElementById('review-rating-select')?.value || 5;
  const comment = document.getElementById('review-comment-input')?.value || '';

  if (!comment.trim()) {
    showToast('Please write a review comment before submitting.', 'error');
    return;
  }

  try {
    await apiRequest(`/services/${serviceId}/reviews`, {
      method: 'POST',
      body: { rating, comment }
    });

    showToast('Review submitted successfully!', 'success');
    viewServiceModal(serviceId); // Refresh modal view
  } catch (err) {
    showToast(err.message || 'Failed to submit review.', 'error');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (document.getElementById('services-grid-container')) {
    loadServices();
  }

  const filterForm = document.getElementById('services-filter-form');
  if (filterForm) {
    filterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      applyFilters();
    });
  }

  const closeBtn = document.getElementById('close-service-modal-btn');
  if (closeBtn) closeBtn.addEventListener('click', closeServiceModal);
});
