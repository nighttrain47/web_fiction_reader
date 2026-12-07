/* =========================================================
   Văn Khố — Library Homepage Controller
   ========================================================= */
(function () {
  'use strict';

  var state = {
    site: { title: 'Văn Khố', subtitle: 'Tủ truyện chữ & bản dịch tuyển chọn', wordsPerMinute: 230 },
    stories: [],
    query: '',
    fandom: 'all',
    author: 'all',
    status: 'all',
    sort: 'default'
  };

  var els = {
    themeToggle: document.getElementById('themeToggle'),
    siteTitle: document.getElementById('siteTitle'),
    siteSubtitle: document.getElementById('siteSubtitle'),
    siteStats: document.getElementById('siteStats'),
    continueSection: document.getElementById('continueSection'),
    continueCard: document.getElementById('continueCard'),
    searchInput: document.getElementById('searchInput'),
    fandomPills: document.getElementById('fandomPills'),
    authorFilter: document.getElementById('authorFilter'),
    statusFilter: document.getElementById('statusFilter'),
    sortSelect: document.getElementById('sortSelect'),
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

  function getStoryStatus(storyId) {
    var prog = VKStorage.getStoryProgress(storyId);
    if (!prog) return { key: 'unread', percent: 0, label: '' };
    if (prog.finished) return { key: 'finished', percent: 100, label: 'Đã đọc' };
    if (prog.percent > 2) return { key: 'reading', percent: prog.percent, label: 'Đang đọc · ' + prog.percent + '%' };
    return { key: 'unread', percent: 0, label: '' };
  }

  function updateThemeButton() {
    var isDark = VKStorage.getTheme() === 'dark';
    els.themeToggle.querySelector('.ctrl-icon').textContent = isDark ? '☀' : '☾';
    els.themeToggle.querySelector('.ctrl-label').textContent = isDark ? 'Sáng' : 'Đêm';
  }

  function renderHeaderStats() {
    var totalStories = state.stories.length;
    var totalWords = state.stories.reduce(function (sum, s) { return sum + (s.words || 0); }, 0);
    var finishedCount = state.stories.filter(function (s) {
      var p = VKStorage.getStoryProgress(s.id);
      return p && p.finished;
    }).length;

    els.siteTitle.textContent = state.site.title || 'Văn Khố';
    els.siteSubtitle.textContent = state.site.subtitle || '';
    document.title = (state.site.title || 'Văn Khố') + ' — Tủ Truyện Chữ';

    els.siteStats.innerHTML =
      '<span>' + totalStories + ' tác phẩm</span>' +
      '<span class="stat-dot">·</span>' +
      '<span>' + formatNumber(totalWords) + ' từ</span>' +
      '<span class="stat-dot">·</span>' +
      '<span>Đã đọc ' + finishedCount + '/' + totalStories + '</span>';
  }

  function renderContinueReading() {
    var lastId = VKStorage.getLastReadId();
    if (!lastId) {
      els.continueSection.hidden = true;
      return;
    }
    var story = state.stories.find(function (s) { return s.id === lastId; });
    var prog = story ? VKStorage.getStoryProgress(story.id) : null;
    if (!story || !prog || prog.percent <= 0) {
      els.continueSection.hidden = true;
      return;
    }

    var accent = getStoryAccent(story);
    var statusText = prog.finished ? 'Đã đọc xong' : ('Đã đọc ' + prog.percent + '%');
    var ctaText = prog.finished ? 'Đọc lại →' : 'Đọc tiếp →';

    els.continueSection.hidden = false;
    els.continueCard.innerHTML = '';
    els.continueCard.outerHTML =
      '<a id="continueCard" class="continue-card" href="reader.html?id=' + encodeURIComponent(story.id) + '" style="--card-accent:' + escapeHtml(accent) + '">' +
        '<div class="continue-info">' +
          '<div class="continue-title">' + escapeHtml(story.title) + '</div>' +
          '<div class="continue-meta">' + escapeHtml(story.author) + ' · ' + escapeHtml(story.fandom) + ' · ' + statusText + '</div>' +
          '<div class="continue-bar-wrap"><div class="continue-bar-fill" style="width:' + prog.percent + '%"></div></div>' +
        '</div>' +
        '<span class="continue-cta">' + ctaText + '</span>' +
      '</a>';
    els.continueCard = document.getElementById('continueCard');
  }

  function populateFilters() {
    // Fandom pills
    var fandoms = ['all'];
    state.stories.forEach(function (s) {
      if (s.fandom && fandoms.indexOf(s.fandom) === -1) fandoms.push(s.fandom);
    });

    els.fandomPills.innerHTML = fandoms.map(function (f) {
      var label = f === 'all' ? 'Tất cả' : f;
      var active = state.fandom === f ? ' active' : '';
      return '<button type="button" class="pill-btn' + active + '" data-fandom="' + escapeHtml(f) + '" role="tab" aria-selected="' + (state.fandom === f) + '">' + escapeHtml(label) + '</button>';
    }).join('');

    // Author options
    var authors = [];
    state.stories.forEach(function (s) {
      if (s.author && authors.indexOf(s.author) === -1) authors.push(s.author);
    });
    authors.sort(function (a, b) { return a.localeCompare(b, 'vi'); });

    els.authorFilter.innerHTML = '<option value="all">Mọi tác giả</option>' +
      authors.map(function (a) {
        return '<option value="' + escapeHtml(a) + '">' + escapeHtml(a) + '</option>';
      }).join('');
  }

  function getFilteredStories() {
    var q = normalizeText(state.query.trim());

    var list = state.stories.filter(function (s) {
      if (state.fandom !== 'all' && s.fandom !== state.fandom) return false;
      if (state.author !== 'all' && s.author !== state.author) return false;

      if (state.status !== 'all') {
        var st = getStoryStatus(s.id).key;
        if (st !== state.status) return false;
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

  function renderGrid() {
    var list = getFilteredStories();

    if (list.length === state.stories.length) {
      els.resultsMeta.textContent = 'Hiển thị tất cả ' + list.length + ' tác phẩm';
    } else {
      els.resultsMeta.textContent = 'Tìm thấy ' + list.length + ' / ' + state.stories.length + ' tác phẩm';
    }

    if (list.length === 0) {
      els.storyGrid.innerHTML = '';
      els.emptyState.hidden = false;
      return;
    }

    els.emptyState.hidden = true;
    els.storyGrid.innerHTML = list.map(function (story) {
      var accent = getStoryAccent(story);
      var status = getStoryStatus(story.id);
      var mins = estimateMinutes(story.words);
      var statusBadge = status.label
        ? '<span class="card-status is-' + status.key + '">' + escapeHtml(status.label) + '</span>'
        : '';

      var extras = [];
      if (story.originalPath) extras.push('<span class="extra-tag">Bản gốc</span>');
      if (story.originalImages && story.originalImages.length) {
        extras.push('<span class="extra-tag">' + story.originalImages.length + ' ảnh gốc</span>');
      }

      var progressTrack = status.percent > 0
        ? '<div class="card-progress-track"><div class="card-progress-fill" style="width:' + status.percent + '%"></div></div>'
        : '';

      return (
        '<a class="story-card" href="reader.html?id=' + encodeURIComponent(story.id) + '" style="--card-accent:' + escapeHtml(accent) + '">' +
          '<div class="card-top">' +
            '<span class="card-fandom">' + escapeHtml(story.fandom) + '</span>' +
            statusBadge +
          '</div>' +
          (story.originalTitle ? '<div class="card-orig-title">' + escapeHtml(story.originalTitle) + '</div>' : '') +
          '<h2 class="card-title">' + escapeHtml(story.title) + '</h2>' +
          '<div class="card-meta">' +
            '<span>' + escapeHtml(story.author) + '</span>' +
            (story.pairing ? '<span class="dot">·</span><span>' + escapeHtml(story.pairing) + '</span>' : '') +
          '</div>' +
          (story.excerpt ? '<p class="card-excerpt">“' + escapeHtml(story.excerpt) + '”</p>' : '') +
          '<div class="card-footer">' +
            '<span>' + formatNumber(story.words) + ' từ · ~' + mins + ' phút đọc</span>' +
            (extras.length ? '<div class="card-extras">' + extras.join('') + '</div>' : '') +
          '</div>' +
          progressTrack +
        '</a>'
      );
    }).join('');
  }

  function bindEvents() {
    els.themeToggle.addEventListener('click', function () {
      VKStorage.toggleTheme();
      updateThemeButton();
      renderContinueReading();
      renderGrid();
    });

    els.searchInput.addEventListener('input', function (e) {
      state.query = e.target.value;
      renderGrid();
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
      renderGrid();
    });

    els.authorFilter.addEventListener('change', function (e) {
      state.author = e.target.value;
      renderGrid();
    });

    els.statusFilter.addEventListener('change', function (e) {
      state.status = e.target.value;
      renderGrid();
    });

    els.sortSelect.addEventListener('change', function (e) {
      state.sort = e.target.value;
      renderGrid();
    });

    els.resetFiltersBtn.addEventListener('click', function () {
      state.query = '';
      state.fandom = 'all';
      state.author = 'all';
      state.status = 'all';
      state.sort = 'default';
      els.searchInput.value = '';
      els.authorFilter.value = 'all';
      els.statusFilter.value = 'all';
      els.sortSelect.value = 'default';
      populateFilters();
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
        renderHeaderStats();
        renderContinueReading();
        renderGrid();
      })
      .catch(function (err) {
        console.error('Failed to load stories.json:', err);
        els.emptyState.hidden = false;
        els.resetFiltersBtn.hidden = true;
        els.emptyMessage.innerHTML =
          'Không thể nạp danh sách tác phẩm (<code>data/stories.json</code>).<br />' +
          'Nếu bạn đang mở trực tiếp bằng <code>file://</code>, hãy chạy qua local server (ví dụ <code>python -m http.server</code>) hoặc triển khai lên GitHub Pages.';
      });
  }

  init();
})();
