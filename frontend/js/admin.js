/**
 * Campus Lost & Found Portal - Admin Dashboard Controller
 */

import { api, authStorage } from './api.js';
import { formatDate, escapeHtml, showToast } from './common.js';

let currentTab = 'claims';
let claimsFilter = 'all';
let itemsFilter = 'all';

async function initAdminPage() {
  setupAuthHandlers();
  checkAuthentication();
}

function checkAuthentication() {
  const token = authStorage.getToken();
  const loginSection = document.getElementById('admin-login-section');
  const dashboardSection = document.getElementById('admin-dashboard-section');

  if (!token) {
    if (loginSection) loginSection.style.display = 'block';
    if (dashboardSection) dashboardSection.style.display = 'none';
  } else {
    if (loginSection) loginSection.style.display = 'none';
    if (dashboardSection) dashboardSection.style.display = 'block';
    renderAdminProfile();
    loadDashboard();
  }
}

function renderAdminProfile() {
  const user = authStorage.getUser();
  const userNameElem = document.getElementById('admin-user-name');
  if (userNameElem && user) {
    userNameElem.textContent = user.full_name || user.username;
  }
}

function setupAuthHandlers() {
  const loginForm = document.getElementById('admin-login-form');
  const logoutBtn = document.getElementById('admin-logout-btn');

  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const usernameInput = document.getElementById('admin-username');
      const passwordInput = document.getElementById('admin-password');
      const submitBtn = loginForm.querySelector('button[type="submit"]');

      const username = usernameInput.value.trim();
      const password = passwordInput.value;

      if (!username || !password) {
        showToast('Please enter both username and password.', 'error');
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = 'Verifying...';

      try {
        await api.adminLogin(username, password);
        showToast('Login successful! Welcome to Admin Portal.', 'success', 3000);
        checkAuthentication();
      } catch (err) {
        showToast(err.message || 'Invalid credentials.', 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Sign In to Admin Portal';
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      authStorage.clearToken();
      showToast('Logged out of Admin Portal.', 'info');
      checkAuthentication();
    });
  }

  // Admin tabs
  const tabButtons = document.querySelectorAll('.admin-tab');
  tabButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      tabButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentTab = btn.getAttribute('data-tab');

      document.querySelectorAll('.admin-tab-pane').forEach(pane => {
        pane.style.display = 'none';
      });

      const activePane = document.getElementById(`tab-${currentTab}`);
      if (activePane) activePane.style.display = 'block';

      if (currentTab === 'claims') loadClaims();
      if (currentTab === 'items') loadItemsManagement();
    });
  });

  // Claims filter buttons
  const claimFilterSelect = document.getElementById('admin-claims-filter');
  if (claimFilterSelect) {
    claimFilterSelect.addEventListener('change', (e) => {
      claimsFilter = e.target.value;
      loadClaims();
    });
  }
}

async function loadDashboard() {
  await loadStats();
  if (currentTab === 'claims') {
    await loadClaims();
  } else {
    await loadItemsManagement();
  }
}

async function loadStats() {
  try {
    const stats = await api.getAdminStats();
    document.getElementById('stat-total-items').textContent = stats.total_items;
    document.getElementById('stat-lost-items').textContent = stats.lost_count;
    document.getElementById('stat-found-items').textContent = stats.found_count;
    document.getElementById('stat-returned-items').textContent = stats.returned_count;
    document.getElementById('stat-pending-claims').textContent = stats.pending_claims_count;
  } catch (err) {
    if (err.message.includes('401') || err.message.includes('expired')) {
      authStorage.clearToken();
      checkAuthentication();
    }
  }
}

async function loadClaims() {
  const tableBody = document.getElementById('claims-table-body');
  if (!tableBody) return;

  tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem;">Loading claims data...</td></tr>`;

  try {
    const claims = await api.getAdminClaims({ statusFilter: claimsFilter });

    if (!claims || claims.length === 0) {
      tableBody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 3rem; color: var(--text-muted);">
            No claims found matching current filter.
          </td>
        </tr>
      `;
      return;
    }

    tableBody.innerHTML = claims.map(c => {
      let statusBadge = 'badge-pending';
      if (c.status === 'approved') statusBadge = 'badge-approved';
      if (c.status === 'rejected') statusBadge = 'badge-rejected';

      const itemTitle = c.item ? c.item.title : `Item #${c.item_id}`;
      const itemType = c.item ? c.item.type : 'item';

      return `
        <tr>
          <td>
            <strong>#${c.id}</strong>
          </td>
          <td>
            <a href="item-detail.html?id=${c.item_id}" target="_blank" style="color: #a5b4fc; text-decoration: underline; font-weight: 600;">
              ${escapeHtml(itemTitle)}
            </a>
            <div style="font-size: 0.78rem; color: var(--text-dim); text-transform: capitalize;">${itemType} item</div>
          </td>
          <td>
            <div style="font-weight: 600;">${escapeHtml(c.claimer_name)}</div>
            <div style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(c.claimer_contact)}</div>
          </td>
          <td style="max-width: 280px;">
            <div style="font-size: 0.85rem; line-height: 1.4; color: var(--text-main); background: rgba(0,0,0,0.2); padding: 0.6rem; border-radius: var(--radius-sm); border: 1px solid var(--border-glass);">
              "${escapeHtml(c.proof)}"
            </div>
            ${c.admin_notes ? `<div style="font-size: 0.78rem; color: #a5b4fc; margin-top: 4px;">Staff Note: ${escapeHtml(c.admin_notes)}</div>` : ''}
          </td>
          <td>
            <span class="badge ${statusBadge}">${c.status}</span>
          </td>
          <td>
            <div class="table-actions">
              ${c.status === 'pending' ? `
                <button class="btn btn-success btn-sm" onclick="window.approveClaim(${c.id}, true)" title="Approve claim and mark item as returned to owner">
                  ✓ Approve & Return
                </button>
                <button class="btn btn-primary btn-sm" onclick="window.approveClaim(${c.id}, false)" title="Approve claim and keep item claimed">
                  Approve
                </button>
                <button class="btn btn-danger btn-sm" onclick="window.rejectClaim(${c.id})" title="Reject this claim">
                  ✕ Reject
                </button>
              ` : `
                <span style="font-size: 0.8rem; color: var(--text-dim);">Processed</span>
              `}
            </div>
          </td>
        </tr>
      `;
    }).join('');

  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--danger); padding: 2rem;">Error: ${escapeHtml(err.message)}</td></tr>`;
  }
}

// Window actions for claim moderation
window.approveClaim = async (claimId, markReturned) => {
  const notes = prompt('Enter optional verification notes for the record (e.g., "Student ID inspected"):') || '';
  try {
    await api.updateClaimStatus(claimId, {
      status: 'approved',
      adminNotes: notes,
      markItemReturned: markReturned
    });
    showToast(`Claim #${claimId} approved! ${markReturned ? 'Item marked returned.' : ''}`, 'success');
    loadDashboard();
  } catch (err) {
    showToast(err.message || 'Failed to update claim.', 'error');
  }
};

window.rejectClaim = async (claimId) => {
  const reason = prompt('Enter reason for rejection (optional):') || 'Ownership details did not match.';
  if (!confirm(`Are you sure you want to reject Claim #${claimId}?`)) return;

  try {
    await api.updateClaimStatus(claimId, {
      status: 'rejected',
      adminNotes: reason,
      markItemReturned: false
    });
    showToast(`Claim #${claimId} marked rejected.`, 'info');
    loadDashboard();
  } catch (err) {
    showToast(err.message || 'Failed to reject claim.', 'error');
  }
};

// Item inventory management
async function loadItemsManagement() {
  const tableBody = document.getElementById('items-mgmt-table-body');
  if (!tableBody) return;

  tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem;">Loading inventory...</td></tr>`;

  try {
    const data = await api.getItems({ limit: 100 });
    const items = data.items;

    if (!items || items.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; padding: 2rem;">No items in database.</td></tr>`;
      return;
    }

    tableBody.innerHTML = items.map(item => {
      let statusBadge = 'badge-active';
      if (item.status === 'claimed') statusBadge = 'badge-claimed';
      if (item.status === 'returned') statusBadge = 'badge-returned';

      return `
        <tr>
          <td>#${item.id}</td>
          <td>
            <a href="item-detail.html?id=${item.id}" target="_blank" style="color: #a5b4fc; font-weight: 600;">
              ${escapeHtml(item.title)}
            </a>
            <div style="font-size: 0.78rem; color: var(--text-dim);">${escapeHtml(item.category)} • ${escapeHtml(item.location)}</div>
          </td>
          <td>
            <span class="badge ${item.type === 'lost' ? 'badge-lost' : 'badge-found'}">${item.type}</span>
          </td>
          <td>
            <span class="badge ${statusBadge}">${item.status}</span>
          </td>
          <td>
            ${formatDate(item.date)}
          </td>
          <td>
            <div class="table-actions">
              ${item.status !== 'returned' ? `
                <button class="btn btn-secondary btn-sm" onclick="window.setItemStatus(${item.id}, 'returned')">
                  Mark Returned
                </button>
              ` : `
                <button class="btn btn-outline btn-sm" onclick="window.setItemStatus(${item.id}, 'active')">
                  Re-activate
                </button>
              `}
              <button class="btn btn-danger btn-sm" onclick="window.deleteItemModal(${item.id}, '${escapeHtml(item.title).replace(/'/g, "\\'")}')">
                Delete
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--danger); padding: 2rem;">Error: ${escapeHtml(err.message)}</td></tr>`;
  }
}

window.setItemStatus = async (itemId, newStatus) => {
  try {
    await api.updateItemStatus(itemId, newStatus);
    showToast(`Item #${itemId} updated to '${newStatus}'`, 'success');
    loadDashboard();
  } catch (err) {
    showToast(err.message || 'Status update failed', 'error');
  }
};

window.deleteItemModal = async (itemId, title) => {
  if (!confirm(`Are you sure you want to permanently delete item #${itemId} ("${title}") and all its claims?`)) return;

  try {
    await api.deleteItem(itemId);
    showToast(`Item #${itemId} deleted permanently`, 'info');
    loadDashboard();
  } catch (err) {
    showToast(err.message || 'Delete operation failed', 'error');
  }
};

document.addEventListener('DOMContentLoaded', initAdminPage);
