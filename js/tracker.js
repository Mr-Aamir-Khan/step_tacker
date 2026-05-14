/**
 * tracker.js
 * Core tracking engine: manages step state, elapsed time,
 * and derived metrics (distance, calories, active time).
 * Persists state via Storage module on each step update.
 */

const Tracker = (() => {
  /* ── State ── */
  let steps         = 0;
  let isRunning     = false;
  let startTime     = null;   // Date when current session started
  let activeSeconds = 0;      // Total active seconds (across sessions today)
  let tickTimer     = null;   // 1-second interval for active time

  // Callbacks
  let onUpdate      = null;   // called with current metrics object
  let onGoalReached = null;   // called once when goal is first met
  let goalCelebrated = false; // guard against repeated celebration

  /* ── Derived calculations ── */

  /**
   * Compute distance from steps.
   * @param {number} steps
   * @param {object} settings - { stride (cm), units }
   * @returns {number} distance in selected unit
   */
  function calcDistance(steps, settings) {
    const meters = (steps * settings.stride) / 100;
    return settings.units === 'imperial'
      ? meters * 0.000621371   // miles
      : meters / 1000;          // km
  }

  /**
   * Estimate calories burned (MET-based approximation).
   * MET for walking ~3.5 mph ≈ 3.5
   * Cal/min = MET × weight(kg) × 3.5 / 200
   * Approximate: steps × 0.04 × (weight / 70) kcal
   */
  function calcCalories(steps, settings) {
    return Math.round(steps * 0.04 * (settings.weight / 70));
  }

  /** Format seconds as "m:ss" */
  function formatTime(totalSeconds) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  }

  /* ── Internal emit ── */

  function emitUpdate() {
    if (!onUpdate) return;
    const settings = Storage.loadSettings();
    const dist     = calcDistance(steps, settings);
    const cal      = calcCalories(steps, settings);
    onUpdate({
      steps,
      distance:      parseFloat(dist.toFixed(2)),
      distanceUnit:  settings.units === 'imperial' ? 'mi' : 'km',
      calories:      cal,
      activeSeconds,
      activeTime:    formatTime(activeSeconds),
      goal:          settings.goal,
      pct:           Math.min(100, Math.round((steps / settings.goal) * 100)),
    });
  }

  /* ── Sensor step handler ── */

  function onStep(delta) {
    if (!isRunning) return;
    const prev = steps;
    steps += delta;

    // Persist immediately
    const settings = Storage.loadSettings();
    const dist     = calcDistance(steps, settings);
    const cal      = calcCalories(steps, settings);
    Storage.saveToday({
      steps,
      distance:      parseFloat(dist.toFixed(2)),
      calories:      cal,
      activeMinutes: Math.round(activeSeconds / 60),
    });

    // Check goal crossing
    if (!goalCelebrated && steps >= settings.goal) {
      goalCelebrated = true;
      if (onGoalReached) onGoalReached(steps);
    }

    emitUpdate();
  }

  /* ── Active time ticker ── */

  function startTicker() {
    stopTicker();
    tickTimer = setInterval(() => {
      if (isRunning) {
        activeSeconds++;
        emitUpdate(); // refresh time display
      }
    }, 1000);
  }

  function stopTicker() {
    clearInterval(tickTimer);
    tickTimer = null;
  }

  /* ── Sensor status handler ── */

  function onSensorStatus(mode) {
    if (onUpdate) emitUpdate(); // trigger UI refresh (badge update)
    const el = document.getElementById('sensor-status');
    if (!el) return;
    const labels = {
      real:             'Sensor: accelerometer active ✓',
      mock:             'Sensor: mock mode (no physical sensor detected)',
      permission_denied:'Sensor: permission denied — using mock mode',
    };
    el.textContent = labels[mode] || `Sensor: ${mode}`;
  }

  /* ── Public API ── */

  /**
   * Initialise tracker from persisted today data.
   * @param {Function} updateCb   - (metrics) => void
   * @param {Function} goalCb     - (steps) => void
   */
  function init(updateCb, goalCb) {
    onUpdate      = updateCb;
    onGoalReached = goalCb;

    // Restore today's data
    const saved = Storage.loadToday();
    steps         = saved.steps;
    activeSeconds = (saved.activeMinutes || 0) * 60;
    const settings = Storage.loadSettings();
    goalCelebrated = steps >= settings.goal;

    emitUpdate();
  }

  /** Start a new tracking session */
  async function start() {
    if (isRunning) return;
    isRunning  = true;
    startTime  = new Date();
    startTicker();
    await Sensor.start(onStep, onSensorStatus);
  }

  /** Pause tracking */
  function stop() {
    if (!isRunning) return;
    isRunning = false;
    Sensor.stop();
    stopTicker();
    emitUpdate();
    // Save final state
    const settings = Storage.loadSettings();
    Storage.saveToday({
      steps,
      distance:      parseFloat(calcDistance(steps, settings).toFixed(2)),
      calories:      calcCalories(steps, settings),
      activeMinutes: Math.round(activeSeconds / 60),
    });
  }

  /** Manually add steps (mock/testing) */
  function addSteps(n) {
    onStep(n);
  }

  /** Reset today's tracking completely */
  function resetToday() {
    stop();
    steps          = 0;
    activeSeconds  = 0;
    goalCelebrated = false;
    Storage.saveToday({ steps: 0, distance: 0, calories: 0, activeMinutes: 0 });
    emitUpdate();
  }

  function getIsRunning() { return isRunning; }

  return { init, start, stop, addSteps, resetToday, getIsRunning };
})();
