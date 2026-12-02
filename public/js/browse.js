/**
 * Campus Lost & Found Portal - Browse Page Controller
 */

import { api } from './api.js';
import { formatDate, escapeHtml, getItemPlaceholderSvg, showToast } from './common.js';

const state = {
  type: null,
  category: '',
  location: '',
  status: 'all',
  q: '',
  page: 1,
  limit: 12,
  totalPages: 1,
  totalItems: 0
};

let debounceTimer = null;

async function initBrowsePage() {
  setupFilterListeners();
  await loadMetadataOptions();
  await loadHeroCounters();
  await fetchAndRenderItems();
}

async function loadMetadataOptions() {
  try {
    const [categories, locations] = await Promise.all([
      api.getCategories(),
      api.getLocations()
    ]);

    const catSelect = document.getElementById('category-filter');
    if (catSelect && categories) {
      categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat;
        opt.textContent = cat;
        catSelect.appendChild(opt);
      });
    }

    const locSelect = document.getElementById('location-filter');
    if (locSelect && locations) {
      locations.forEach(loc => {
        const opt = document.createElement('option');
        opt.value = loc;
        opt.textContent = loc;
        locSelect.appendChild(opt);
      });
    }
  } catch (err) {
    console.warn('Failed to load filter metadata:', err);
  }
}

async function loadHeroCounters() {
  try {
    const [allRes, lostRes, foundRes, retRes] = await Promise.all([
      api.getItems({ limit: 1 }),
      api.getItems({ type: 'lost', limit: 1 }),
      api.getItems({ type: 'found', limit: 1 }),
      api.getItems({ status: 'returned', limit: 1 })
    ]);

    const statAll = document.getElementById('stat-total');
    const statLost = document.getElementById('stat-lost');
    const statFound = document.getElementById('stat-found');
    const statReturned = document.getElementById('stat-returned');

    if (statAll) statAll.textContent = allRes.total || 0;
    if (statLost) statLost.textContent = lostRes.total || 0;
    if (statFound) statFound.textContent = foundRes.total || 0;
    if (statReturned) statReturned.textContent = retRes.total || 0;
  } catch (err) {
    console.warn('Could not populate hero stats:', err);
  }
}

function setupFilterListeners() {
  // Search input with debounce
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        state.q = e.target.value.trim();
        state.page = 1;
        fetchAndRenderItems();
      }, 320);
    });
  }

  // Type pills
  const typePills = document.querySelectorAll('.type-pill');
  typePills.forEach(pill => {
    pill.addEventListener('click', () => {
      typePills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const val = pill.getAttribute('data-type');
      state.type = val === 'all' ? null : val;
      state.page = 1;
      fetchAndRenderItems();
    });
  });

  // Category filter
  const catFilter = document.getElementById('category-filter');
  if (catFilter) {
    catFilter.addEventListener('change', (e) => {
      state.category = e.target.value;
      state.page = 1;
      fetchAndRenderItems();
    });
  }

  // Location filter
  const locFilter = document.getElementById('location-filter');
  if (locFilter) {
    locFilter.addEventListener('change', (e) => {
      state.location = e.target.value;
      state.page = 1;
      fetchAndRenderItems();
    });
  }

  // Status filter
  const statusFilter = document.getElementById('status-filter');
  if (statusFilter) {
    statusFilter.addEventListener('change', (e) => {
      state.status = e.target.value;
      state.page = 1;
      fetchAndRenderItems();
    });
  }

  // Reset button
  const resetBtn = document.getElementById('reset-filters-btn');
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (searchInput) searchInput.value = '';
      if (catFilter) catFilter.value = '';
      if (locFilter) locFilter.value = '';
      if (statusFilter) statusFilter.value = 'all';
      
      typePills.forEach(p => p.classList.remove('active'));
      const allPill = document.querySelector('.type-pill[data-type="all"]');
      if (allPill) allPill.classList.add('active');

      state.type = null;
      state.category = '';
      state.location = '';
      state.status = 'all';
      state.q = '';
      state.page = 1;

      fetchAndRenderItems();
      showToast('Filters reset', 'info', 2000);
    });
  }
}

async function fetchAndRenderItems() {
  const gridContainer = document.getElementById('items-grid');
  const countDisplay = document.getElementById('results-count');
  const paginationContainer = document.getElementById('pagination-container');

  if (!gridContainer) return;

  // Render skeleton loading state
  gridContainer.innerHTML = Array(6).fill(0).map(() => `
    <div class="item-card" style="opacity: 0.6; min-height: 380px;">
      <div class="item-card-media" style="background: rgba(255,255,255,0.03);"></div>
      <div class="item-card-body">
        <div style="height: 14px; width: 35%; background: rgba(255,255,255,0.05); margin-bottom: 8px; border-radius: 4px;"></div>
        <div style="height: 22px; width: 80%; background: rgba(255,255,255,0.05); margin-bottom: 12px; border-radius: 4px;"></div>
        <div style="height: 14px; width: 100%; background: rgba(255,255,255,0.03); margin-bottom: 6px; border-radius: 4px;"></div>
        <div style="height: 14px; width: 70%; background: rgba(255,255,255,0.03); margin-bottom: 16px; border-radius: 4px;"></div>
      </div>
    </div>
  `).join('');

  try {
    const data = await api.getItems({
      type: state.type,
      category: state.category,
      location: state.location,
      status: state.status,
      q: state.q,
      page: state.page,
      limit: state.limit
    });

    state.totalItems = data.total;
    state.totalPages = data.pages;

    if (countDisplay) {
      countDisplay.innerHTML = `Showing <strong>${data.items.length}</strong> of <strong>${data.total}</strong> items`;
    }

    if (!data.items || data.items.length === 0) {
      gridContainer.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            <line x1="8" y1="11" x2="14" y2="11"></line>
          </svg>
          <h3>No matching items found</h3>
          <p>Try refining your search keyword or clearing the filters above to find what you're looking for.</p>
          <a href="report.html" class="btn btn-primary btn-sm">Report a New Item</a>
        </div>
      `;
      if (paginationContainer) paginationContainer.innerHTML = '';
      return;
    }

    gridContainer.innerHTML = data.items.map(item => renderItemCard(item)).join('');
    renderPagination(paginationContainer);

  } catch (err) {
    gridContainer.innerHTML = `
      <div class="empty-state">
        <h3 style="color: var(--danger);">Unable to connect to server</h3>
        <p>${escapeHtml(err.message)}</p>
        <button class="btn btn-secondary btn-sm" onclick="window.location.reload()">Retry</button>
      </div>
    `;
    showToast('Failed to load items. Make sure backend is running.', 'error');
  }
}

function renderItemCard(item) {
  const isLost = item.type === 'lost';
  const typeBadgeClass = isLost ? 'badge-lost' : 'badge-found';
  const typeText = isLost ? 'Lost Item' : 'Found Item';

  let statusBadgeClass = 'badge-active';
  let statusText = 'Active';
  if (item.status === 'claimed') {
    statusBadgeClass = 'badge-claimed';
    statusText = 'Claim Pending';
  } else if (item.status === 'returned') {
    statusBadgeClass = 'badge-returned';
    statusText = 'Reunited / Returned';
  }

  const mediaContent = item.image_path
    ? `<img src="${escapeHtml(item.image_path)}" alt="${escapeHtml(item.title)}" class="item-card-img" loading="lazy" onerror="this.parentElement.innerHTML = '<div class=\\'item-card-placeholder\\'>${getItemPlaceholderSvg(item.category)}<span>No Photo Provided</span></div>'">`
    : `<div class="item-card-placeholder">${getItemPlaceholderSvg(item.category)}<span>No Photo Provided</span></div>`;

  return `
    <article class="item-card">
      <div class="item-card-media">
        ${mediaContent}
        <div class="item-card-badges">
          <span class="badge ${typeBadgeClass}">
            <span style="font-size: 1.1em; line-height: 0;">${isLost ? '•' : '✓'}</span> ${typeText}
          </span>
          <span class="badge ${statusBadgeClass}">
            ${statusText}
          </span>
        </div>
      </div>
      <div class="item-card-body">
        <span class="item-card-category">${escapeHtml(item.category)}</span>
        <h3 class="item-card-title">${escapeHtml(item.title)}</h3>
        <p class="item-card-desc">${escapeHtml(item.description)}</p>
        
        <div class="item-card-meta">
          <div class="meta-row">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
              <circle cx="12" cy="10" r="3"></circle>
            </svg>
            <span title="${escapeHtml(item.location)}">${escapeHtml(item.location)}</span>
          </div>
          <div class="meta-row">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="16" y1="2" x2="16" y2="6"></line>
              <line x1="8" y1="2" x2="8" y2="6"></line>
              <line x1="3" y1="10" x2="21" y2="10"></line>
            </svg>
            <span>${isLost ? 'Lost on' : 'Found on'} ${formatDate(item.date)}</span>
          </div>
        </div>

        <a href="item-detail.html?id=${item.id}" class="btn btn-secondary item-card-action">
          <span>View Details & Claim</span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <line x1="5" y1="12" x2="19" y2="12"></line>
            <polyline points="12 5 19 12 12 19"></polyline>
          </svg>
        </a>
      </div>
    </article>
  `;
}

function renderPagination(container) {
  if (!container || state.totalPages <= 1) {
    if (container) container.innerHTML = '';
    return;
  }

  let html = `
    <button class="page-btn" ${state.page <= 1 ? 'disabled' : ''} data-page="${state.page - 1}">
      ‹ Prev
    </button>
  `;

  for (let i = 1; i <= state.totalPages; i++) {
    html += `
      <button class="page-btn ${state.page === i ? 'active' : ''}" data-page="${i}">
        ${i}
      </button>
    `;
  }

  html += `
    <button class="page-btn" ${state.page >= state.totalPages ? 'disabled' : ''} data-page="${state.page + 1}">
      Next ›
    </button>
  `;

  container.innerHTML = html;

  container.querySelectorAll('.page-btn:not([disabled])').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const pageTarget = parseInt(btn.getAttribute('data-page'));
      if (pageTarget && pageTarget !== state.page) {
        state.page = pageTarget;
        fetchAndRenderItems();
        window.scrollTo({ top: 380, behavior: 'smooth' });
      }
    });
  });
}

document.addEventListener('DOMContentLoaded', initBrowsePage);
