/* =========================================================
   Văn Khố — Integrated Story Reader (preserves per-story vibe)
   ========================================================= */
(function () {
  'use strict';

  var root = document.documentElement;
  var currentStory = null;
  var galleryIndex = 0;
  var saveTimer = null;
  var lastScrollY = 0;

  var els = {
    vibeStyle: document.getElementById('story-vibe-style'),
    progressBar: document.getElementById('progressBar'),
    readerBack: document.querySelector('.reader-back'),
    controlsBar: document.querySelector('.controls'),
    fontDec: document.getElementById('fontDec'),
    fontInc: document.getElementById('fontInc'),
    themeToggle: document.getElementById('themeToggle'),
    loading: document.getElementById('readerLoading'),
    errorBox: document.getElementById('readerError'),
    errorMsg: document.getElementById('readerErrorMsg'),
    directFallbackLink: document.getElementById('directFallbackLink'),
    storyMount: document.getElementById('storyMount'),
    footer: document.getElementById('readerFooter'),
    markFinishedBtn: document.getElementById('markFinishedBtn'),
    originalDocLink: document.getElementById('originalDocLink'),
    openGalleryBtn: document.getElementById('openGalleryBtn'),
    standaloneLink: document.getElementById('standaloneLink'),
    prevStoryLink: document.getElementById('prevStoryLink'),
    nextStoryLink: document.getElementById('nextStoryLink'),
    resumeToast: document.getElementById('resumeToast'),
    resumeText: document.getElementById('resumeText'),
    resumeJumpBtn: document.getElementById('resumeJumpBtn'),
    resumeDismissBtn: document.getElementById('resumeDismissBtn'),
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

  function updateFinishedButton() {
    if (!currentStory) return;
    var prog = VKStorage.getStoryProgress(currentStory.id);
    var isDone = Boolean(prog && prog.finished);
    els.markFinishedBtn.classList.toggle('is-active', isDone);
    els.markFinishedBtn.textContent = isDone ? '✓ Đã đọc xong' : 'Đánh dấu đã đọc xong';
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

    if (!currentStory) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      VKStorage.saveStoryProgress(currentStory.id, {
        percent: pct,
        scrollY: scrollY
      });
      updateFinishedButton();
    }, 300);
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

  function setupNavigation(stories, index) {
    var prev = index > 0 ? stories[index - 1] : null;
    var next = index < stories.length - 1 ? stories[index + 1] : null;

    if (prev) {
      els.prevStoryLink.href = 'reader.html?id=' + encodeURIComponent(prev.id);
      els.prevStoryLink.querySelector('.nav-title').textContent = prev.title;
      els.prevStoryLink.hidden = false;
    }

    if (next) {
      els.nextStoryLink.href = 'reader.html?id=' + encodeURIComponent(next.id);
      els.nextStoryLink.querySelector('.nav-title').textContent = next.title;
      els.nextStoryLink.hidden = false;
    }
  }

  function setupResumePrompt(storyId) {
    var prog = VKStorage.getStoryProgress(storyId);
    if (!prog || prog.finished || prog.scrollY < 240 || prog.percent < 4) return;

    els.resumeText.textContent = 'Đọc tiếp từ vị trí cũ (' + prog.percent + '%)';
    els.resumeToast.hidden = false;

    els.resumeJumpBtn.addEventListener('click', function () {
      window.scrollTo({ top: prog.scrollY, behavior: 'smooth' });
      els.resumeToast.hidden = true;
    });

    els.resumeDismissBtn.addEventListener('click', function () {
      els.resumeToast.hidden = true;
    });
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

        els.loading.hidden = true;
        els.footer.hidden = false;

        setupNavigation(stories, index);
        updateFinishedButton();
        setupResumePrompt(story.id);

        // Record visit if never read before
        if (!VKStorage.getStoryProgress(story.id)) {
          VKStorage.saveStoryProgress(story.id, { percent: 1, scrollY: 0, finished: false });
        }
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

    els.themeToggle.addEventListener('click', function () {
      VKStorage.toggleTheme();
      updateThemeButton();
    });

    els.markFinishedBtn.addEventListener('click', function () {
      if (!currentStory) return;
      VKStorage.toggleFinished(currentStory.id);
      updateFinishedButton();
    });

    els.scrollTopBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    window.addEventListener('scroll', handleScroll, { passive: true });
  }

  function init() {
    VKStorage.setTheme(VKStorage.getTheme());
    updateThemeButton();
    applyFontSize(VKStorage.getFontSize());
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
