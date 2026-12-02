/**
 * Campus Lost & Found Portal - Report Form Controller
 */

import { api } from './api.js';
import { showToast, escapeHtml } from './common.js';

let selectedImageFile = null;
let currentItemType = 'lost'; // default

async function initReportPage() {
  setupTypeToggle();
  setupImageDropzone();
  setupDateDefault();
  await loadMetadata();
  setupFormSubmit();
}

function setupTypeToggle() {
  const toggleButtons = document.querySelectorAll('.report-type-toggle button');
  const typeInput = document.getElementById('item-type');
  const pageHeading = document.getElementById('form-page-title');
  const descHint = document.getElementById('desc-hint');

  toggleButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      toggleButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentItemType = btn.getAttribute('data-type');
      if (typeInput) typeInput.value = currentItemType;

      if (currentItemType === 'lost') {
        if (pageHeading) pageHeading.textContent = 'Report a Lost Item';
        if (descHint) descHint.textContent = 'Describe color, model, specific scratches, stickers, or distinctive marks.';
      } else {
        if (pageHeading) pageHeading.textContent = 'Report a Found Item';
        if (descHint) descHint.textContent = 'Describe where you found it and its general appearance (keep distinct serials confidential so owners can prove ownership).';
      }
    });
  });
}

function setupDateDefault() {
  const dateInput = document.getElementById('item-date');
  if (dateInput && !dateInput.value) {
    const today = new Date().toISOString().split('T')[0];
    dateInput.value = today;
    dateInput.max = today; // Can't report items lost/found in the future
  }
}

async function loadMetadata() {
  try {
    const [categories, locations] = await Promise.all([
      api.getCategories(),
      api.getLocations()
    ]);

    const catSelect = document.getElementById('item-category');
    if (catSelect && categories) {
      catSelect.innerHTML = '<option value="">-- Select Item Category --</option>';
      categories.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        catSelect.appendChild(opt);
      });
    }

    const locSelect = document.getElementById('item-location');
    if (locSelect && locations) {
      locSelect.innerHTML = '<option value="">-- Select Campus Location --</option>';
      locations.forEach(l => {
        const opt = document.createElement('option');
        opt.value = l;
        opt.textContent = l;
        locSelect.appendChild(opt);
      });
      // Option for other/custom location
      const otherOpt = document.createElement('option');
      otherOpt.value = 'Other';
      otherOpt.textContent = 'Other / Specific Building Spot (specify below)';
      locSelect.appendChild(otherOpt);
    }

    // Toggle custom location input if "Other" selected
    locSelect.addEventListener('change', () => {
      const customLocWrapper = document.getElementById('custom-location-wrapper');
      if (customLocWrapper) {
        customLocWrapper.style.display = locSelect.value === 'Other' ? 'block' : 'none';
      }
    });

  } catch (err) {
    console.warn('Metadata loading fallback:', err);
  }
}

function setupImageDropzone() {
  const dropzone = document.getElementById('image-dropzone');
  const fileInput = document.getElementById('item-image-input');
  const previewWrapper = document.getElementById('image-preview-wrapper');
  const previewImg = document.getElementById('image-preview');
  const removeBtn = document.getElementById('remove-image-btn');

  if (!dropzone || !fileInput) return;

  dropzone.addEventListener('click', () => fileInput.click());

  dropzone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropzone.classList.add('dragover');
  });

  dropzone.addEventListener('dragleave', () => {
    dropzone.classList.remove('dragover');
  });

  dropzone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleSelectedFile(e.dataTransfer.files[0]);
    }
  });

  fileInput.addEventListener('change', () => {
    if (fileInput.files && fileInput.files.length > 0) {
      handleSelectedFile(fileInput.files[0]);
    }
  });

  if (removeBtn) {
    removeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      selectedImageFile = null;
      fileInput.value = '';
      if (previewWrapper) previewWrapper.style.display = 'none';
      if (previewImg) previewImg.src = '';
      dropzone.style.display = 'block';
    });
  }

  function handleSelectedFile(file) {
    if (!file.type.startsWith('image/')) {
      showToast('Please select a valid image file (PNG, JPG, WebP)', 'error');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      showToast('File size must be under 10MB', 'error');
      return;
    }

    selectedImageFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      if (previewImg) previewImg.src = e.target.result;
      if (previewWrapper) previewWrapper.style.display = 'block';
      dropzone.style.display = 'none';
    };
    reader.readAsDataURL(file);
  }
}

function setupFormSubmit() {
  const form = document.getElementById('report-item-form');
  const submitBtn = document.getElementById('submit-item-btn');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Validation
    const title = document.getElementById('item-title').value.trim();
    let location = document.getElementById('item-location').value.trim();
    const customLocation = document.getElementById('custom-location')?.value.trim();
    if (location === 'Other' && customLocation) {
      location = customLocation;
    }

    const category = document.getElementById('item-category').value.trim();
    const date = document.getElementById('item-date').value.trim();
    const reporterName = document.getElementById('item-reporter').value.trim() || 'Anonymous Student';
    const contactInfo = document.getElementById('item-contact').value.trim();
    const description = document.getElementById('item-description').value.trim();

    if (!title || !category || !location || !date || !contactInfo || !description) {
      showToast('Please fill out all required fields.', 'error');
      return;
    }

    submitBtn.disabled = true;
    submitBtn.innerHTML = `
      <span class="spinner" style="display:inline-block; width:16px; height:16px; border:2px solid #fff; border-top-color:transparent; border-radius:50%; animation:spin 0.6s linear infinite; margin-right:8px;"></span>
      Publishing Item...
    `;

    try {
      let uploadedImagePath = null;

      // Upload image first if attached
      if (selectedImageFile) {
        showToast('Uploading item photo...', 'info', 2000);
        const uploadResult = await api.uploadImage(selectedImageFile);
        uploadedImagePath = uploadResult.image_path;
      }

      // Create item in database
      const itemPayload = {
        type: currentItemType,
        title,
        description,
        category,
        location,
        date,
        image_path: uploadedImagePath,
        contact_info: contactInfo,
        reporter_name: reporterName,
        status: 'active'
      };

      const created = await api.createItem(itemPayload);

      showToast(`Item reported successfully!`, 'success', 3000);

      // Redirect to item detail page
      setTimeout(() => {
        window.location.href = `item-detail.html?id=${created.id}&created=true`;
      }, 900);

    } catch (err) {
      showToast(err.message || 'Failed to submit report. Please try again.', 'error');
      submitBtn.disabled = false;
      submitBtn.innerHTML = `<span>Submit Report</span>`;
    }
  });
}

document.addEventListener('DOMContentLoaded', initReportPage);
