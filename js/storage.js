/**
 * storage.js
 * Handles all persistent data via localStorage.
 * Key schema:
 *   "stepsync_settings"        → { goal, units, stride, weight }
 *   "stepsync_day_YYYY-MM-DD"  → { steps, distance, calories, activeMinutes }
 */

const Storage = (() => {
  const PREFIX = 'stepsync_';
  const DAY_PREFIX = `${PREFIX}day_`;

  /** Get today's ISO date string (YYYY-MM-DD) */
  function todayKey() {
    return new Date().toISOString().slice(0, 10);
  }

  /** Returns n ISO date strings ending today, newest first */
  function dateRange(n) {
    const dates = [];
    for (let i = 0; i < n; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      dates.push(d.toISOString().slice(0, 10));
    }
    return dates;
  }

  // ── Settings ──────────────────────────────────────

  /** Load persisted settings, merging with defaults */
  function loadSettings() {
    const defaults = {
      goal: 10000,
      units: 'metric',    // 'metric' | 'imperial'
      stride: 78,          // cm per step
      weight: 70,          // kg
    };
    try {
      const raw = localStorage.getItem(`${PREFIX}settings`);
      return raw ? { ...defaults, ...JSON.parse(raw) } : defaults;
    } catch {
      return defaults;
    }
  }

  /** Persist settings object */
  function saveSettings(settings) {
    try {
      localStorage.setItem(`${PREFIX}settings`, JSON.stringify(settings));
    } catch (e) {
      console.warn('[Storage] Could not save settings:', e);
    }
  }

  // ── Daily records ──────────────────────────────────

  /** Load today's step record, initialising to zero if absent */
  function loadToday() {
    const key = `${DAY_PREFIX}${todayKey()}`;
    const empty = { steps: 0, distance: 0, calories: 0, activeMinutes: 0 };
    try {
      const raw = localStorage.getItem(key);
      return raw ? { ...empty, ...JSON.parse(raw) } : empty;
    } catch {
      return empty;
    }
  }

  /** Persist today's record */
  function saveToday(record) {
    try {
      localStorage.setItem(`${DAY_PREFIX}${todayKey()}`, JSON.stringify(record));
    } catch (e) {
      console.warn('[Storage] Could not save today:', e);
    }
  }

  /**
   * Load daily records for the past `n` days.
   * Returns array of { date, steps, distance, calories, activeMinutes }
   * sorted oldest → newest.
   */
  function loadHistory(n = 7) {
    const dates = dateRange(n).reverse(); // oldest first
    return dates.map(date => {
      const key = `${DAY_PREFIX}${date}`;
      try {
        const raw = localStorage.getItem(key);
        const data = raw ? JSON.parse(raw) : { steps: 0, distance: 0, calories: 0, activeMinutes: 0 };
        return { date, ...data };
      } catch {
        return { date, steps: 0, distance: 0, calories: 0, activeMinutes: 0 };
      }
    });
  }

  /** Nuke all stepsync_ keys */
  function resetAll() {
    const keysToDelete = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(PREFIX)) keysToDelete.push(k);
    }
    keysToDelete.forEach(k => localStorage.removeItem(k));
  }

  return { loadSettings, saveSettings, loadToday, saveToday, loadHistory, resetAll };
})();
