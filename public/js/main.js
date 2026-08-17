/**
 * Main Landing Page Logic
 */

let selectedServiceType = 'all';

function initSearchTabs() {
  const tabs = document.querySelectorAll('.type-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', (e) => {
      tabs.forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      selectedServiceType = tab.dataset.type || 'all';
    });
  });

  const searchForm = document.getElementById('hero-search-form');
  if (searchForm) {
    searchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const place = document.getElementById('search-place')?.value || '';
      const startDate = document.getElementById('search-start-date')?.value || '';
      const endDate = document.getElementById('search-end-date')?.value || '';

      const params = new URLSearchParams();
      if (selectedServiceType !== 'all') params.append('type', selectedServiceType);
      if (place.trim()) params.append('place', place.trim());
      if (startDate) params.append('start_date', startDate);
      if (endDate) params.append('end_date', endDate);

      window.location.href = `/services.html?${params.toString()}`;
    });
  }
}

async function loadFeaturedListings() {
  const container = document.getElementById('featured-services-grid');
  if (!container) return;

  try {
    const data = await apiRequest('/services');
    const featured = (data.services || []).slice(0, 6);

    if (featured.length === 0) {
      container.innerHTML = `<p style="grid-column: 1/-1; text-align: center; color: var(--text-muted);">No services available at the moment.</p>`;
      return;
    }

    container.innerHTML = featured.map(service => renderServiceCard(service)).join('');
  } catch (err) {
    console.error('Failed to load featured services:', err);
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

// Destination pill quick navigation
function filterByDestination(dest) {
  window.location.href = `/services.html?place=${encodeURIComponent(dest)}`;
}

document.addEventListener('DOMContentLoaded', () => {
  initSearchTabs();
  loadFeaturedListings();

  // Set default dates in search bar
  const startInput = document.getElementById('search-start-date');
  const endInput = document.getElementById('search-end-date');
  if (startInput && endInput) {
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 5);

    startInput.value = today.toISOString().split('T')[0];
    endInput.value = nextWeek.toISOString().split('T')[0];
  }
});
