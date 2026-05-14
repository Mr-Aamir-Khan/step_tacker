# StepSync — Daily Step Tracker

A mobile-first progressive web app for tracking daily steps with real-time sensor support, history charts, and offline persistence.

---

## Features

| Feature | Details |
|---|---|
| **Step Detection** | Accelerometer via `DeviceMotionEvent` on mobile; mock simulation on desktop |
| **Circular Progress** | Animated SVG ring shows progress toward daily goal |
| **Live Metrics** | Steps, distance (km/mi), calories, active time |
| **7/30-day Chart** | Bar chart via Chart.js with goal reference line |
| **Persistence** | All data stored in `localStorage` — survives page refreshes |
| **Settings** | Custom goal, units, stride length, body weight |
| **Notifications** | Browser notification at 2 PM if < 50% goal reached |
| **Mock Mode** | Automatic fallback — simulates ~1.8 steps/second |

---

## Project Structure

```
steptracker/
├── index.html          # App shell + HTML
├── css/
│   └── style.css       # Dark theme, animations, responsive layout
├── js/
│   ├── storage.js      # localStorage read/write (settings + daily records)
│   ├── sensor.js       # DeviceMotion API + mock step generator
│   ├── tracker.js      # Step state, distance/calorie calculations
│   ├── chart-view.js   # Chart.js history chart + summary cards
│   ├── ui.js           # DOM update functions (pure render layer)
│   └── app.js          # Entry point — bootstraps + wires events
└── README.md
```

---

## Running Locally

### Option 1 — Simple HTTP server (recommended)

```bash
# Python 3
cd steptracker
python3 -m http.server 8080

# Then open: http://localhost:8080
```

```bash
# Node.js (npx)
npx serve steptracker
```

> **Why a server?** `DeviceMotionEvent` and the Notification API require either `localhost` or HTTPS. Opening `index.html` directly as a `file://` URL will disable sensors and notifications.

### Option 2 — VS Code Live Server

Install the [Live Server extension](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer), right-click `index.html` → **Open with Live Server**.

---

## Testing Without a Physical Device

Because most desktop browsers don't have accelerometers, the app automatically enters **mock mode**, which simulates realistic steps at ~1.8 steps/second.

### Quick test workflow

1. Open the app at `http://localhost:8080`.
2. Click **Start Tracking** — watch the step counter and ring animate.
3. Click **+ 500 Mock Steps** to instantly jump forward.
4. Click **Stop**, then switch to the **History** tab to see the chart.
5. Press ⚙ to change your daily goal.

### Testing notifications

1. Allow notifications when prompted (or manually enable for `localhost` in browser settings).
2. Change your system clock to just before 2 PM, or temporarily modify the `target.setHours(14, ...)` line in `app.js` to a minute in the near future.

### Simulating sensor permission denial (iOS/Safari)

On a real iOS device, tap "Don't Allow" when prompted for motion permission. The app will display `permission_denied` in the status bar and fall back to mock mode automatically.

---

## How Step Detection Works

### Real sensor path

```
DeviceMotionEvent
  → accelerationIncludingGravity {x, y, z}
  → magnitude = √(x² + y² + z²)
  → threshold crossing: magnitude crosses 12 m/s²
  → debounce: ≥ 300 ms since last step
  → count step
```

Walking naturally produces a sinusoidal acceleration signal. Each footfall creates a peak above ~9.8 m/s² (gravity baseline) + ~2 m/s² (impact). The threshold crossing at 12 m/s² reliably detects each step while filtering out minor hand movements.

**Limitations of this approach:**
- Works best when the phone is in a pocket or held loosely.
- Vigorous arm swinging may over-count; very slow shuffling may under-count.
- Production apps (Apple Health, Google Fit) use a trained ML classifier on a sliding window of accelerometer readings.

### Mock mode

A randomised timer fires at `556 ± 80 ms` per step, matching a natural walking cadence of ~108 steps/min.

---

## Calculations

| Metric | Formula |
|---|---|
| Distance (km) | `steps × stride_cm / 100,000` |
| Distance (mi) | `distance_km × 0.621371` |
| Calories | `steps × 0.04 × (weight_kg / 70)` |

The calorie formula is a simplified MET approximation. For better accuracy, use: `Cal/min = MET × weight × 3.5 / 200` with `MET ≈ 3.5` for walking.

---

## Browser Compatibility

| Browser | Sensor | Mock | Notifications |
|---|---|---|---|
| Chrome Android | ✅ | ✅ | ✅ |
| Safari iOS 13+ | ✅ (permission) | ✅ | ❌ (no Web Notifications) |
| Chrome Desktop | ❌ (no sensor) | ✅ | ✅ |
| Firefox Desktop | ❌ | ✅ | ✅ |
| Safari Desktop | ❌ | ✅ | ❌ |

---

## Customisation

| Want to… | Edit |
|---|---|
| Change default goal | `Storage.js` → `defaults.goal` |
| Adjust step threshold | `sensor.js` → `STEP_THRESHOLD` |
| Change mock speed | `sensor.js` → `MOCK_RATE_MS` |
| Add more metrics | `tracker.js` → `emitUpdate()` |
| Restyle | `css/style.css` → CSS variables at `:root` |
