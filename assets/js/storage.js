/* =========================================================
   Văn Khố — LocalStorage Helper (Theme, Font Size, Progress)
   ========================================================= */
(function (global) {
  'use strict';

  var KEYS = {
    THEME: 'vk_theme',
    FONT_SIZE: 'vk_font_size',
    PROGRESS: 'vk_progress_v1',
    LAST_READ: 'vk_last_read'
  };

  function safeGet(key, fallback) {
    try {
      var val = localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function safeSet(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (e) {
      // Ignore storage quota or private mode errors
    }
  }

  function safeGetJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function encodeStoryPath(relPath) {
    return relPath
      .split('/')
      .map(function (seg) {
        return encodeURIComponent(seg);
      })
      .join('/');
  }

  var VKStorage = {
    getTheme: function () {
      return safeGet(KEYS.THEME, 'light');
    },
    setTheme: function (theme) {
      safeSet(KEYS.THEME, theme);
      if (theme === 'dark') {
        document.documentElement.setAttribute('data-theme', 'dark');
      } else {
        document.documentElement.removeAttribute('data-theme');
      }
    },
    toggleTheme: function () {
      var next = this.getTheme() === 'dark' ? 'light' : 'dark';
      this.setTheme(next);
      return next;
    },

    getFontSize: function () {
      var n = parseInt(safeGet(KEYS.FONT_SIZE, '18'), 10);
      return isNaN(n) ? 18 : Math.min(24, Math.max(14, n));
    },
    setFontSize: function (size) {
      var clamped = Math.min(24, Math.max(14, size));
      safeSet(KEYS.FONT_SIZE, String(clamped));
      return clamped;
    },

    getAllProgress: function () {
      return safeGetJSON(KEYS.PROGRESS, {});
    },
    getStoryProgress: function (storyId) {
      var all = this.getAllProgress();
      return all[storyId] || null;
    },
    saveStoryProgress: function (storyId, data) {
      var all = this.getAllProgress();
      var prev = all[storyId] || {};
      var pct = typeof data.percent === 'number' ? Math.round(Math.min(100, Math.max(0, data.percent))) : (prev.percent || 0);
      var finished = typeof data.finished === 'boolean' ? data.finished : (prev.finished || pct >= 96);

      all[storyId] = {
        percent: finished && pct < 96 ? 100 : pct,
        scrollY: typeof data.scrollY === 'number' ? Math.round(data.scrollY) : (prev.scrollY || 0),
        finished: finished,
        updatedAt: Date.now()
      };
      safeSet(KEYS.PROGRESS, JSON.stringify(all));
      safeSet(KEYS.LAST_READ, storyId);
      return all[storyId];
    },
    toggleFinished: function (storyId) {
      var cur = this.getStoryProgress(storyId);
      var nextFinished = !(cur && cur.finished);
      return this.saveStoryProgress(storyId, {
        finished: nextFinished,
        percent: nextFinished ? 100 : (cur && cur.percent < 96 ? cur.percent : 0)
      });
    },
    getLastReadId: function () {
      return safeGet(KEYS.LAST_READ, null);
    },

    encodePath: encodeStoryPath
  };

  global.VKStorage = VKStorage;
})(window);
