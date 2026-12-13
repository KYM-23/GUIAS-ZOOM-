(function (global) {
  'use strict';

  const STORAGE_KEY = 'zoom_guias_envio_v1';

  /**
   * Reads persisted guides safely from localStorage, filtering malformed entries.
   */
  function loadGuides() {
    try {
      const raw = global.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];

      const seen = new Set();
      return parsed.filter(function (entry) {
        if (!entry || typeof entry.number !== 'string') return false;
        if (!/^\d{10}$/.test(entry.number)) return false;
        if (seen.has(entry.number)) return false;
        seen.add(entry.number);
        return true;
      });
    } catch (error) {
      return [];
    }
  }

  /**
   * Persists the full guides array to localStorage.
   */
  function saveGuides(guides) {
    try {
      global.localStorage.setItem(STORAGE_KEY, JSON.stringify(guides));
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Removes all persisted guides from localStorage.
   */
  function clearGuides() {
    try {
      global.localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      return false;
    }
  }

  global.ZoomGuideStorage = {
    STORAGE_KEY: STORAGE_KEY,
    loadGuides: loadGuides,
    saveGuides: saveGuides,
    clearGuides: clearGuides
  };
})(window);
