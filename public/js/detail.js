/**
 * Campus Lost & Found Portal - Item Detail & Claim Form Controller
 */

import { api } from './api.js';
import { formatDate, escapeHtml, getItemPlaceholderSvg, showToast } from './common.js';

let currentItem = null;

async function initDetailPage() {
  const params = new URLSearchParams(window.location.search);
  const itemId = params.get('id');

  if (params.get('created') === 'true') {
    showToast('Your item has been published to the campus board!', 'success', 4500);
  }

  if (!itemId) {
    renderError('No item specified in the URL.');
    return;
  }

  setupClaimModal(itemId);
  await loadItemDetails(itemId);
}

async function loadItemDetails(itemId) {
  const container = document.getElementById('item-detail-container');
  if (!container) return;

  try {
    const [item, claimStatus] = await Promise.all([
      api.getItemById(itemId),
      api.getItemClaimStatus(itemId).catch(() => null)
    ]);

    currentItem = item;
    renderItem(item, claimStatus);
  } catch (err) {
    renderError(err.message || 'Item could not be found or has been removed.');
  }
}

function renderItem(item, claimStatus) {
  const container = document.getElementById('item-detail-container');
  const isLost = item.type === 'lost';
  const typeBadgeClass = isLost ? 'badge-lost' : 'badge-found';
  const typeText = isLost ? 'Lost Item' : 'Found Item';

  let statusBadgeClass = 'badge-active';
  let statusText = 'Active & Unresolved';
  if (item.status === 'claimed') {
    statusBadgeClass = 'badge-claimed';
    statusText = 'Under Claim Verification';
  } else if (item.status === 'returned') {
    statusBadgeClass = 'badge-returned';
    statusText = 'Returned to Owner';
  }

  // Can item be claimed?
  const isResolved = item.status === 'returned' || item.status === 'closed';

  const imageHtml = item.image_path
    ? `<img src="${escapeHtml(item.image_path)}" alt="${escapeHtml(item.title)}" class="detail-img" onerror="this.parentElement.innerHTML = '${getItemPlaceholderSvg(item.category)}'">`
    : `<div style="text-align: center; color: var(--text-dim); padding: 4rem 1rem;">
        ${getItemPlaceholderSvg(item.category)}
        <p style="margin-top: 1rem; font-size: 0.95rem;">No photograph uploaded by reporter.</p>
       </div>`;

  container.innerHTML = `
    <div class="detail-layout">
      <!-- Media Column -->
      <div class="detail-gallery">
        ${imageHtml}
      </div>

      <!-- Content Column -->
      <div class="detail-content">
        <div class="detail-top-badges">
          <span class="badge ${typeBadgeClass}">
            <span style="font-size: 1.1em; line-height: 0;">${isLost ? '•' : '✓'}</span> ${typeText}
          </span>
          <span class="badge ${statusBadgeClass}">${statusText}</span>
          <span class="badge" style="background: rgba(255,255,255,0.06); color: #cbd5e1;">${escapeHtml(item.category)}</span>
        </div>

        <h1 class="detail-title">${escapeHtml(item.title)}</h1>

        <div class="detail-meta-box">
          <div>
            <div class="meta-field-label">Location Recorded</div>
            <div class="meta-field-val">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2">
                <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
                <circle cx="12" cy="10" r="3"></circle>
              </svg>
              <span>${escapeHtml(item.location)}</span>
            </div>
          </div>

          <div>
            <div class="meta-field-label">${isLost ? 'Date Lost' : 'Date Found'}</div>
            <div class="meta-field-val">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              <span>${formatDate(item.date)}</span>
            </div>
          </div>

          <div>
            <div class="meta-field-label">Reported By</div>
            <div class="meta-field-val">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
              <span>${escapeHtml(item.reporter_name || 'Anonymous Student')}</span>
            </div>
          </div>

          <div>
            <div class="meta-field-label">Reporter Contact</div>
            <div class="meta-field-val" style="word-break: break-all;">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2">
                <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                <polyline points="22,6 12,13 2,6"></polyline>
              </svg>
              <span>${escapeHtml(item.contact_info)}</span>
            </div>
          </div>
        </div>

        <div class="detail-desc-box">
          <h4>Full Description</h4>
          <p>${escapeHtml(item.description)}</p>
        </div>

        <div class="safety-note">
          <strong>Campus Safety Retrieval Tip:</strong> 
          Found an item? Submit a claim with verifying identification, serial number, or secret distinctive features. Campus Security Desk will review the proof before coordinating handover.
        </div>

        <div class="detail-actions" style="display: flex; gap: 1rem; align-items: center; flex-wrap: wrap;">
          ${!isResolved ? `
            <button id="open-claim-modal-btn" class="btn btn-primary" style="padding: 0.85rem 2rem; font-size: 1rem;">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                <polyline points="14 2 14 8 20 8"></polyline>
                <line x1="16" y1="13" x2="8" y2="13"></line>
                <line x1="16" y1="17" x2="8" y2="17"></line>
              </svg>
              <span>${isLost ? 'I Found This Item (Submit Report)' : 'Claim This Item (I am the Owner)'}</span>
            </button>
          ` : `
            <button class="btn btn-secondary" disabled style="opacity: 0.7; cursor: not-allowed;">
              ✓ Item Already Returned & Closed
            </button>
          `}
          
          <a href="index.html" class="btn btn-outline">
            ‹ Back to All Items
          </a>
        </div>

        ${claimStatus && claimStatus.total_claims > 0 ? `
          <div style="margin-top: 1.5rem; font-size: 0.85rem; color: var(--text-dim);">
            Active claims submitted for this item: <strong>${claimStatus.pending_claims}</strong> pending review
          </div>
        ` : ''}

      </div>
    </div>
  `;

  // Attach button click
  const openModalBtn = document.getElementById('open-claim-modal-btn');
  if (openModalBtn) {
    openModalBtn.addEventListener('click', () => {
      openClaimModal();
    });
  }
}

function setupClaimModal(itemId) {
  const modalOverlay = document.getElementById('claim-modal');
  const closeBtn = document.getElementById('close-claim-modal');
  const form = document.getElementById('claim-form');
  const modalTitle = document.getElementById('claim-modal-title');
  const modalSub = document.getElementById('claim-modal-sub');

  if (!modalOverlay || !form) return;

  closeBtn?.addEventListener('click', closeClaimModal);

  modalOverlay.addEventListener('click', (e) => {
    if (e.target === modalOverlay) closeClaimModal();
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = document.getElementById('claimer-name').value.trim();
    const contact = document.getElementById('claimer-contact').value.trim();
    const proof = document.getElementById('claimer-proof').value.trim();

    if (!name || !contact || !proof) {
      showToast('Please fill out all fields in the claim form.', 'error');
      return;
    }

    if (proof.length < 10) {
      showToast('Please provide a more descriptive proof of ownership (at least 10 characters).', 'error');
      return;
    }

    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Submitting Claim...';

    try {
      await api.submitClaim({
        itemId,
        claimerName: name,
        claimerContact: contact,
        proof: proof
      });

      closeClaimModal();
      showToast('Claim submitted! Campus administration will review your ownership details.', 'success', 5000);
      
      // Refresh status
      await loadItemDetails(itemId);

    } catch (err) {
      showToast(err.message || 'Failed to submit claim.', 'error');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Claim Request';
    }
  });
}

function openClaimModal() {
  const modal = document.getElementById('claim-modal');
  if (modal) {
    modal.classList.add('active');
    document.body.style.overflow = 'hidden';
  }
}

function closeClaimModal() {
  const modal = document.getElementById('claim-modal');
  if (modal) {
    modal.classList.remove('active');
    document.body.style.overflow = '';
  }
}

function renderError(message) {
  const container = document.getElementById('item-detail-container');
  if (container) {
    container.innerHTML = `
      <div class="empty-state" style="padding: 5rem 1.5rem;">
        <h2 style="font-family: var(--font-heading); color: var(--danger); margin-bottom: 0.5rem;">Item Not Found</h2>
        <p>${escapeHtml(message)}</p>
        <a href="index.html" class="btn btn-primary btn-sm" style="margin-top: 1rem;">Back to Browse</a>
      </div>
    `;
  }
}

document.addEventListener('DOMContentLoaded', initDetailPage);
