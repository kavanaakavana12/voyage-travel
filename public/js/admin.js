/**
 * Admin Portal Management Script
 */

let adminServices = [];
let adminBookings = [];
let editingServiceId = null;

async function checkAdminAccess() {
  const user = getCurrentUser();
  const token = getToken();

  if (!user || !token) {
    showToast('Admin login required.', 'error');
    window.location.href = '/login.html?redirect=admin.html';
    return false;
  }

  if (user.role !== 'admin') {
    document.getElementById('admin-access-denied').style.display = 'block';
    document.getElementById('admin-main-content').style.display = 'none';
    return false;
  }

  document.getElementById('admin-access-denied').style.display = 'none';
  document.getElementById('admin-main-content').style.display = 'block';
  return true;
}

async function loadAdminStats() {
  try {
    const stats = await apiRequest('/admin/stats');
    document.getElementById('stat-total-revenue').textContent = formatPrice(stats.totalRevenue);
    document.getElementById('stat-total-bookings').textContent = stats.totalBookings;
    document.getElementById('stat-active-services').textContent = stats.totalServices;
    document.getElementById('stat-total-users').textContent = stats.totalUsers;
  } catch (err) {
    console.error('Failed to load admin stats:', err);
  }
}

async function loadAdminServices() {
  const tbody = document.getElementById('admin-services-table-body');
  if (!tbody) return;

  try {
    const data = await apiRequest('/admin/services');
    adminServices = data.services || [];

    if (adminServices.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No services in inventory.</td></tr>`;
      return;
    }

    tbody.innerHTML = adminServices.map(s => `
      <tr>
        <td><strong>#${s.id}</strong></td>
        <td><span class="service-pill ${s.type}">${s.type}</span></td>
        <td>
          <div style="font-weight: 700;">${s.name}</div>
          <div style="font-size: 0.78rem; color: var(--text-muted);">${s.description.slice(0, 60)}...</div>
        </td>
        <td>📍 ${s.place}</td>
        <td><strong>${formatPrice(s.price)}</strong></td>
        <td>
          <span style="font-weight: 700; color: ${s.available_units > 0 ? 'var(--success)' : 'var(--danger)'};">
            ${s.available_units} units
          </span>
        </td>
        <td>
          <div style="display: flex; gap: 6px;">
            <button class="btn btn-secondary btn-sm" onclick="openEditServiceModal(${s.id})">Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteService(${s.id})">Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color: var(--danger); text-align: center;">${err.message}</td></tr>`;
  }
}

async function loadAdminBookings() {
  const tbody = document.getElementById('admin-bookings-table-body');
  if (!tbody) return;

  try {
    const data = await apiRequest('/admin/bookings');
    adminBookings = data.bookings || [];

    if (adminBookings.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted);">No bookings recorded.</td></tr>`;
      return;
    }

    tbody.innerHTML = adminBookings.map(b => {
      const itemsCount = b.items ? b.items.length : 0;
      return `
        <tr>
          <td><strong>#TRIP-${b.id}</strong></td>
          <td>
            <div style="font-weight: 700;">${b.user_name}</div>
            <div style="font-size: 0.78rem; color: var(--text-muted);">${b.user_email}</div>
          </td>
          <td>📍 ${b.place}</td>
          <td>${b.start_date} → ${b.end_date}</td>
          <td>
            <span class="service-pill hotel">${itemsCount} service${itemsCount === 1 ? '' : 's'}</span>
          </td>
          <td><strong>${formatPrice(b.total_price)}</strong></td>
          <td><span class="status-badge ${b.status}">${b.status}</span></td>
        </tr>
      `;
    }).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" style="color: var(--danger); text-align: center;">${err.message}</td></tr>`;
  }
}

function openAddServiceModal() {
  editingServiceId = null;
  const modal = document.getElementById('service-form-modal');
  const title = document.getElementById('service-modal-form-title');
  const form = document.getElementById('service-crud-form');

  if (title) title.textContent = 'Add New Service Listing';
  if (form) form.reset();
  if (modal) modal.classList.add('open');
}

function openEditServiceModal(serviceId) {
  const service = adminServices.find(s => s.id === serviceId);
  if (!service) return;

  editingServiceId = serviceId;
  const modal = document.getElementById('service-form-modal');
  const title = document.getElementById('service-modal-form-title');

  if (title) title.textContent = `Edit Service #${service.id}`;

  document.getElementById('service-form-type').value = service.type;
  document.getElementById('service-form-name').value = service.name;
  document.getElementById('service-form-place').value = service.place;
  document.getElementById('service-form-price').value = service.price;
  document.getElementById('service-form-units').value = service.available_units;
  document.getElementById('service-form-desc').value = service.description;
  document.getElementById('service-form-img-url').value = service.image_url || '';

  if (modal) modal.classList.add('open');
}

function closeServiceFormModal() {
  const modal = document.getElementById('service-form-modal');
  if (modal) modal.classList.remove('open');
}

async function handleServiceFormSubmit(e) {
  e.preventDefault();

  const type = document.getElementById('service-form-type').value;
  const name = document.getElementById('service-form-name').value;
  const place = document.getElementById('service-form-place').value;
  const price = document.getElementById('service-form-price').value;
  const available_units = document.getElementById('service-form-units').value;
  const description = document.getElementById('service-form-desc').value;
  let image_url = document.getElementById('service-form-img-url').value;

  // Check if file upload was selected
  const imageFileInput = document.getElementById('service-form-file');
  if (imageFileInput && imageFileInput.files.length > 0) {
    try {
      const formData = new FormData();
      formData.append('image', imageFileInput.files[0]);
      const uploadRes = await apiRequest('/upload/service-image', {
        method: 'POST',
        body: formData
      });
      image_url = uploadRes.imageUrl;
    } catch (uploadErr) {
      showToast('Image upload failed: ' + uploadErr.message, 'error');
      return;
    }
  }

  const payload = {
    type,
    name,
    place,
    price: Number(price),
    available_units: parseInt(available_units, 10),
    description,
    image_url
  };

  try {
    if (editingServiceId) {
      await apiRequest(`/admin/services/${editingServiceId}`, {
        method: 'PUT',
        body: payload
      });
      showToast('Service listing updated successfully.', 'success');
    } else {
      await apiRequest('/admin/services', {
        method: 'POST',
        body: payload
      });
      showToast('New service listing created!', 'success');
    }

    closeServiceFormModal();
    loadAdminServices();
    loadAdminStats();
  } catch (err) {
    showToast(err.message || 'Failed to save service.', 'error');
  }
}

async function deleteService(serviceId) {
  if (!confirm(`Are you sure you want to delete service listing #${serviceId}?`)) {
    return;
  }

  try {
    await apiRequest(`/admin/services/${serviceId}`, {
      method: 'DELETE'
    });
    showToast('Service listing deleted.', 'info');
    loadAdminServices();
    loadAdminStats();
  } catch (err) {
    showToast(err.message || 'Failed to delete service.', 'error');
  }
}

function switchAdminTab(tab) {
  const servicesSec = document.getElementById('admin-services-section');
  const bookingsSec = document.getElementById('admin-bookings-section');
  const tabServices = document.getElementById('admin-tab-services');
  const tabBookings = document.getElementById('admin-tab-bookings');

  if (tab === 'services') {
    servicesSec.style.display = 'block';
    bookingsSec.style.display = 'none';
    tabServices.classList.add('active');
    tabBookings.classList.remove('active');
    loadAdminServices();
  } else {
    servicesSec.style.display = 'none';
    bookingsSec.style.display = 'block';
    tabServices.classList.remove('active');
    tabBookings.classList.add('active');
    loadAdminBookings();
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  if (document.getElementById('admin-main-content')) {
    const hasAccess = await checkAdminAccess();
    if (hasAccess) {
      loadAdminStats();
      loadAdminServices();
    }
  }

  const form = document.getElementById('service-crud-form');
  if (form) form.addEventListener('submit', handleServiceFormSubmit);

  const closeBtn = document.getElementById('close-service-crud-modal');
  if (closeBtn) closeBtn.addEventListener('click', closeServiceFormModal);
});
