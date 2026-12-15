/* =========================================================
   Văn Khố — Integrated Story Reader (preserves per-story vibe)
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var currentStory = null;
  var galleryIndex = 0;
  var lastScrollY = 0;

  var els = {
    vibeStyle: document.getElementById('story-vibe-style'),
    progressBar: document.getElementById('progressBar'),
    readerBack: document.querySelector('.reader-back'),
    controlsBar: document.querySelector('.controls'),
    fontDec: document.getElementById('fontDec'),
    fontInc: document.getElementById('fontInc'),
    widthToggle: document.getElementById('widthToggle'),
    leadingToggle: document.getElementById('leadingToggle'),
    themeToggle: document.getElementById('themeToggle'),
    loading: document.getElementById('readerLoading'),
    errorBox: document.getElementById('readerError'),
    errorMsg: document.getElementById('readerErrorMsg'),
    directFallbackLink: document.getElementById('directFallbackLink'),
    storyMount: document.getElementById('storyMount'),
    footer: document.getElementById('readerFooter'),
    originalDocLink: document.getElementById('originalDocLink'),
    openGalleryBtn: document.getElementById('openGalleryBtn'),
    standaloneLink: document.getElementById('standaloneLink'),
    prevStoryLink: document.getElementById('prevStoryLink'),
    nextStoryLink: document.getElementById('nextStoryLink'),
    scrollTopBtn: document.getElementById('scrollTopBtn'),
    galleryModal: document.getElementById('galleryModal'),
    galleryBackdrop: document.getElementById('galleryBackdrop'),
    galleryCounter: document.getElementById('galleryCounter'),
    galleryImg: document.getElementById('galleryImg'),
    galleryCloseBtn: document.getElementById('galleryCloseBtn'),
    galleryPrevBtn: document.getElementById('galleryPrevBtn'),
    galleryNextBtn: document.getElementById('galleryNextBtn')
  };

  function getQueryParam(name) {
    var params = new URLSearchParams(window.location.search);
    return params.get(name);
  }

  function updateThemeButton() {
    var isDark = VKStorage.getTheme() === 'dark';
    els.themeToggle.textContent = isDark ? 'Sáng' : 'Đêm';
  }

  function applyFontSize(size) {
    var clamped = VKStorage.setFontSize(size);
    root.style.setProperty('--font-size', clamped + 'px');
  }

  var WIDTH_LABELS = { narrow: 'Hẹp', medium: 'Vừa', wide: 'Rộng' };
  var WIDTH_ORDER = ['narrow', 'medium', 'wide'];

  function applyWidth(widthVal) {
    var w = VKStorage.setWidth(widthVal);
    root.setAttribute('data-width', w);
    if (els.widthToggle) {
      els.widthToggle.textContent = WIDTH_LABELS[w] || 'Vừa';
    }
  }

  function applyLeading(leadingVal) {
    var l = VKStorage.setLeading(leadingVal);
    root.setAttribute('data-leading', l);
    if (els.leadingToggle) {
      els.leadingToggle.textContent = l === 'relaxed' ? 'Thoáng' : 'Giãn';
      els.leadingToggle.classList.toggle('is-active', l === 'relaxed');
    }
  }

  function computeScrollPercent() {
    var scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
    var docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (docHeight <= 0) return 0;
    return Math.min(100, Math.max(0, (scrollTop / docHeight) * 100));
  }

  function setFloatingBarsHidden(hidden) {
    if (els.readerBack) els.readerBack.classList.toggle('is-hidden', hidden);
    if (els.controlsBar) els.controlsBar.classList.toggle('is-hidden', hidden);
  }

  function handleScroll() {
    var scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    var pct = computeScrollPercent();
    els.progressBar.style.width = pct + '%';
    els.scrollTopBtn.hidden = scrollY < 420;

    // Auto-hide floating bars when scrolling down on mobile/narrow screens
    if (window.innerWidth <= 900) {
      var delta = scrollY - lastScrollY;
      if (scrollY <= 80 || pct >= 98) {
        setFloatingBarsHidden(false);
      } else if (delta > 12) {
        setFloatingBarsHidden(true);
      } else if (delta < -8) {
        setFloatingBarsHidden(false);
      }
    } else {
      setFloatingBarsHidden(false);
    }
    lastScrollY = scrollY;
  }

  function showError(message, fallbackHref) {
    els.loading.hidden = true;
    els.errorBox.hidden = false;
    els.errorMsg.innerHTML = message;
    if (fallbackHref) {
      els.directFallbackLink.href = fallbackHref;
      els.directFallbackLink.hidden = false;
    }
  }

  function setupGallery(images) {
    if (!images || !images.length) return;
    els.openGalleryBtn.hidden = false;
    els.openGalleryBtn.textContent = 'Xem ảnh nguyên tác (' + images.length + ')';

    function renderImage() {
      var src = VKStorage.encodePath(images[galleryIndex]);
      els.galleryImg.src = src;
      els.galleryCounter.textContent = (galleryIndex + 1) + ' / ' + images.length;
    }

    function openGallery() {
      galleryIndex = 0;
      renderImage();
      els.galleryModal.hidden = false;
      document.body.style.overflow = 'hidden';
    }

    function closeGallery() {
      els.galleryModal.hidden = true;
      document.body.style.overflow = '';
    }

    els.openGalleryBtn.addEventListener('click', openGallery);
    els.galleryCloseBtn.addEventListener('click', closeGallery);
    els.galleryBackdrop.addEventListener('click', closeGallery);

    els.galleryPrevBtn.addEventListener('click', function () {
      galleryIndex = (galleryIndex - 1 + images.length) % images.length;
      renderImage();
    });

    els.galleryNextBtn.addEventListener('click', function () {
      galleryIndex = (galleryIndex + 1) % images.length;
      renderImage();
    });

    document.addEventListener('keydown', function (e) {
      if (els.galleryModal.hidden) return;
      if (e.key === 'Escape') closeGallery();
      if (e.key === 'ArrowLeft') {
        galleryIndex = (galleryIndex - 1 + images.length) % images.length;
        renderImage();
      }
      if (e.key === 'ArrowRight') {
        galleryIndex = (galleryIndex + 1) % images.length;
        renderImage();
      }
    });
  }

  function getSeriesBaseTitle(title) {
    return String(title || '')
      .replace(/:\s*\d+$/i, '')
      .replace(/\s*\(\d+\)$/i, '')
      .replace(/\s*\(Quyển\s+[^)]+\)$/i, '')
      .trim();
  }

  function getNavDirectionLabel(cur, target, isNext) {
    var sameAuthor = cur && target && cur.author === target.author;
    var sameFandom = cur && target && cur.fandom === target.fandom;
    var sameSeries = sameAuthor && sameFandom && getSeriesBaseTitle(cur.title) === getSeriesBaseTitle(target.title);

    if (sameSeries) return isNext ? 'Phần tiếp theo →' : '← Phần trước';
    if (sameFandom) return isNext ? 'Cùng fandom →' : '← Cùng fandom';
    return isNext ? 'Bài tiếp theo →' : '← Bài trước';
  }

  function setupNavigation(stories, index) {
    var cur = stories[index];
    var prev = index > 0 ? stories[index - 1] : null;
    var next = index < stories.length - 1 ? stories[index + 1] : null;

    if (prev) {
      els.prevStoryLink.href = 'reader.html?id=' + encodeURIComponent(prev.id);
      els.prevStoryLink.querySelector('.nav-dir').textContent = getNavDirectionLabel(cur, prev, false);
      els.prevStoryLink.querySelector('.nav-title').textContent = prev.title;
      els.prevStoryLink.hidden = false;
    }

    if (next) {
      els.nextStoryLink.href = 'reader.html?id=' + encodeURIComponent(next.id);
      els.nextStoryLink.querySelector('.nav-dir').textContent = getNavDirectionLabel(cur, next, true);
      els.nextStoryLink.querySelector('.nav-title').textContent = next.title;
      els.nextStoryLink.hidden = false;
    }
  }

  function resolveRelativeStoryPath(baseStoryPath, href) {
    if (!href || /^(https?:|mailto:|tel:|#|javascript:)/i.test(href)) return null;
    var cleanHref = href.split('#')[0].split('?')[0];
    if (!cleanHref || !/\.html?$/i.test(cleanHref)) return null;

    var baseParts = String(baseStoryPath || '').split('/');
    baseParts.pop(); // remove filename
    var relParts = cleanHref.split('/');

    for (var i = 0; i < relParts.length; i++) {
      var part = relParts[i];
      if (!part || part === '.') continue;
      if (part === '..') {
        if (baseParts.length) baseParts.pop();
      } else {
        baseParts.push(part);
      }
    }
    return baseParts.join('/');
  }

  function rewriteInternalStoryLinks(container, baseStoryPath, stories) {
    if (!container || !Array.isArray(stories)) return;
    var byPath = {};
    for (var i = 0; i < stories.length; i++) {
      if (stories[i] && stories[i].path) {
        byPath[stories[i].path] = stories[i];
      }
    }

    var links = container.querySelectorAll('a[href]');
    for (var j = 0; j < links.length; j++) {
      var a = links[j];
      var resolved = resolveRelativeStoryPath(baseStoryPath, a.getAttribute('href'));
      if (resolved && byPath[resolved]) {
        a.setAttribute('href', 'reader.html?id=' + encodeURIComponent(byPath[resolved].id));
      }
    }
  }

  function injectSeriesSwitcher(container, story, stories) {
    if (!container || !story || !Array.isArray(stories)) return;
    var base = getSeriesBaseTitle(story.title);
    var parts = stories.filter(function (s) {
      return s.author === story.author && s.fandom === story.fandom && getSeriesBaseTitle(s.title) === base;
    });
    if (parts.length <= 1) return;

    var nav = document.createElement('nav');
    nav.className = 'series-switcher';
    nav.setAttribute('aria-label', 'Chọn phần trong bộ');

    var label = document.createElement('span');
    label.className = 'series-switcher-label';
    label.textContent = 'Bộ ' + parts.length + ' phần:';
    nav.appendChild(label);

    parts.forEach(function (part, idx) {
      var a = document.createElement('a');
      a.className = 'series-switcher-link' + (part.id === story.id ? ' is-current' : '');
      a.href = 'reader.html?id=' + encodeURIComponent(part.id);
      a.textContent = 'Phần ' + (idx + 1);
      if (part.id === story.id) a.setAttribute('aria-current', 'page');
      nav.appendChild(a);
    });

    var header = container.querySelector('.book-header');
    if (header && header.parentNode) {
      header.parentNode.insertBefore(nav, header.nextSibling);
    }
  }

  function loadStory(story, stories, index) {
    currentStory = story;
    var encodedUrl = VKStorage.encodePath(story.path);

    els.standaloneLink.href = encodedUrl;
    if (story.originalPath) {
      els.originalDocLink.href = VKStorage.encodePath(story.originalPath);
      els.originalDocLink.hidden = false;
    }
    if (story.originalImages && story.originalImages.length) {
      setupGallery(story.originalImages);
    }

    fetch(encodedUrl)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (htmlText) {
        var parser = new DOMParser();
        var doc = parser.parseFromString(htmlText, 'text/html');

        // Preserve data-vibe attribute from original HTML
        var origVibe = doc.documentElement.getAttribute('data-vibe') || story.vibe;
        if (origVibe) {
          root.setAttribute('data-vibe', origVibe);
        }

        // Preserve bespoke per-story stylesheet
        var styles = Array.prototype.slice.call(doc.querySelectorAll('head style'));
        els.vibeStyle.textContent = styles.map(function (s) { return s.textContent; }).join('\n');

        // Re-apply user's saved font size over story default
        applyFontSize(VKStorage.getFontSize());

        // Mount the exact .book-sheet content
        var sheet = doc.querySelector('main.book-sheet') || doc.querySelector('.book-sheet');
        if (!sheet) {
          throw new Error('Không tìm thấy nội dung .book-sheet trong tệp nguồn.');
        }

        document.title = story.title + ' — ' + story.author + ' · Văn Khố';
        els.storyMount.innerHTML = '';
        els.storyMount.appendChild(document.importNode(sheet, true));

        injectSeriesSwitcher(els.storyMount, story, stories);
        rewriteInternalStoryLinks(els.storyMount, story.path, stories);

        els.loading.hidden = true;
        els.footer.hidden = false;

        setupNavigation(stories, index);
      })
      .catch(function (err) {
        console.error('Failed to load story:', err);
        showError(
          'Không thể nạp nội dung truyện <strong>' + story.title + '</strong>.<br />' +
          'Bạn có thể mở trực tiếp file HTML gốc bên dưới hoặc chạy trang qua HTTP server / GitHub Pages.',
          encodedUrl
        );
      });
  }

  function bindControls() {
    els.fontDec.addEventListener('click', function () {
      applyFontSize(VKStorage.getFontSize() - 1);
    });

    els.fontInc.addEventListener('click', function () {
      applyFontSize(VKStorage.getFontSize() + 1);
    });

    if (els.widthToggle) {
      els.widthToggle.addEventListener('click', function () {
        var cur = VKStorage.getWidth();
        var next = WIDTH_ORDER[(WIDTH_ORDER.indexOf(cur) + 1) % WIDTH_ORDER.length];
        applyWidth(next);
      });
    }

    if (els.leadingToggle) {
      els.leadingToggle.addEventListener('click', function () {
        var cur = VKStorage.getLeading();
        applyLeading(cur === 'relaxed' ? 'normal' : 'relaxed');
      });
    }

    els.themeToggle.addEventListener('click', function () {
      VKStorage.toggleTheme();
      updateThemeButton();
    });

    els.scrollTopBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('scroll', handleScroll, { passive: true });

    document.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (els.galleryModal && !els.galleryModal.hidden) return;
      var tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === '[' || e.key === '-') {
        applyFontSize(VKStorage.getFontSize() - 1);
      } else if (e.key === ']' || e.key === '=') {
        applyFontSize(VKStorage.getFontSize() + 1);
      } else if (e.key === 't' || e.key === 'T') {
        VKStorage.toggleTheme();
        updateThemeButton();
      }
    });
  }

  function init() {
    VKStorage.setTheme(VKStorage.getTheme());
    updateThemeButton();
    applyFontSize(VKStorage.getFontSize());
    applyWidth(VKStorage.getWidth());
    applyLeading(VKStorage.getLeading());
    bindControls();

    var storyId = getQueryParam('id');
    if (!storyId) {
      showError('Thiếu mã tác phẩm trên đường dẫn.');
      return;
    }

    fetch('data/stories.json')
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var stories = Array.isArray(data.stories) ? data.stories : [];
        var idx = stories.findIndex(function (s) { return s.id === storyId; });
        if (idx === -1) {
          showError('Không tìm thấy tác phẩm có mã <code>' + storyId + '</code> trong thư viện.');
          return;
        }
        loadStory(stories[idx], stories, idx);
      })
      .catch(function (err) {
        console.error('Failed to load manifest:', err);
        showError('Không thể nạp <code>data/stories.json</code>. Hãy mở trang qua HTTP server hoặc GitHub Pages.');
      });
  }

  init();
})();
