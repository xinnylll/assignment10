'use strict';

// INEFFICIENCY: Using jQuery + Lodash when vanilla JS would suffice
// INEFFICIENCY: State stored in multiple scattered variables + DOM re-reads
var currentCategory = 'fish';
var searchQuery = '';
var rarityFilter = '';
var allRenderedItems = [];

// =====================================================================
// INEFFICIENCY 1: Energy tracker that re-queries DOM every 100ms
// =====================================================================
var energyTracker = {
  startTime: performance.now(),
  cpuScore: 0,

  estimate: function() {
    var elapsed = (performance.now() - this.startTime) / 1000;
    // Count live DOM nodes (forces reflow)
    var domNodes = document.querySelectorAll('*').length;
    var animations = document.querySelectorAll('[style*="animation"], .item-card, .cat-btn, .sparkle').length;
    var resources = performance.getEntriesByType('resource');
    var transferBytes = resources.reduce(function(s, r) { return s + (r.decodedBodySize || r.transferSize || 0); }, 0);
    // Inefficient page: heavy CSS animations + fonts + libraries = more energy
    var cpuEnergyMWh = (elapsed * 0.35 * 1000) / 3600; // ~0.35W (animations)
    var dataEnergy   = (transferBytes / 1024 / 1024) * 0.0065;
    var animEnergy   = (animations * 0.000002 * elapsed); // per-animation overhead
    var total = cpuEnergyMWh + dataEnergy + animEnergy;
    return {
      total:    total.toFixed(5),
      elapsed:  elapsed.toFixed(1),
      bytes:    transferBytes,
      domNodes: domNodes,
      anims:    animations
    };
  }
};

// INEFFICIENCY: setInterval at 100ms (10x per second) for a display that doesn't need it
setInterval(function() {
  var est = energyTracker.estimate();
  var kb  = (est.bytes / 1024).toFixed(1);
  $('#energy-value').text(est.total + ' mWh | Page Weight: ' + kb + ' KB | Nodes:' + est.domNodes);
}, 100);

// =====================================================================
// INEFFICIENCY 2: Floating sparkles — 30 elements, each with JS
// =====================================================================
function createSparkles() {
  var container = document.getElementById('sparkles-container');
  var symbols = ['✨', '⭐', '🌟', '💫', '⚡', '🔮'];
  for (var i = 0; i < 30; i++) {
    (function(idx) {
      var el = document.createElement('span');
      el.className = 'sparkle';
      el.textContent = symbols[idx % symbols.length];
      el.style.left  = Math.random() * 100 + 'vw';
      el.style.animationDuration  = (8 + Math.random() * 12) + 's';
      el.style.animationDelay     = (-Math.random() * 15) + 's';
      el.style.fontSize           = (0.6 + Math.random() * 1.2) + 'rem';
      el.style.opacity            = (0.2 + Math.random() * 0.6).toString();
      container.appendChild(el);
    })(i);
  }
}
createSparkles();

// INEFFICIENCY: Particle.js config — hundreds of particles on canvas
particlesJS('particles-js', {
  particles: {
    number:  { value: 120, density: { enable: true, value_area: 800 } },
    color:   { value: ['#ffd700', '#ff8c00', '#fff', '#ffec6e'] },
    shape:   { type: ['circle', 'triangle', 'star'] },
    opacity: { value: 0.5, random: true, anim: { enable: true, speed: 1, opacity_min: 0.1, sync: false } },
    size:    { value: 3, random: true, anim: { enable: true, speed: 4, size_min: 0.3, sync: false } },
    line_linked: { enable: true, distance: 120, color: '#ffd700', opacity: 0.15, width: 1 },
    move: { enable: true, speed: 2, direction: 'none', random: true, straight: false, out_mode: 'bounce' }
  },
  interactivity: {
    detect_on: 'canvas',
    events:  { onhover: { enable: true, mode: 'repulse' }, onclick: { enable: true, mode: 'push' } },
    modes:   { repulse: { distance: 100 }, push: { particles_nb: 6 } }
  }
});

// =====================================================================
// INEFFICIENCY 3: Render nav — uses jQuery, rebuilds fully every click
// =====================================================================
function renderNav() {
  // INEFFICIENCY: Clear and rebuild entire nav on every category switch
  $('#category-nav').empty();

  // INEFFICIENCY: Using $.each (Lodash + jQuery) instead of forEach
  $.each(CATEGORIES, function(i, cat) {
    var btn = $('<button>')
      .addClass('cat-btn' + (cat.id === currentCategory ? ' active' : ''))
      .html(cat.emoji + ' ' + cat.en)
      .on('click', function() {
        currentCategory = cat.id;
        searchQuery  = '';
        rarityFilter = '';
        $('#search-input').val('');
        $('#rarity-filter').val('');
        renderNav();
        renderGrid(); // re-renders everything
      });
    $('#category-nav').append(btn);
  });
}

// =====================================================================
// INEFFICIENCY 4: renderGrid — clears DOM completely every keystroke,
//   uses Lodash chain, re-queries DOM multiple times
// =====================================================================
function renderGrid() {
  // INEFFICIENCY: Complete DOM wipe + rebuild every call (including on search input)
  $('#item-grid').empty();
  allRenderedItems = [];

  var cat   = _.find(CATEGORIES, { id: currentCategory });
  var items = _.cloneDeep(ITEMS[currentCategory] || []); // INEFFICIENCY: deep clone not needed

  // INEFFICIENCY: Lodash chain for simple filter+search
  items = _.chain(items)
    .filter(function(item) {
      if (!searchQuery) return true;
      var q = searchQuery.toLowerCase();
      return item.name.toLowerCase().indexOf(q) !== -1 ||
             item.zh.indexOf(q) !== -1 ||
             item.effect.toLowerCase().indexOf(q) !== -1;
    })
    .filter(function(item) {
      return !rarityFilter || item.rarity === rarityFilter;
    })
    .value();

  // INEFFICIENCY: Re-query DOM inside loop for stats update
  document.getElementById('category-name').textContent =
    cat ? cat.emoji + ' ' + cat.en : '';
  document.getElementById('item-count').textContent = items.length + ' items';

  // INEFFICIENCY: Append one element at a time (causes reflow per item)
  $.each(items, function(i, item) {
    var delay = i * 50; // staggered delay in ms per item
    var card = $('<div>')
      .addClass('item-card')
      .attr({ role: 'listitem', tabindex: '0', 'data-id': item.id })
      .html(
        '<span class="item-emoji">' + item.emoji + '</span>' +
        '<span class="item-zh">'   + item.name  + '</span>' +
        '<span class="item-en">'   + item.effect + '</span>' +
        '<span class="rarity-dot rarity-' + item.rarity + '"></span>'
      )
      .css('animation-delay', delay + 'ms') // individual delay per card
      .on('click', function() { openModal(item); })
      .on('keydown', function(e) { if (e.key === 'Enter') openModal(item); });

    // INEFFICIENCY: Each card appended separately, each triggers reflow
    $('#item-grid').append(card);
    allRenderedItems.push(item);
  });

  // INEFFICIENCY: anime.js triggered on every render, even on search keypress
  if (window.anime) {
    anime({
      targets: '.item-card',
      opacity:    [0, 1],
      translateY: [30, 0],
      scale:      [0.85, 1],
      delay: anime.stagger(60),
      duration: 600,
      easing: 'easeOutElastic(1, .8)'
    });
  }
}

// =====================================================================
// INEFFICIENCY 5: Modal — jQuery-heavy, rebuilds HTML on every open
// =====================================================================
function openModal(item) {
  var rarityMap = { common: 'Common', uncommon: 'Uncommon', rare: 'Rare', legendary: 'Legendary' };
  var isClothing = currentCategory === 'clothing';

  // INEFFICIENCY: Template built with repeated string concatenation
  var html = '';
  html += '<span class="modal-emoji">' + item.emoji + '</span>';
  html += '<div class="modal-title-zh">' + item.name + '</div>';
  html += '<div class="modal-title-en">' + item.effect + '</div>';
  html += '<div class="modal-row"><span class="modal-label">Effect</span><span class="modal-val">' + item.effect + '</span></div>';
  if (isClothing) {
    html += '<div class="modal-row"><span class="modal-label">Defense</span><span class="modal-val">' + item.defense + ' ★</span></div>';
    html += '<div class="modal-row"><span class="modal-label">Set</span><span class="modal-val">' + item.set + '</span></div>';
  } else if (item.hearts > 0) {
    var heartStr = '';
    for (var h = 0; h < item.hearts; h++) heartStr += '❤️'; // INEFFICIENCY: loop to build string
    html += '<div class="modal-row"><span class="modal-label">Restores</span><span class="modal-val">' + heartStr + ' (' + item.hearts + ')</span></div>';
  }
  html += '<div class="modal-row"><span class="modal-label">Rarity</span>';
  html += '<span class="rarity-badge badge-' + item.rarity + '">' + (rarityMap[item.rarity] || item.rarity) + '</span></div>';

  // Add sparkle rows to modal (decorative, no function)
  $('#modal .modal-sparkle-top').html('✨ ⭐ 💫 ⭐ ✨');
  $('#modal .modal-sparkle-bottom').html('💎 ⚜️ 👑 ⚜️ 💎');

  $('#modal-body').html(html);
  $('#modal-overlay').removeAttr('hidden');

  // INEFFICIENCY: anime.js modal entrance animation on every open
  if (window.anime) {
    anime({
      targets: '#modal',
      scale:    [0.8, 1],
      opacity:  [0, 1],
      duration: 500,
      easing:   'easeOutElastic(1, .6)'
    });
    anime({
      targets: '.modal-emoji',
      rotate:  ['-20deg', '0deg'],
      scale:   [0.5, 1],
      duration: 700,
      easing:  'easeOutBounce'
    });
  }
}

function closeModal() {
  $('#modal-overlay').attr('hidden', true);
}

$('#modal-close').on('click', closeModal);
$('#modal-overlay').on('click', closeModal);
$(document).on('keydown', function(e) { if (e.key === 'Escape') closeModal(); });

// =====================================================================
// INEFFICIENCY 6: Search triggers full re-render on every keypress
// =====================================================================
$('#search-input').on('input', function() {
  searchQuery = $(this).val().trim();
  renderGrid(); // full DOM rebuild on every keystroke
});
$('#rarity-filter').on('change', function() {
  rarityFilter = $(this).val();
  renderGrid();
});

// =====================================================================
// INEFFICIENCY 7: Performance footer — queries DOM + resources repeatedly
// =====================================================================
$(window).on('load', function() {
  // INEFFICIENCY: Measuring performance inside load callback that also recalculates
  setTimeout(function() {
    var nav    = performance.getEntriesByType('navigation')[0];
    var res    = performance.getEntriesByType('resource');
    var totalKb = (res.reduce(function(s, r) { return s + (r.decodedBodySize || r.transferSize || 0); }, 0) / 1024).toFixed(1);
    var loadMs  = nav ? nav.loadEventEnd.toFixed(0) : '?';
    var emissions = (parseFloat(totalKb) * 0.00079).toFixed(4);
    $('#perf-footer').text(
      'Page load: ' + loadMs + 'ms | Requests: ' + res.length + ' | Page Weight: ' + totalKb + ' KB | Estimated Emissions: ' + emissions + ' g CO₂e'
    );
  }, 500);
});

// =====================================================================
// INEFFICIENCY 8: Unused background tasks running forever
// =====================================================================
// Continuously recalculates DOM node count for no display purpose
setInterval(function() {
  var _ = document.querySelectorAll('.item-card').length;
}, 200);

// Redundant sparkle recreation every 30s
setInterval(function() {
  document.getElementById('sparkles-container').innerHTML = '';
  createSparkles();
}, 30000);

// =====================================================================
// Init
// =====================================================================
$(document).ready(function() {
  renderNav();
  renderGrid();
});
