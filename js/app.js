/**
 * app.js
 * Entry point — bootstraps the app and wires event listeners.
 * Depends on: Storage, Sensor, Tracker, ChartView, UI
 */

(function () {
  'use strict';

  /* ────────── Boot ────────── */

  document.addEventListener('DOMContentLoaded', () => {
    UI.setDateLabel();

    // Restore today's data and hook the update callback
    Tracker.init(
      metrics => UI.updateMetrics(metrics),
      steps   => {
        UI.toast(`🎉 Goal reached! ${steps.toLocaleString()} steps!`, true, 5000);
        scheduleGoalReminder(false); // cancel reminder if goal was met
      }
    );

    // Render initial chart
    ChartView.render(7);

    // Schedule a half-goal reminder
    scheduleGoalReminder(true);
  });

  /* ────────── Tab navigation ────────── */

  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;

      // Update buttons
      document.querySelectorAll('.tab-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
      });

      // Update panels
      document.querySelectorAll('.tab-panel').forEach(panel => {
        const active = panel.id === `tab-${target}`;
        panel.classList.toggle('active', active);
        panel.setAttribute('aria-hidden', active ? 'false' : 'true');
      });

      // Refresh chart when switching to history
      if (target === 'history') ChartView.refresh();
    });
  });

  /* ────────── Chart range toggles ────────── */

  document.querySelectorAll('.chart-toggle').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.chart-toggle').forEach(b =>
        b.classList.toggle('active', b === btn)
      );
      ChartView.render(parseInt(btn.dataset.days, 10));
    });
  });

  /* ────────── Tracker controls ────────── */

  document.getElementById('btn-start')?.addEventListener('click', async () => {
    await Tracker.start();
    UI.setTrackingState(true);
    UI.toast('Tracking started');
  });

  document.getElementById('btn-stop')?.addEventListener('click', () => {
    Tracker.stop();
    UI.setTrackingState(false);
    UI.toast('Tracking paused');
    ChartView.refresh(); // update history with latest data
  });

  document.getElementById('btn-mock-add')?.addEventListener('click', () => {
    Tracker.addSteps(500);
    UI.toast('+500 mock steps added');
  });

  /* ────────── Settings ────────── */

  document.getElementById('btn-settings')?.addEventListener('click', () => {
    UI.openSettings();
  });

  document.getElementById('btn-close-settings')?.addEventListener('click', () => {
    UI.closeSettings();
  });

  // Close modal on backdrop click
  document.getElementById('modal-settings')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) UI.closeSettings();
  });

  document.getElementById('btn-save-settings')?.addEventListener('click', () => {
    const goal   = parseInt(document.getElementById('inp-goal').value, 10);
    const units  = document.getElementById('inp-units').value;
    const stride = parseInt(document.getElementById('inp-stride').value, 10);
    const weight = parseInt(document.getElementById('inp-weight').value, 10);

    if (isNaN(goal) || goal < 100 || goal > 100000) {
      UI.toast('Goal must be between 100 and 100,000');
      return;
    }
    if (isNaN(stride) || stride < 30 || stride > 120) {
      UI.toast('Step length must be between 30–120 cm');
      return;
    }

    Storage.saveSettings({ goal, units, stride, weight });
    UI.closeSettings();
    UI.toast('Settings saved ✓');

    // Refresh derived metrics with new settings
    Tracker.init(
      metrics => UI.updateMetrics(metrics),
      steps   => UI.toast(`🎉 Goal reached! ${steps.toLocaleString()} steps!`, true, 5000)
    );
    ChartView.refresh();
  });

  /* ────────── Reset ────────── */

  document.getElementById('btn-reset')?.addEventListener('click', () => {
    const confirmed = window.confirm(
      'This will permanently delete ALL step history. Are you sure?'
    );
    if (!confirmed) return;
    Tracker.resetToday();
    Storage.resetAll();
    UI.toast('All data cleared');
    ChartView.refresh();
  });

  /* ────────── Half-goal reminder ────────── */

  let reminderTimer = null;

  /**
   * Schedules a notification at 14:00 if the user hasn't hit 50% of their goal.
   * @param {boolean} setup - true to schedule, false to cancel
   */
  function scheduleGoalReminder(setup) {
    clearTimeout(reminderTimer);
    if (!setup) return;

    // Notification API availability check
    if (typeof Notification === 'undefined') return;

    const now    = new Date();
    const target = new Date();
    target.setHours(14, 0, 0, 0); // 2 PM

    // If 2 PM already passed today, skip
    if (now >= target) return;

    const msUntil = target - now;

    reminderTimer = setTimeout(() => {
      const settings = Storage.loadSettings();
      const today    = Storage.loadToday();
      const halfGoal = settings.goal / 2;

      if (today.steps < halfGoal) {
        sendNotification(
          'Keep moving! 🚶',
          `You're at ${today.steps.toLocaleString()} steps. Goal: ${settings.goal.toLocaleString()}.`
        );
      }
    }, msUntil);
  }

  /** Request permission and send a notification */
  function sendNotification(title, body) {
    if (typeof Notification === 'undefined') return;

    if (Notification.permission === 'granted') {
      new Notification(title, { body, icon: '' });
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then(perm => {
        if (perm === 'granted') new Notification(title, { body });
      });
    }
  }

  /* ────────── Keyboard shortcut ────────── */

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') UI.closeSettings();
    // Press Space to toggle tracking
    if (e.key === ' ' && e.target === document.body) {
      e.preventDefault();
      if (Tracker.getIsRunning()) {
        Tracker.stop();
        UI.setTrackingState(false);
        UI.toast('Tracking paused');
      } else {
        Tracker.start().then(() => {
          UI.setTrackingState(true);
          UI.toast('Tracking started');
        });
      }
    }
  });

})();
