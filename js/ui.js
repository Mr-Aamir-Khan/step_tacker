/**
 * ui.js
 * Pure DOM update functions — no business logic.
 * Receives data from Tracker and renders it to the screen.
 */

const UI = (() => {
  /* ── Ring constants ── */
  const RING_CIRCUMFERENCE = 2 * Math.PI * 90; // r=90 → ~565.49px

  /* ── Cached elements ── */
  const els = {};
  function el(id) {
    if (!els[id]) els[id] = document.getElementById(id);
    return els[id];
  }

  /* ── Ring progress ── */

  /**
   * Update SVG ring and goal bar.
   * @param {number} pct  0–100
   */
  function updateRing(pct) {
    const arc = el('ring-arc');
    if (!arc) return;
    const offset = RING_CIRCUMFERENCE * (1 - Math.min(pct, 100) / 100);
    arc.style.strokeDashoffset = offset.toFixed(2);
    // Golden color when goal met
    const met = pct >= 100;
    arc.classList.toggle('goal-met', met);
    el('step-display')?.classList.toggle('goal-met', met);

    // Goal bar
    const bar = el('goal-bar');
    if (bar) bar.style.width = Math.min(pct, 100) + '%';
  }

  /* ── Step counter pop animation ── */

  let popTimeout = null;
  function popStepCount() {
    const d = el('step-display');
    if (!d) return;
    d.classList.remove('pop');
    void d.offsetWidth; // reflow
    d.classList.add('pop');
    clearTimeout(popTimeout);
    popTimeout = setTimeout(() => d.classList.remove('pop'), 300);
  }

  /* ── Main metrics update ── */

  let lastSteps = -1;

  /**
   * Render all live metrics to the Today tab.
   * @param {object} metrics - from Tracker
   */
  function updateMetrics(metrics) {
    const { steps, distance, distanceUnit, calories, activeTime, pct, goal } = metrics;

    // Step count
    const stepEl = el('step-display');
    if (stepEl && steps !== lastSteps) {
      stepEl.textContent = steps.toLocaleString();
      if (lastSteps !== -1) popStepCount();
      lastSteps = steps;
    }

    // Percentage
    const pctEl = el('pct-display');
    if (pctEl) pctEl.textContent = `${pct}%`;

    // Ring
    updateRing(pct);

    // Goal display
    const gEl = el('goal-display');
    if (gEl) gEl.textContent = goal.toLocaleString();

    // Stats
    const distEl = el('stat-dist');
    if (distEl) distEl.textContent = distance.toFixed(2);
    const unitEl = el('stat-dist-unit');
    if (unitEl) unitEl.textContent = distanceUnit;
    const calEl = el('stat-cal');
    if (calEl) calEl.textContent = calories;
    const timeEl = el('stat-time');
    if (timeEl) timeEl.textContent = activeTime;
  }

  /* ── Tracking state UI ── */

  function setTrackingState(running) {
    el('btn-start')?.toggleAttribute('disabled', running);
    el('btn-stop')?.toggleAttribute('disabled', !running);
    el('ring-wrap')?.classList.toggle('tracking', running);

    // Update mode badge based on sensor + running
    updateModeBadge(running);
  }

  function updateModeBadge(running) {
    const badge = el('mode-badge');
    if (!badge) return;
    const mode = Sensor.getMode();
    if (!running) {
      badge.textContent = 'STOPPED';
      badge.className   = 'badge stopped';
    } else if (mode === 'real') {
      badge.textContent = 'LIVE';
      badge.className   = 'badge live';
    } else {
      badge.textContent = 'MOCK';
      badge.className   = 'badge mock';
    }
  }

  /* ── Toast notifications ── */

  let toastTimer = null;

  /**
   * Show a toast message.
   * @param {string} msg
   * @param {boolean} celebrate  - use celebrate styling
   * @param {number}  duration   - ms
   */
  function toast(msg, celebrate = false, duration = 3000) {
    const t = el('toast');
    if (!t) return;
    clearTimeout(toastTimer);
    t.textContent = msg;
    t.className   = 'toast show' + (celebrate ? ' celebrate' : '');
    toastTimer    = setTimeout(() => {
      t.classList.remove('show', 'celebrate');
    }, duration);
  }

  /* ── Today date label ── */

  function setDateLabel() {
    const el2 = el('today-label');
    if (!el2) return;
    const d = new Date();
    el2.textContent = d.toLocaleDateString('en-US', {
      weekday: 'long', month: 'short', day: 'numeric',
    });
  }

  /* ── Settings modal ── */

  function openSettings() {
    const settings = Storage.loadSettings();
    el('inp-goal').value   = settings.goal;
    el('inp-units').value  = settings.units;
    el('inp-stride').value = settings.stride;
    el('inp-weight').value = settings.weight;
    el('modal-settings').removeAttribute('hidden');
  }

  function closeSettings() {
    el('modal-settings').setAttribute('hidden', '');
  }

  return {
    updateMetrics,
    setTrackingState,
    updateModeBadge,
    toast,
    setDateLabel,
    openSettings,
    closeSettings,
  };
})();
