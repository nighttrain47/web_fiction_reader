/* =========================================================
   Văn Khố — Library Homepage Controller (Blogpost / Note Archive)
   ========================================================= */
(function () {
  'use strict';

  var state = {
    site: { title: 'Văn Khố', subtitle: 'Tủ truyện chữ & bản dịch tuyển chọn', wordsPerMinute: 230 },
    stories: [],
    query: '',
    fandom: 'all',
    author: 'all',
    pairing: 'all',
    length: 'all',
    sort: 'default',
    grouped: false
  };

  var els = {
    themeToggle: document.getElementById('themeToggle'),
    siteTitle: document.getElementById('siteTitle'),
    siteSubtitle: document.getElementById('siteSubtitle'),
    siteStats: document.getElementById('siteStats'),
    searchInput: document.getElementById('searchInput'),
    searchClearBtn: document.getElementById('searchClearBtn'),
    fandomPills: document.getElementById('fandomPills'),
    authorFilter: document.getElementById('authorFilter'),
    pairingFilter: document.getElementById('pairingFilter'),
    lengthFilter: document.getElementById('lengthFilter'),
    sortSelect: document.getElementById('sortSelect'),
    seriesToggleBtn: document.getElementById('seriesToggleBtn'),
    randomStoryBtn: document.getElementById('randomStoryBtn'),
    resultsMeta: document.getElementById('resultsMeta'),
    storyGrid: document.getElementById('storyGrid'),
    emptyState: document.getElementById('emptyState'),
    emptyMessage: document.getElementById('emptyMessage'),
    resetFiltersBtn: document.getElementById('resetFiltersBtn')
  };

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeText(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  function formatNumber(n) {
    return Number(n || 0).toLocaleString('vi-VN');
  }

  function estimateMinutes(words) {
    var wpm = state.site.wordsPerMinute || 230;
    return Math.max(1, Math.round((words || 0) / wpm));
  }

  function getStoryAccent(story) {
    var isDark = VKStorage.getTheme() === 'dark';
    return isDark ? (story.accentDark || story.accent) : story.accent;
  }

  var MOON_SVG = '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />';
  var SUN_SVG =
    '<circle cx="12" cy="12" r="4" />' +
    '<path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />';

  function updateThemeButton() {
    var isDark = VKStorage.getTheme() === 'dark';
    var iconEl = els.themeToggle.querySelector('.ctrl-icon');
    if (iconEl) iconEl.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    els.themeToggle.querySelector('.ctrl-label').textContent = isDark ? 'Sáng' : 'Đêm';
  }

  function getSeriesBaseTitle(title) {
    return String(title || '')
      .replace(/:\s*\d+$/i, '')
      .replace(/\s*\(\d+\)$/i, '')
      .replace(/\s*\(Quyển\s+[^)]+\)$/i, '')
      .trim();
  }

  function computeSeriesMap(stories) {
    var groups = {};
    stories.forEach(function (s) {
      var key = [s.author || '', s.fandom || '', getSeriesBaseTitle(s.title)].join('::');
      if (!groups[key]) groups[key] = [];
      groups[key].push(s);
    });
    var map = {};
    Object.keys(groups).forEach(function (key) {
      var arr = groups[key];
      if (arr.length > 1) {
        arr.forEach(function (s, idx) {
          map[s.id] = { key: key, part: idx + 1, total: arr.length, items: arr, baseTitle: getSeriesBaseTitle(s.title) };
        });
      }
    });
    return map;
  }

  function updateSeriesToggleUI() {
    if (!els.seriesToggleBtn) return;
    els.seriesToggleBtn.classList.toggle('is-active', state.grouped);
    els.seriesToggleBtn.setAttribute('aria-pressed', String(state.grouped));
  }

  function syncUrlState() {
    if (!window.history || !window.history.replaceState) return;
    var params = new URLSearchParams();
    if (state.query.trim()) params.set('q', state.query.trim());
    if (state.fandom !== 'all') params.set('fandom', state.fandom);
    if (state.author !== 'all') params.set('author', state.author);
    if (state.pairing !== 'all') params.set('pairing', state.pairing);
    if (state.length !== 'all') params.set('length', state.length);
    if (state.sort !== 'default') params.set('sort', state.sort);
    if (state.grouped) params.set('grouped', '1');
    var qs = params.toString();
    var nextUrl = window.location.pathname + (qs ? '?' + qs : '');
    window.history.replaceState(null, '', nextUrl);
  }

  function applyUrlState() {
    var params = new URLSearchParams(window.location.search);
    var q = params.get('q');
    var fandom = params.get('fandom');
    var author = params.get('author');
    var pairing = params.get('pairing');
    var length = params.get('length');
    var sort = params.get('sort');
    var grouped = params.get('grouped');

    if (q) {
      state.query = q;
      els.searchInput.value = q;
    }
    if (fandom && state.stories.some(function (s) { return s.fandom === fandom; })) {
      state.fandom = fandom;
    }
    if (author && state.stories.some(function (s) { return s.author === author; })) {
      state.author = author;
      els.authorFilter.value = author;
    }
    if (pairing && state.stories.some(function (s) { return s.pairing === pairing; })) {
      state.pairing = pairing;
    }
    if (length && ['short', 'medium', 'long'].indexOf(length) !== -1 && els.lengthFilter) {
      state.length = length;
      els.lengthFilter.value = length;
    }
    if (sort && ['short', 'long', 'title'].indexOf(sort) !== -1) {
      state.sort = sort;
      els.sortSelect.value = sort;
    }
    if (grouped === '1') {
      state.grouped = true;
    }
    updateSeriesToggleUI();
    if (els.searchClearBtn) {
      els.searchClearBtn.hidden = !state.query;
    }
  }

  function renderHeaderStats() {
    var totalStories = state.stories.length;
    var totalWords = state.stories.reduce(function (sum, s) { return sum + (s.words || 0); }, 0);
    var fandomCount = [];
    state.stories.forEach(function (s) {
      if (s.fandom && fandomCount.indexOf(s.fandom) === -1) fandomCount.push(s.fandom);
    });

    els.siteTitle.textContent = state.site.title || 'Văn Khố';
    els.siteSubtitle.textContent = state.site.subtitle || '';
    document.title = (state.site.title || 'Văn Khố') + ' — Tủ Truyện Chữ';

    els.siteStats.innerHTML =
      '<span>' + totalStories + ' bài viết</span>' +
      '<span class="stat-dot">·</span>' +
      '<span>' + fandomCount.length + ' fandom</span>' +
      '<span class="stat-dot">·</span>' +
      '<span>' + formatNumber(totalWords) + ' từ</span>';
  }

  function populateFilters() {
    var fandoms = ['all'];
    state.stories.forEach(function (s) {
      if (s.fandom && fandoms.indexOf(s.fandom) === -1) fandoms.push(s.fandom);
    });

    els.fandomPills.innerHTML = fandoms.map(function (f) {
      var label = f === 'all' ? 'Tất cả' : f;
      var active = state.fandom === f ? ' active' : '';
      return '<button type="button" class="pill-btn' + active + '" data-fandom="' + escapeHtml(f) + '" role="tab" aria-selected="' + (state.fandom === f) + '">' + escapeHtml(label) + '</button>';
    }).join('');

    var authors = [];
    state.stories.forEach(function (s) {
      if (s.author && authors.indexOf(s.author) === -1) authors.push(s.author);
    });
    authors.sort(function (a, b) { return a.localeCompare(b, 'vi'); });

    els.authorFilter.innerHTML = '<option value="all">Mọi tác giả</option>' +
      authors.map(function (a) {
        return '<option value="' + escapeHtml(a) + '">' + escapeHtml(a) + '</option>';
      }).join('');
    if (state.author !== 'all') els.authorFilter.value = state.author;

    populatePairingFilter();
  }

  function populatePairingFilter() {
    if (!els.pairingFilter) return;
    var pairings = [];
    state.stories.forEach(function (s) {
      if (state.fandom !== 'all' && s.fandom !== state.fandom) return;
      if (s.pairing && pairings.indexOf(s.pairing) === -1) pairings.push(s.pairing);
    });
    pairings.sort(function (a, b) { return a.localeCompare(b, 'vi'); });

    if (state.pairing !== 'all' && pairings.indexOf(state.pairing) === -1) {
      state.pairing = 'all';
    }

    els.pairingFilter.innerHTML = '<option value="all">Mọi pairing</option>' +
      pairings.map(function (p) {
        return '<option value="' + escapeHtml(p) + '">' + escapeHtml(p) + '</option>';
      }).join('');
    els.pairingFilter.value = state.pairing;
  }

  function getFilteredStories() {
    var q = normalizeText(state.query.trim());

    var list = state.stories.filter(function (s) {
      if (state.fandom !== 'all' && s.fandom !== state.fandom) return false;
      if (state.author !== 'all' && s.author !== state.author) return false;
      if (state.pairing !== 'all' && s.pairing !== state.pairing) return false;

      if (state.length !== 'all') {
        var mins = estimateMinutes(s.words);
        if (state.length === 'short' && mins >= 10) return false;
        if (state.length === 'medium' && (mins < 10 || mins > 25)) return false;
        if (state.length === 'long' && mins <= 25) return false;
      }

      if (q) {
        var haystack = normalizeText(
          [s.title, s.originalTitle, s.author, s.fandom, s.pairing, s.excerpt].join(' ')
        );
        if (haystack.indexOf(q) === -1) return false;
      }
      return true;
    });

    if (state.sort === 'short') {
      list.sort(function (a, b) { return (a.words || 0) - (b.words || 0); });
    } else if (state.sort === 'long') {
      list.sort(function (a, b) { return (b.words || 0) - (a.words || 0); });
    } else if (state.sort === 'title') {
      list.sort(function (a, b) { return a.title.localeCompare(b.title, 'vi'); });
    }

    return list;
  }

  function buildDisplayEntries(list, seriesMap) {
    if (!state.grouped) {
      return list.map(function (s) {
        return { story: s, series: seriesMap[s.id] || null, isGroupedCard: false };
      });
    }
    var seenKeys = {};
    var entries = [];
    list.forEach(function (s) {
      var ser = seriesMap[s.id];
      if (!ser) {
        entries.push({ story: s, series: null, isGroupedCard: false });
        return;
      }
      if (seenKeys[ser.key]) return;
      seenKeys[ser.key] = true;
      entries.push({ story: ser.items[0], series: ser, isGroupedCard: true });
    });
    return entries;
  }

  function renderGrid() {
    var list = getFilteredStories();
    var seriesMap = computeSeriesMap(state.stories);
    var entries = buildDisplayEntries(list, seriesMap);

    if (list.length === state.stories.length) {
      els.resultsMeta.textContent = state.grouped
        ? 'Hiển thị ' + entries.length + ' bộ / bài viết (' + list.length + ' phần)'
        : 'Hiển thị tất cả ' + list.length + ' bài viết';
    } else {
      els.resultsMeta.textContent = state.grouped
        ? 'Tìm thấy ' + entries.length + ' bộ / bài viết (' + list.length + ' phần)'
        : 'Tìm thấy ' + list.length + ' / ' + state.stories.length + ' bài viết';
    }

    if (entries.length === 0) {
      els.storyGrid.innerHTML = '';
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.storyGrid.innerHTML = entries.map(function (entry) {
      var story = entry.story;
      var ser = entry.series;
      var accent = getStoryAccent(story);
      var displayWords = entry.isGroupedCard
        ? ser.items.reduce(function (sum, item) { return sum + (item.words || 0); }, 0)
        : story.words;
      var mins = estimateMinutes(displayWords);

      var extras = [];
      if (ser) {
        extras.push('<span class="extra-tag">' + (entry.isGroupedCard ? ('Bộ ' + ser.total + ' phần') : ('Phần ' + ser.part + '/' + ser.total)) + '</span>');
      }
      if (story.originalPath) extras.push('<span class="extra-tag">Bản gốc</span>');
      if (story.originalImages && story.originalImages.length) {
        extras.push('<span class="extra-tag">' + story.originalImages.length + ' ảnh gốc</span>');
      }

      var displayTitle = entry.isGroupedCard ? ser.baseTitle : story.title;
      var displayOrig = entry.isGroupedCard && story.originalTitle
        ? getSeriesBaseTitle(story.originalTitle)
        : story.originalTitle;

      var seriesLinksHtml = entry.isGroupedCard
        ? '<div class="series-parts" aria-label="Chọn phần">' +
            ser.items.map(function (partStory, idx) {
              return '<a class="series-part-link" href="reader.html?id=' + encodeURIComponent(partStory.id) + '">Phần ' + (idx + 1) + '</a>';
            }).join('') +
          '</div>'
        : '';

      return (
        '<article class="story-card" style="--card-accent:' + escapeHtml(accent) + '">' +
          '<a class="story-card-main" href="reader.html?id=' + encodeURIComponent(story.id) + '">' +
            '<div class="card-top">' +
              '<span class="card-fandom">' + escapeHtml(story.fandom) + '</span>' +
              '<span class="card-read-time">~' + mins + ' phút</span>' +
            '</div>' +
            (displayOrig ? '<div class="card-orig-title">' + escapeHtml(displayOrig) + '</div>' : '') +
            '<h2 class="card-title">' + escapeHtml(displayTitle) + '</h2>' +
            '<div class="card-meta">' +
              '<span>' + escapeHtml(story.author) + '</span>' +
              (story.pairing ? '<span class="dot">·</span><span>' + escapeHtml(story.pairing) + '</span>' : '') +
            '</div>' +
            (story.excerpt ? '<p class="card-excerpt">“' + escapeHtml(story.excerpt) + '”</p>' : '') +
            '<div class="card-footer">' +
              '<span>' + formatNumber(displayWords) + ' từ</span>' +
              (extras.length ? '<div class="card-extras">' + extras.join('') + '</div>' : '') +
            '</div>' +
          '</a>' +
          seriesLinksHtml +
        '</article>'
      );
    }).join('');
  }

  function bindEvents() {
    els.themeToggle.addEventListener('click', function () {
      VKStorage.toggleTheme();
      updateThemeButton();
      renderGrid();
    });

    els.searchInput.addEventListener('input', function (e) {
      state.query = e.target.value;
      if (els.searchClearBtn) els.searchClearBtn.hidden = !state.query;
      syncUrlState();
      renderGrid();
    });

    if (els.searchClearBtn) {
      els.searchClearBtn.addEventListener('click', function () {
        state.query = '';
        els.searchInput.value = '';
        els.searchClearBtn.hidden = true;
        els.searchInput.focus();
        syncUrlState();
        renderGrid();
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
        if (tag !== 'input' && tag !== 'textarea' && tag !== 'select') {
          e.preventDefault();
          els.searchInput.focus();
        }
      } else if (e.key === 'Escape' && document.activeElement === els.searchInput && state.query) {
        state.query = '';
        els.searchInput.value = '';
        if (els.searchClearBtn) els.searchClearBtn.hidden = true;
        syncUrlState();
        renderGrid();
      }
    });

    els.fandomPills.addEventListener('click', function (e) {
      var btn = e.target.closest('.pill-btn');
      if (!btn) return;
      state.fandom = btn.getAttribute('data-fandom');
      els.fandomPills.querySelectorAll('.pill-btn').forEach(function (b) {
        var isActive = b === btn;
        b.classList.toggle('active', isActive);
        b.setAttribute('aria-selected', String(isActive));
      });
      populatePairingFilter();
      syncUrlState();
      renderGrid();
    });

    els.authorFilter.addEventListener('change', function (e) {
      state.author = e.target.value;
      syncUrlState();
      renderGrid();
    });

    if (els.pairingFilter) {
      els.pairingFilter.addEventListener('change', function (e) {
        state.pairing = e.target.value;
        syncUrlState();
        renderGrid();
      });
    }

    if (els.lengthFilter) {
      els.lengthFilter.addEventListener('change', function (e) {
        state.length = e.target.value;
        syncUrlState();
        renderGrid();
      });
    }

    els.sortSelect.addEventListener('change', function (e) {
      state.sort = e.target.value;
      syncUrlState();
      renderGrid();
    });

    if (els.seriesToggleBtn) {
      els.seriesToggleBtn.addEventListener('click', function () {
        state.grouped = !state.grouped;
        updateSeriesToggleUI();
        syncUrlState();
        renderGrid();
      });
    }

    if (els.randomStoryBtn) {
      els.randomStoryBtn.addEventListener('click', function () {
        var pool = getFilteredStories();
        if (!pool.length) pool = state.stories;
        if (!pool.length) return;
        var pick = pool[Math.floor(Math.random() * pool.length)];
        window.location.href = 'reader.html?id=' + encodeURIComponent(pick.id);
      });
    }

    els.resetFiltersBtn.addEventListener('click', function () {
      state.query = '';
      state.fandom = 'all';
      state.author = 'all';
      state.pairing = 'all';
      state.length = 'all';
      state.sort = 'default';
      els.searchInput.value = '';
      if (els.searchClearBtn) els.searchClearBtn.hidden = true;
      els.authorFilter.value = 'all';
      if (els.pairingFilter) els.pairingFilter.value = 'all';
      if (els.lengthFilter) els.lengthFilter.value = 'all';
      els.sortSelect.value = 'default';
      populateFilters();
      syncUrlState();
      renderGrid();
    });
  }

  function init() {
    VKStorage.setTheme(VKStorage.getTheme());
    updateThemeButton();
    bindEvents();

    fetch('data/stories.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (data.site) state.site = data.site;
        state.stories = Array.isArray(data.stories) ? data.stories : [];
        populateFilters();
        applyUrlState();
        populateFilters();
        renderHeaderStats();
        renderGrid();
      })
      .catch(function (err) {
        console.error('Failed to load stories.json:', err);
        els.emptyState.hidden = false;
        els.resetFiltersBtn.hidden = true;
        els.emptyMessage.innerHTML =
          'Không thể nạp danh sách bài viết (<code>data/stories.json</code>).<br />' +
          'Nếu bạn đang mở trực tiếp bằng <code>file://</code>, hãy chạy qua local server (ví dụ <code>python -m http.server</code>) hoặc triển khai lên GitHub Pages.';
      });
  }

  init();
})();
