/**
 * Campus Lost & Found Portal - API Client
 */

const API_BASE = window.location.origin.includes('http') 
  ? `${window.location.origin}/api` 
  : 'http://127.0.0.1:8000/api';

const TOKEN_KEY = 'campus_lf_admin_token';
const ADMIN_USER_KEY = 'campus_lf_admin_user';

export const authStorage = {
  getToken: () => localStorage.getItem(TOKEN_KEY),
  setToken: (token) => localStorage.setItem(TOKEN_KEY, token),
  clearToken: () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
  },
  getUser: () => {
    const raw = localStorage.getItem(ADMIN_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  },
  setUser: (user) => localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(user))
};

async function request(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    'Accept': 'application/json',
    ...(options.headers || {})
  };

  const token = authStorage.getToken();
  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (options.body && !(options.body instanceof FormData) && typeof options.body === 'object') {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(options.body);
  }

  try {
    const response = await fetch(url, { ...options, headers });
    if (!response.ok) {
      let errorMsg = `Request failed (${response.status})`;
      try {
        const errorData = await response.json();
        if (errorData.detail) {
          if (Array.isArray(errorData.detail)) {
            errorMsg = errorData.detail.map(d => d.msg || d).join(', ');
          } else {
            errorMsg = errorData.detail;
          }
        }
      } catch (e) {
        // use fallback status
      }
      throw new Error(errorMsg);
    }
    return await response.json();
  } catch (err) {
    console.error(`API Error on ${endpoint}:`, err);
    throw err;
  }
}

// Items API
export const api = {
  // Public Item APIs
  async getItems({ type, category, location, status, q, page = 1, limit = 12 } = {}) {
    const params = new URLSearchParams();
    if (type) params.append('type', type);
    if (category) params.append('category', category);
    if (location) params.append('location', location);
    if (status && status !== 'all') params.append('status', status);
    if (q) params.append('q', q);
    params.append('page', page);
    params.append('limit', limit);

    return request(`/items?${params.toString()}`);
  },

  async getItemById(id) {
    return request(`/items/${id}`);
  },

  async createItem(itemData) {
    return request('/items', {
      method: 'POST',
      body: itemData
    });
  },

  async uploadImage(file) {
    const formData = new FormData();
    formData.append('file', file);
    return request('/items/upload-image', {
      method: 'POST',
      body: formData
    });
  },

  async getCategories() {
    return request('/items/meta/categories');
  },

  async getLocations() {
    return request('/items/meta/locations');
  },

  // Claims API
  async submitClaim({ itemId, claimerName, claimerContact, proof }) {
    return request('/claims', {
      method: 'POST',
      body: {
        item_id: Number(itemId),
        claimer_name: claimerName,
        claimer_contact: claimerContact,
        proof: proof
      }
    });
  },

  async getItemClaimStatus(itemId) {
    return request(`/claims/item/${itemId}/status`);
  },

  // Admin APIs
  async adminLogin(username, password) {
    const data = await request('/admin/login', {
      method: 'POST',
      body: { username, password }
    });
    if (data.access_token) {
      authStorage.setToken(data.access_token);
      authStorage.setUser(data.user);
    }
    return data;
  },

  async getAdminMe() {
    return request('/admin/me');
  },

  async getAdminClaims({ statusFilter = 'all', itemId = null } = {}) {
    const params = new URLSearchParams();
    if (statusFilter && statusFilter !== 'all') params.append('status_filter', statusFilter);
    if (itemId) params.append('item_id', itemId);
    return request(`/admin/claims?${params.toString()}`);
  },

  async updateClaimStatus(claimId, { status, adminNotes = null, markItemReturned = false }) {
    return request(`/admin/claims/${claimId}`, {
      method: 'PATCH',
      body: {
        status,
        admin_notes: adminNotes,
        mark_item_returned: markItemReturned
      }
    });
  },

  async updateItemStatus(itemId, newStatus) {
    return request(`/admin/items/${itemId}/status?status_val=${encodeURIComponent(newStatus)}`, {
      method: 'PATCH'
    });
  },

  async deleteItem(itemId) {
    return request(`/admin/items/${itemId}`, {
      method: 'DELETE'
    });
  },

  async getAdminStats() {
    return request('/admin/stats');
  }
};
