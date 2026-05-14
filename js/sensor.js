/**
 * sensor.js
 * Step detection via device accelerometer (DeviceMotion API).
 * Falls back to mock/manual mode when sensors are unavailable.
 *
 * HOW IT WORKS (real sensor):
 *  1. Subscribe to DeviceMotionEvent.
 *  2. Compute the magnitude of the acceleration vector: |acc| = sqrt(x²+y²+z²)
 *  3. Apply a simple threshold-crossing detector:
 *     - When magnitude rises above STEP_THRESHOLD and was previously below,
 *       we mark a "step" after a minimum inter-step delay (MIN_STEP_MS) to
 *       avoid double-counting vibration noise.
 *  This is a simplified peak detector; production apps use a low-pass filter
 *  + zero-crossing detector or a full ML model (Core Motion on iOS, etc.).
 *
 * HOW IT WORKS (mock mode):
 *  Generates a realistic random walk of step increments at ~1.8 steps/second
 *  (a comfortable walking cadence) while "tracking" is active.
 */

const Sensor = (() => {
  /* ── Constants ── */
  const STEP_THRESHOLD = 12;   // m/s² peak magnitude to count a step
  const MIN_STEP_MS    = 300;  // minimum ms between steps (avoids noise)
  const MOCK_RATE_MS   = 556;  // ~1.8 steps/sec (comfortable walk)
  const MOCK_VARIANCE  = 80;   // ± variance on mock timer (ms)

  /* ── State ── */
  let stepCallback  = null;   // called with (count_delta) on each step
  let statusCallback = null;  // called with (mode_string) on sensor status change
  let mode          = 'mock'; // 'real' | 'mock' | 'permission_denied'
  let running       = false;

  // Real sensor state
  let lastStepTime  = 0;
  let prevMagnitude = 0;

  // Mock timer handle
  let mockTimer = null;

  /* ── Helpers ── */

  function notify(delta) {
    if (stepCallback) stepCallback(delta);
  }

  function setStatus(s) {
    mode = s;
    if (statusCallback) statusCallback(s);
  }

  /** Handles a DeviceMotion event and detects steps */
  function handleMotion(evt) {
    const acc = evt.accelerationIncludingGravity || evt.acceleration;
    if (!acc) return;

    const { x = 0, y = 0, z = 0 } = acc;
    const magnitude = Math.sqrt(x * x + y * y + z * z);

    const now = Date.now();
    // Peak crossing: prev below threshold, current above
    if (prevMagnitude < STEP_THRESHOLD && magnitude >= STEP_THRESHOLD) {
      if (now - lastStepTime >= MIN_STEP_MS) {
        lastStepTime = now;
        notify(1);
      }
    }
    prevMagnitude = magnitude;
  }

  /** Schedule the next mock step burst */
  function scheduleMock() {
    const delay = MOCK_RATE_MS + (Math.random() - 0.5) * 2 * MOCK_VARIANCE;
    mockTimer = setTimeout(() => {
      if (!running) return;
      notify(1); // one realistic step per tick
      scheduleMock();
    }, delay);
  }

  /* ── Public API ── */

  /**
   * Attempt to start real sensor; falls back to mock.
   * @param {Function} onStep   - called with (n) steps detected
   * @param {Function} onStatus - called with mode string
   */
  async function start(onStep, onStatus) {
    stepCallback   = onStep;
    statusCallback = onStatus;
    running        = true;

    // 1. Try DeviceMotion (web)
    if (typeof DeviceMotionEvent !== 'undefined') {
      try {
        // iOS 13+ requires permission request
        if (typeof DeviceMotionEvent.requestPermission === 'function') {
          const perm = await DeviceMotionEvent.requestPermission();
          if (perm !== 'granted') throw new Error('Permission denied');
        }
        window.addEventListener('devicemotion', handleMotion, { passive: true });
        setStatus('real');
        return;
      } catch (err) {
        console.info('[Sensor] DeviceMotion unavailable:', err.message);
        if (err.message.includes('denied')) {
          setStatus('permission_denied');
        }
      }
    }

    // 2. Fallback: mock mode
    setStatus('mock');
    scheduleMock();
  }

  /** Stop all sensing */
  function stop() {
    running = false;
    window.removeEventListener('devicemotion', handleMotion);
    clearTimeout(mockTimer);
    mockTimer = null;
  }

  /** Returns current mode string */
  function getMode() { return mode; }

  return { start, stop, getMode };
})();
