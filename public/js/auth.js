/**
 * Authentication & User Session Management
 */

function updateNavbarAuth() {
  const authContainer = document.getElementById('nav-auth-slot');
  const adminNavLink = document.getElementById('nav-admin-link');
  if (!authContainer) return;

  const user = getCurrentUser();
  const token = getToken();

  if (user && token) {
    if (adminNavLink) {
      adminNavLink.style.display = user.role === 'admin' ? 'flex' : 'none';
    }

    const defaultAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=0284c7&color=fff`;
    const avatarUrl = user.profile_image_url || defaultAvatar;

    authContainer.innerHTML = `
      <div style="display: flex; align-items: center; gap: 12px;">
        <a href="/login.html" class="user-menu-pill" title="View Profile">
          <img src="${avatarUrl}" alt="${user.name}" class="user-avatar-img" onerror="this.src='${defaultAvatar}'">
          <span class="user-menu-name">${user.name.split(' ')[0]}</span>
          ${user.role === 'admin' ? '<span class="logo-tag" style="background:#fee2e2; color:#991b1b; font-size:0.65rem;">Admin</span>' : ''}
        </a>
        <button class="btn btn-secondary btn-sm" onclick="handleLogout()" style="padding: 6px 10px;" title="Sign out">
          Sign Out
        </button>
      </div>
    `;
  } else {
    if (adminNavLink) adminNavLink.style.display = 'none';
    authContainer.innerHTML = `
      <a href="/login.html" class="btn btn-primary btn-sm">
        <span>Sign In / Register</span>
      </a>
    `;
  }
}

function handleLogout() {
  removeToken();
  showToast('You have been logged out.', 'info');
  setTimeout(() => {
    window.location.href = '/index.html';
  }, 400);
}

// Attach listener on DOM load
document.addEventListener('DOMContentLoaded', () => {
  updateNavbarAuth();
});
