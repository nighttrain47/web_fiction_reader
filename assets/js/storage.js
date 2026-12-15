/* =========================================================
   Văn Khố — LocalStorage Helper (Theme, Font Size, Layout)
   ========================================================= */
(function (global) {
  'use strict';

  var KEYS = {
    THEME: 'vk_theme',
    FONT_SIZE: 'vk_font_size',
    WIDTH: 'vk_width',
    LEADING: 'vk_leading'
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

    getWidth: function () {
      var val = safeGet(KEYS.WIDTH, 'medium');
      return ['narrow', 'medium', 'wide'].indexOf(val) !== -1 ? val : 'medium';
    },
    setWidth: function (val) {
      var next = ['narrow', 'medium', 'wide'].indexOf(val) !== -1 ? val : 'medium';
      safeSet(KEYS.WIDTH, next);
      return next;
    },

    getLeading: function () {
      var val = safeGet(KEYS.LEADING, 'normal');
      return ['normal', 'relaxed'].indexOf(val) !== -1 ? val : 'normal';
    },
    setLeading: function (val) {
      var next = ['normal', 'relaxed'].indexOf(val) !== -1 ? val : 'normal';
      safeSet(KEYS.LEADING, next);
      return next;
    },

    encodePath: encodeStoryPath
  };

  global.VKStorage = VKStorage;
})(window);
