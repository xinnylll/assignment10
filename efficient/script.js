'use strict';

// --- Energy Tracker ---
const energyTracker = {
  startTime: performance.now(),
  transferBytes: 0,
  domOps: 0,

  // Estimate page energy in mWh using a simplified model
  // Based on: CPU time, data transferred, DOM operations
  estimate() {
    const elapsed = (performance.now() - this.startTime) / 1000; // seconds
    // Simplified model: ~0.07W average laptop screen+CPU at idle web browsing
    // Efficient page uses minimal CPU, minimal data
    const cpuEnergyMWh = (elapsed * 0.07 * 1000) / 3600; // mWh
    const dataEnergy = (this.transferBytes / 1024 / 1024) * 0.0065; // ~6.5mWh/MB (network)
    const total = cpuEnergyMWh + dataEnergy;
    return { total: total.toFixed(5), elapsed: elapsed.toFixed(1), bytes: this.transferBytes };
  },

  // Approximate resource size via PerformanceResourceTiming
  measureResources() {
    if (!window.performance?.getEntriesByType) return;
    const resources = performance.getEntriesByType('resource');
    this.transferBytes = resources.reduce((sum, r) => sum + (r.transferSize || 0), 0);
    // Add estimated HTML size
    this.transferBytes += document.documentElement.outerHTML.length;
  }
};

// --- State ---
let currentCategory = 'fish';
let searchQuery = '';
let rarityFilter = '';

// --- DOM refs ---
const nav = document.getElementById('category-nav');
const grid = document.getElementById('item-grid');
const modal = document.getElementById('modal');
const modalBody = document.getElementById('modal-body');
const modalOverlay = document.getElementById('modal-overlay');
const searchInput = document.getElementById('search-input');
const raritySelect = document.getElementById('rarity-filter');
const itemCount = document.getElementById('item-count');
const categoryName = document.getElementById('category-name');
const energyValue = document.getElementById('energy-value');
const perfFooter = document.getElementById('perf-footer');

// --- Render navigation ---
function renderNav() {
  nav.innerHTML = '';
  CATEGORIES.forEach(cat => {
    const btn = document.createElement('button');
    btn.className = 'cat-btn' + (cat.id === currentCategory ? ' active' : '');
    btn.textContent = `${cat.emoji} ${cat.label}`;
    btn.setAttribute('aria-pressed', cat.id === currentCategory);
    btn.addEventListener('click', () => {
      currentCategory = cat.id;
      searchQuery = '';
      rarityFilter = '';
      searchInput.value = '';
      raritySelect.value = '';
      renderNav();
      renderGrid();
    });
    nav.appendChild(btn);
  });
}

// --- Render grid ---
function renderGrid() {
  const cat = CATEGORIES.find(c => c.id === currentCategory);
  let items = ITEMS[currentCategory] || [];

  if (searchQuery) {
    const q = searchQuery.toLowerCase();
    items = items.filter(i =>
      i.name.toLowerCase().includes(q) ||
      i.zh.includes(q) ||
      i.effect.toLowerCase().includes(q)
    );
  }
  if (rarityFilter) {
    items = items.filter(i => i.rarity === rarityFilter);
  }

  categoryName.textContent = cat ? `${cat.emoji} ${cat.label} / ${cat.en}` : '';
  itemCount.textContent = `共 ${items.length} 件物品`;

  // Build fragment once — single DOM update
  const frag = document.createDocumentFragment();
  items.forEach(item => {
    const card = document.createElement('div');
    card.className = 'item-card';
    card.setAttribute('role', 'listitem');
    card.setAttribute('tabindex', '0');
    card.setAttribute('data-id', item.id);
    card.innerHTML =
      `<span class="item-emoji">${item.emoji}</span>` +
      `<span class="item-zh">${item.zh}</span>` +
      `<span class="item-en">${item.name}</span>` +
      `<span class="item-effect">${item.effect}</span>` +
      `<span class="rarity-dot rarity-${item.rarity}"></span>`;
    card.addEventListener('click', () => openModal(item));
    card.addEventListener('keydown', e => { if (e.key === 'Enter') openModal(item); });
    frag.appendChild(card);
    energyTracker.domOps++;
  });

  grid.innerHTML = '';
  grid.appendChild(frag);
}

// --- Modal ---
function openModal(item) {
  const rarityMap = { common: '普通', uncommon: '不普通', rare: '稀有', legendary: '传说' };
  const isClothing = currentCategory === 'clothing';

  modalBody.innerHTML =
    `<span class="modal-emoji">${item.emoji}</span>` +
    `<div class="modal-title-zh">${item.zh}</div>` +
    `<div class="modal-title-en">${item.name}</div>` +
    `<div class="modal-row"><span class="modal-label">效果</span><span class="modal-val">${item.effect}</span></div>` +
    (isClothing
      ? `<div class="modal-row"><span class="modal-label">防御</span><span class="modal-val">${item.defense} ★</span></div>` +
        `<div class="modal-row"><span class="modal-label">套装</span><span class="modal-val">${item.set}</span></div>`
      : item.hearts > 0
        ? `<div class="modal-row"><span class="modal-label">回复</span><span class="modal-val">${'❤️'.repeat(item.hearts)} (${item.hearts})</span></div>`
        : '') +
    `<div class="modal-row"><span class="modal-label">稀有度</span>` +
    `<span class="rarity-badge badge-${item.rarity}">${rarityMap[item.rarity]}</span></div>`;

  modal.hidden = false;
  modalOverlay.hidden = false;
  document.getElementById('modal-close').focus();
}

function closeModal() {
  modal.hidden = true;
  modalOverlay.hidden = true;
}

document.getElementById('modal-close').addEventListener('click', closeModal);
modalOverlay.addEventListener('click', closeModal);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeModal(); });

// --- Search & filter ---
searchInput.addEventListener('input', e => {
  searchQuery = e.target.value.trim();
  renderGrid();
});
raritySelect.addEventListener('change', e => {
  rarityFilter = e.target.value;
  renderGrid();
});

// --- Energy display (updates every 3s, lightweight) ---
function updateEnergy() {
  energyTracker.measureResources();
  const est = energyTracker.estimate();
  const kb = (est.bytes / 1024).toFixed(1);
  energyValue.textContent = `${est.total} mWh | ${kb} KB`;
}
updateEnergy();
setInterval(updateEnergy, 3000);

// --- Performance footer ---
window.addEventListener('load', () => {
  const nav = performance.getEntriesByType('navigation')[0];
  if (nav) {
    const loadMs = nav.loadEventEnd.toFixed(0);
    const resources = performance.getEntriesByType('resource');
    const totalKb = (resources.reduce((s, r) => s + (r.transferSize || 0), 0) / 1024).toFixed(1);
    perfFooter.textContent =
      `页面加载: ${loadMs}ms | 资源请求: ${resources.length} 个 | 总传输: ${totalKb} KB`;
  }
});

// --- Init ---
renderNav();
renderGrid();
