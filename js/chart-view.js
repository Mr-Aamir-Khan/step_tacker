/**
 * chart-view.js
 * Renders the 7/30-day step history bar chart using Chart.js.
 * Also builds the summary cards beneath the chart.
 */

const ChartView = (() => {
  let chartInstance = null;
  let activeDays    = 7;

  /** Format date string "YYYY-MM-DD" → short label like "Mon 12" */
  function shortLabel(dateStr) {
    const d = new Date(dateStr + 'T00:00:00'); // local midnight
    const days  = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
    return `${days[d.getDay()]} ${d.getDate()}`;
  }

  /** Render or refresh the history chart */
  function render(nDays = 7) {
    activeDays       = nDays;
    const history    = Storage.loadHistory(nDays);
    const settings   = Storage.loadSettings();
    const labels     = history.map(d => shortLabel(d.date));
    const stepData   = history.map(d => d.steps);
    const goal       = settings.goal;

    // Build bar colors: accent if goal met, dimmer otherwise
    const barColors = stepData.map(s =>
      s >= goal ? 'rgba(255,209,102,0.85)' : 'rgba(0,229,160,0.75)'
    );

    const ctx = document.getElementById('history-chart');
    if (!ctx) return;

    // Destroy previous instance
    if (chartInstance) {
      chartInstance.destroy();
      chartInstance = null;
    }

    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Steps',
            data:  stepData,
            backgroundColor: barColors,
            borderRadius:    6,
            borderSkipped:   false,
            barPercentage:   0.65,
          },
          {
            // Goal reference line
            label: 'Goal',
            data:  new Array(nDays).fill(goal),
            type:  'line',
            borderColor: 'rgba(255,77,109,0.5)',
            borderWidth: 1.5,
            borderDash:  [4, 4],
            pointRadius: 0,
            fill:        false,
          },
        ],
      },
      options: {
        responsive:          true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: '#17171c',
            borderColor:      '#2a2a35',
            borderWidth:      1,
            titleColor:       '#e8e8f0',
            bodyColor:        '#6b6b80',
            callbacks: {
              label: ctx =>
                ctx.datasetIndex === 0
                  ? ` ${ctx.parsed.y.toLocaleString()} steps`
                  : ` Goal: ${goal.toLocaleString()}`,
            },
          },
        },
        scales: {
          x: {
            grid:  { color: 'rgba(255,255,255,0.04)' },
            ticks: { color: '#6b6b80', font: { family: "'Space Mono'", size: 10 } },
          },
          y: {
            grid:  { color: 'rgba(255,255,255,0.04)' },
            ticks: {
              color: '#6b6b80',
              font: { family: "'Space Mono'", size: 10 },
              callback: v => v >= 1000 ? `${(v/1000).toFixed(0)}k` : v,
            },
            beginAtZero: true,
          },
        },
      },
    });

    renderSummary(history, settings);
  }

  /** Build summary stat cards below the chart */
  function renderSummary(history, settings) {
    const el = document.getElementById('history-summary');
    if (!el) return;

    const totalSteps   = history.reduce((s, d) => s + d.steps, 0);
    const avgSteps     = Math.round(totalSteps / history.length);
    const daysGoalMet  = history.filter(d => d.steps >= settings.goal).length;
    const bestDay      = history.reduce((b, d) => d.steps > b.steps ? d : b, history[0]);
    const totalDist    = history.reduce((s, d) => s + (d.distance || 0), 0);
    const distLabel    = settings.units === 'imperial' ? 'mi' : 'km';

    el.innerHTML = `
      <div class="summary-card">
        <div class="s-label">Avg / Day</div>
        <div class="s-val">${avgSteps.toLocaleString()}</div>
        <div class="s-sub">steps</div>
      </div>
      <div class="summary-card">
        <div class="s-label">Goals Met</div>
        <div class="s-val">${daysGoalMet} / ${history.length}</div>
        <div class="s-sub">days</div>
      </div>
      <div class="summary-card">
        <div class="s-label">Best Day</div>
        <div class="s-val">${bestDay.steps.toLocaleString()}</div>
        <div class="s-sub">${shortLabel(bestDay.date)}</div>
      </div>
      <div class="summary-card">
        <div class="s-label">Total Distance</div>
        <div class="s-val">${totalDist.toFixed(1)}</div>
        <div class="s-sub">${distLabel}</div>
      </div>
    `;
  }

  /** Re-render with current day count (e.g. after settings change) */
  function refresh() { render(activeDays); }

  return { render, refresh };
})();
