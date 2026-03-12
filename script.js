/* ===== SpecHub — JavaScript ===== */

(function () {
  'use strict';

  // ---- State ----
  let phones = [];
  let filteredPhones = [];
  let activeFilters = { brands: [], ramValues: [], cameraValues: [], priceMin: 0, priceMax: 200000 };
  let searchQuery = '';
  let isListView = false;

  // Brand gradient map for card image placeholders
  const brandGradients = {
    'Apple': 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%)',
    'Samsung': 'linear-gradient(135deg, #1428a0 0%, #0d47a1 50%, #1565c0 100%)',
    'Xiaomi': 'linear-gradient(135deg, #ff6900 0%, #ff8a00 50%, #ffab00 100%)',
    'OnePlus': 'linear-gradient(135deg, #eb0028 0%, #c62828 50%, #ad1457 100%)',
    'Google': 'linear-gradient(135deg, #4285f4 0%, #34a853 50%, #fbbc05 100%)',
    'Vivo': 'linear-gradient(135deg, #415fff 0%, #5c6bc0 50%, #7986cb 100%)',
    'Oppo': 'linear-gradient(135deg, #1a8c23 0%, #2e7d32 50%, #388e3c 100%)',
    'Nothing': 'linear-gradient(135deg, #d71921 0%, #212121 50%, #424242 100%)',
    'Realme': 'linear-gradient(135deg, #ffc107 0%, #ff9800 50%, #f57c00 100%)',
    'iQOO': 'linear-gradient(135deg, #0033cc 0%, #3366ff 50%, #00bfff 100%)',
    'Motorola': 'linear-gradient(135deg, #00274d 0%, #004080 50%, #0066cc 100%)'
  };

  // Brand image mapping
  const brandImages = {
    'Apple': 'images/phone_apple.png',
    'Samsung': 'images/phone_samsung.png',
    'default': 'images/phone_android.png'
  };

  function getPhoneImage(brand) {
    return brandImages[brand] || brandImages['default'];
  }

  // ---- Utilities ----
  function formatPrice(price) {
    return '₹' + price.toLocaleString('en-IN');
  }

  function formatDate(dateStr) {
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.from((ctx || document).querySelectorAll(sel)); }

  // ---- Data Loading ----
  async function loadPhones() {
    try {
      const res = await fetch('phones.json');
      phones = await res.json();
      init();
    } catch (e) {
      console.error('Failed to load phones.json:', e);
      // Fallback: try inline
      phones = [];
      init();
    }
  }

  // ---- Initialization ----
  function init() {
    initTheme();
    initSearch();
    initFilters();
    initViewToggle();
    initModal();
    initMobileMenu();

    // Compare page
    if ($('#compare-page')) {
      initCompare();
    }

    // Home page
    if ($('#phone-grid')) {
      filteredPhones = [...phones];
      renderLatest();
      renderPhones();
    }
  }

  // ---- Theme ----
  function initTheme() {
    const saved = localStorage.getItem('spechub-theme');
    if (saved) {
      document.documentElement.setAttribute('data-theme', saved);
    }

    const btn = $('#theme-toggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const current = document.documentElement.getAttribute('data-theme');
        const next = current === 'dark' ? 'light' : 'dark';
        document.documentElement.setAttribute('data-theme', next);
        localStorage.setItem('spechub-theme', next);
      });
    }
  }

  // ---- Search ----
  function initSearch() {
    const input = $('#search-input');
    if (!input) return;

    input.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      applyFilters();
    });

    // Keyboard shortcut
    document.addEventListener('keydown', (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        input.focus();
      }
      if (e.key === 'Escape') {
        input.blur();
        const modal = $('#modal-overlay');
        if (modal && modal.classList.contains('active')) {
          closeModal();
        }
      }
    });
  }

  // ---- Filters ----
  function initFilters() {
    if (!$('#brand-options')) return;

    // Populate brand filter
    const brands = [...new Set(phones.map(p => p.brand))].sort();
    const brandContainer = $('#brand-options');
    brands.forEach(brand => {
      const count = phones.filter(p => p.brand === brand).length;
      const label = document.createElement('label');
      label.className = 'filter-option';
      label.innerHTML = `
        <input type="checkbox" value="${brand}" data-filter="brand">
        ${brand}
        <span class="filter-option__count">${count}</span>
      `;
      brandContainer.appendChild(label);
    });

    // Populate RAM filter
    const rams = [...new Set(phones.map(p => p.ram))].sort((a, b) => parseInt(a) - parseInt(b));
    const ramContainer = $('#ram-options');
    rams.forEach(ram => {
      const label = document.createElement('label');
      label.className = 'filter-option';
      label.innerHTML = `
        <input type="checkbox" value="${ram}" data-filter="ram">
        ${ram}
      `;
      ramContainer.appendChild(label);
    });

    // Populate Camera filter
    const cameras = [...new Set(phones.map(p => p.cameraMP + 'MP'))].sort((a, b) => parseInt(a) - parseInt(b));
    const cameraContainer = $('#camera-options');
    cameras.forEach(cam => {
      const label = document.createElement('label');
      label.className = 'filter-option';
      label.innerHTML = `
        <input type="checkbox" value="${cam}" data-filter="camera">
        ${cam}
      `;
      cameraContainer.appendChild(label);
    });

    // Event listeners
    $$('[data-filter="brand"]').forEach(cb => {
      cb.addEventListener('change', () => {
        activeFilters.brands = $$('[data-filter="brand"]:checked').map(el => el.value);
        applyFilters();
      });
    });

    $$('[data-filter="ram"]').forEach(cb => {
      cb.addEventListener('change', () => {
        activeFilters.ramValues = $$('[data-filter="ram"]:checked').map(el => el.value);
        applyFilters();
      });
    });

    $$('[data-filter="camera"]').forEach(cb => {
      cb.addEventListener('change', () => {
        activeFilters.cameraValues = $$('[data-filter="camera"]:checked').map(el => el.value.replace('MP', ''));
        applyFilters();
      });
    });

    // Price range
    const priceMin = $('#price-min');
    const priceMax = $('#price-max');
    if (priceMin && priceMax) {
      priceMin.addEventListener('input', () => {
        activeFilters.priceMin = parseInt(priceMin.value);
        if (activeFilters.priceMin > activeFilters.priceMax) {
          priceMin.value = activeFilters.priceMax;
          activeFilters.priceMin = activeFilters.priceMax;
        }
        $('#price-min-label').textContent = formatPrice(activeFilters.priceMin);
        applyFilters();
      });
      priceMax.addEventListener('input', () => {
        activeFilters.priceMax = parseInt(priceMax.value);
        if (activeFilters.priceMax < activeFilters.priceMin) {
          priceMax.value = activeFilters.priceMin;
          activeFilters.priceMax = activeFilters.priceMin;
        }
        $('#price-max-label').textContent = formatPrice(activeFilters.priceMax);
        applyFilters();
      });
    }

    // Clear filters
    const clearBtn = $('#clear-filters');
    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        activeFilters = { brands: [], ramValues: [], cameraValues: [], priceMin: 0, priceMax: 200000 };
        searchQuery = '';
        const searchInput = $('#search-input');
        if (searchInput) searchInput.value = '';
        $$('input[type="checkbox"]').forEach(cb => cb.checked = false);
        if (priceMin) { priceMin.value = 0; $('#price-min-label').textContent = formatPrice(0); }
        if (priceMax) { priceMax.value = 200000; $('#price-max-label').textContent = formatPrice(200000); }
        applyFilters();
      });
    }

    // Mobile filter toggle
    const filterMobileBtn = $('#filter-mobile-btn');
    const sidebar = $('#sidebar');
    const sidebarOverlay = $('#sidebar-overlay');
    const sidebarClose = $('#sidebar-close');

    if (filterMobileBtn && sidebar) {
      filterMobileBtn.addEventListener('click', () => {
        sidebar.classList.add('active');
        if (sidebarOverlay) sidebarOverlay.classList.add('active');
        document.body.style.overflow = 'hidden';
      });
    }

    function closeSidebar() {
      if (sidebar) sidebar.classList.remove('active');
      if (sidebarOverlay) sidebarOverlay.classList.remove('active');
      document.body.style.overflow = '';
    }

    if (sidebarOverlay) sidebarOverlay.addEventListener('click', closeSidebar);
    if (sidebarClose) sidebarClose.addEventListener('click', closeSidebar);
  }

  function applyFilters() {
    filteredPhones = phones.filter(phone => {
      // Search
      if (searchQuery) {
        const q = searchQuery;
        const match = phone.brand.toLowerCase().includes(q) ||
          phone.model.toLowerCase().includes(q) ||
          phone.processor.toLowerCase().includes(q);
        if (!match) return false;
      }
      // Brand
      if (activeFilters.brands.length > 0 && !activeFilters.brands.includes(phone.brand)) return false;
      // Price
      if (phone.price < activeFilters.priceMin || phone.price > activeFilters.priceMax) return false;
      // RAM
      if (activeFilters.ramValues.length > 0 && !activeFilters.ramValues.includes(phone.ram)) return false;
      // Camera
      if (activeFilters.cameraValues.length > 0 && !activeFilters.cameraValues.includes(String(phone.cameraMP))) return false;
      return true;
    });

    renderPhones();
  }

  // ---- Render Latest ----
  function renderLatest() {
    const container = $('#latest-scroll');
    if (!container) return;

    const latest = phones.filter(p => p.isLatest).sort((a, b) => new Date(b.releaseDate) - new Date(a.releaseDate));

    container.innerHTML = latest.map(phone => `
      <div class="latest-card" data-phone-id="${phone.id}">
        <div class="latest-card__brand">${phone.brand}</div>
        <div class="latest-card__model">${phone.model}</div>
        <div class="latest-card__date">📅 ${formatDate(phone.releaseDate)}</div>
        <div class="latest-card__price">${formatPrice(phone.price)}</div>
      </div>
    `).join('');

    // Click events
    $$('.latest-card', container).forEach(card => {
      card.addEventListener('click', () => {
        const id = parseInt(card.dataset.phoneId);
        openModal(phones.find(p => p.id === id));
      });
    });
  }

  // ---- Render Phones ----
  function renderPhones() {
    const grid = $('#phone-grid');
    const noResults = $('#no-results');
    const countEl = $('#phone-count');
    if (!grid) return;

    if (filteredPhones.length === 0) {
      grid.innerHTML = '';
      if (noResults) noResults.style.display = 'block';
      if (countEl) countEl.textContent = '0 devices';
      return;
    }

    if (noResults) noResults.style.display = 'none';
    if (countEl) countEl.textContent = `${filteredPhones.length} device${filteredPhones.length !== 1 ? 's' : ''}`;

    grid.innerHTML = filteredPhones.map(phone => `
      <div class="phone-card" data-phone-id="${phone.id}">
        <div class="phone-card__image-wrapper">
          ${phone.isLatest ? '<span class="phone-card__badge">New</span>' : ''}
          <img class="phone-card__image" src="${getPhoneImage(phone.brand)}" alt="${phone.model}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
          <div class="phone-card__image-placeholder" style="background:${brandGradients[phone.brand] || brandGradients['Nothing']};display:none;">
            ${phone.brand.charAt(0)}
          </div>
        </div>
        <div class="phone-card__body">
          <div class="phone-card__brand">${phone.brand}</div>
          <div class="phone-card__model">${phone.model}</div>
          <div class="phone-card__price">${formatPrice(phone.price)}</div>
          <div class="phone-card__specs">
            <span class="spec-chip">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="4" y="4" width="16" height="16" rx="2"/><line x1="4" y1="12" x2="20" y2="12"/></svg>
              ${phone.ram}
            </span>
            <span class="spec-chip">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
              ${phone.rearCamera.split('+')[0].trim()}
            </span>
            <span class="spec-chip">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="1" y="6" width="22" height="12" rx="2"/><line x1="23" y1="13" x2="23" y2="11"/></svg>
              ${phone.battery}
            </span>
          </div>
          <div class="phone-card__actions">
            <button class="btn btn--primary btn--small btn--full view-details-btn" data-phone-id="${phone.id}">View Details</button>
          </div>
        </div>
      </div>
    `).join('');

    // Events
    $$('.view-details-btn', grid).forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const id = parseInt(btn.dataset.phoneId);
        openModal(phones.find(p => p.id === id));
      });
    });

    $$('.phone-card', grid).forEach(card => {
      card.addEventListener('click', () => {
        const id = parseInt(card.dataset.phoneId);
        openModal(phones.find(p => p.id === id));
      });
    });

    // Apply view mode
    if (isListView) {
      grid.classList.add('list-view');
    } else {
      grid.classList.remove('list-view');
    }
  }

  // ---- View Toggle ----
  function initViewToggle() {
    const gridBtn = $('#view-grid');
    const listBtn = $('#view-list');
    if (!gridBtn || !listBtn) return;

    gridBtn.addEventListener('click', () => {
      isListView = false;
      gridBtn.classList.add('active');
      listBtn.classList.remove('active');
      const grid = $('#phone-grid');
      if (grid) grid.classList.remove('list-view');
    });

    listBtn.addEventListener('click', () => {
      isListView = true;
      listBtn.classList.add('active');
      gridBtn.classList.remove('active');
      const grid = $('#phone-grid');
      if (grid) grid.classList.add('list-view');
    });
  }

  // ---- Modal ----
  function initModal() {
    const overlay = $('#modal-overlay');
    const closeBtn = $('#modal-close');
    if (!overlay) return;

    if (closeBtn) closeBtn.addEventListener('click', closeModal);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeModal();
    });
  }

  function openModal(phone) {
    if (!phone) return;
    const overlay = $('#modal-overlay');
    if (!overlay) return;

    // Image
    const imageEl = $('#modal-image');
    imageEl.style.background = brandGradients[phone.brand] || brandGradients['Nothing'];
    const imgSrc = getPhoneImage(phone.brand);
    imageEl.innerHTML = `<img src="${imgSrc}" alt="${phone.model}" onerror="this.style.display='none';this.parentElement.innerHTML='${phone.brand.charAt(0)}';">`;

    // Header
    $('#modal-brand').textContent = phone.brand;
    $('#modal-model').textContent = phone.model;
    $('#modal-price').textContent = formatPrice(phone.price);
    $('#modal-release').textContent = `Released: ${formatDate(phone.releaseDate)}`;

    // Specs
    const specsGrid = $('#modal-specs-grid');
    const specs = [
      { label: 'Display', value: phone.display },
      { label: 'Processor', value: phone.processor },
      { label: 'RAM', value: phone.ram },
      { label: 'Storage', value: phone.storage },
      { label: 'Rear Camera', value: phone.rearCamera },
      { label: 'Front Camera', value: phone.frontCamera },
      { label: 'Battery', value: phone.battery },
      { label: 'Operating System', value: phone.os },
      { label: 'Release Date', value: formatDate(phone.releaseDate) },
      { label: 'Price', value: formatPrice(phone.price) }
    ];

    specsGrid.innerHTML = specs.map(s => `
      <div class="spec-item">
        <span class="spec-item__label">${s.label}</span>
        <span class="spec-item__value">${s.value}</span>
      </div>
    `).join('');

    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  }

  function closeModal() {
    const overlay = $('#modal-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  }

  // ---- Mobile Menu ----
  function initMobileMenu() {
    const btn = $('#mobile-menu-btn');
    if (!btn) return;

    btn.addEventListener('click', () => {
      // On mobile, toggle search visibility
      const search = $('#search-container');
      if (search) {
        search.classList.toggle('mobile-visible');
        if (search.classList.contains('mobile-visible')) {
          const input = $('#search-input');
          if (input) input.focus();
        }
      }
    });
  }

  // ---- Compare Page ----
  function initCompare() {
    const selects = [1, 2, 3].map(i => $(`#select-${i}`));
    const previews = [1, 2, 3].map(i => $(`#preview-${i}`));
    const compareBtn = $('#compare-btn');
    const tableWrapper = $('#compare-table-wrapper');
    const emptyState = $('#compare-empty');

    // Populate selects
    selects.forEach(sel => {
      if (!sel) return;
      phones.forEach(phone => {
        const opt = document.createElement('option');
        opt.value = phone.id;
        opt.textContent = `${phone.brand} ${phone.model}`;
        sel.appendChild(opt);
      });
    });

    // Update previews & compare button
    function updateState() {
      const selected = selects
        .filter(s => s && s.value)
        .map(s => phones.find(p => p.id === parseInt(s.value)));

      selects.forEach((sel, i) => {
        if (!previews[i]) return;
        if (sel && sel.value) {
          const phone = phones.find(p => p.id === parseInt(sel.value));
          if (phone) {
            previews[i].innerHTML = `
              <div class="preview-card">
                <div class="preview-card__model">${phone.model}</div>
                <div class="preview-card__price">${formatPrice(phone.price)}</div>
              </div>
            `;
          }
        } else {
          previews[i].innerHTML = '';
        }
      });

      if (compareBtn) {
        compareBtn.disabled = selected.length < 2;
      }
    }

    selects.forEach(sel => {
      if (sel) sel.addEventListener('change', updateState);
    });

    // Compare button
    if (compareBtn) {
      compareBtn.addEventListener('click', () => {
        const selected = selects
          .filter(s => s && s.value)
          .map(s => phones.find(p => p.id === parseInt(s.value)))
          .filter(Boolean);

        if (selected.length < 2) return;

        renderCompareTable(selected);
        if (tableWrapper) tableWrapper.style.display = 'block';
        if (emptyState) emptyState.style.display = 'none';

        // Scroll to table
        tableWrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }

  function renderCompareTable(selectedPhones) {
    const thead = $('#compare-thead');
    const tbody = $('#compare-tbody');
    if (!thead || !tbody) return;

    // Header
    thead.innerHTML = `
      <tr>
        <th>Specification</th>
        ${selectedPhones.map(p => `
          <th>
            <div class="phone-header-cell">
              <div class="compare-phone-brand">${p.brand}</div>
              <div class="compare-phone-model">${p.model}</div>
              <div class="compare-phone-price">${formatPrice(p.price)}</div>
            </div>
          </th>
        `).join('')}
      </tr>
    `;

    // Rows
    const specRows = [
      { key: 'display', label: 'Display' },
      { key: 'processor', label: 'Processor' },
      { key: 'ram', label: 'RAM' },
      { key: 'storage', label: 'Storage' },
      { key: 'rearCamera', label: 'Rear Camera' },
      { key: 'frontCamera', label: 'Front Camera' },
      { key: 'battery', label: 'Battery' },
      { key: 'os', label: 'OS' },
      { key: 'releaseDate', label: 'Release Date', format: formatDate },
      { key: 'price', label: 'Price', format: formatPrice }
    ];

    tbody.innerHTML = specRows.map(spec => `
      <tr>
        <td>${spec.label}</td>
        ${selectedPhones.map(p => `
          <td>${spec.format ? spec.format(p[spec.key]) : p[spec.key]}</td>
        `).join('')}
      </tr>
    `).join('');
  }

  // ---- Start ----
  document.addEventListener('DOMContentLoaded', loadPhones);
})();
