/*
 * VITOOL — entry point.
 *
 * Loads feature toggles from storage, runs every module once, then
 * re-runs them (debounced) as VTOP's SPA swaps pages/content via AJAX.
 * Modules are idempotent: they check for nodes they already injected
 * before adding anything, and the marks module rebuilds its clone only
 * when the original container's HTML actually changed.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  var settings = Object.assign({}, V.DEFAULT_SETTINGS);
  var timer = null;
  var runningMemory = {};
  // crude-but-effective "did we change the DOM ourselves?" test: if every
  // mutation in the batch is inside our injected nodes, don't re-run.
  function allOurs(mutations) {
    return mutations.every(function (m) {
      var t = m.target;
      var el = t.nodeType === 1 ? t : t.parentElement;
      return el && el.closest && (el.closest('.vitool-nav, .vitool-toolbar, .vitool-marks-clone') ||
                                  el.classList.contains('vitool-injected'));
    });
  }

  function runAll(reason) {
    var mods = V.modules || {};
    function safe(name, fn) {
      try { fn(); } catch (e) { V.log(name + ' failed', e); }
    }
    if (settings.navbar) safe('navbar', function () { mods.navbar && mods.navbar.run(); });
    if (settings.attendance) safe('attendance', function () { mods.attendance && mods.attendance.run(); });
    if (settings.marks) safe('marks', function () { mods.marks && mods.marks.run(); });
    if (settings.marks === false && mods.marks && mods.marks.cleanup) safe('marks-cleanup', mods.marks.cleanup);
    if (settings.dues || settings.downloads) {
      safe('courses', function () { mods.courses && mods.courses.run(settings); });
    }
    if (settings.examCalendar) safe('exam', function () { mods.exam && mods.exam.run(); });
    if (settings.academicCalendar !== false) safe('academicCalendar', function () { mods.academicCalendar && mods.academicCalendar.run(); });
    safe('home', function () { mods.home && mods.home.run(settings); });
    safe('debug', function () { mods.debug && mods.debug.run(settings); });
    if (settings.captcha) safe('captcha', function () { mods.captcha && mods.captcha.run(settings); });
    if (reason === 'settings') {
      // a feature was just turned off: strip whatever it injected earlier
      if (!settings.navbar) V.$$('.vitool-nav, .vitool-nav-bar').forEach(function (n) { n.remove(); });
      if (!settings.attendance && !settings.examCalendar) V.removeInjectedColumns();
      if (!settings.dues) V.$$('.vitool-toolbar').forEach(function () {});
    }
  }

  function schedule(reason) {
    clearTimeout(timer);
    timer = setTimeout(function () { runAll(reason); }, 350);
  }

  function start() {
    V.loadSettings(function (loaded) {
      settings = Object.assign({}, V.DEFAULT_SETTINGS, loaded || {});
      runAll('init');

      if (document.body) {
        var obs = new MutationObserver(function (mutations) {
          if (allOurs(mutations)) return;
          schedule('dom');
        });
        obs.observe(document.body, { childList: true, subtree: true });
      }

      // popup toggles apply live where possible
      if (global.chrome && chrome.storage && chrome.storage.onChanged) {
        chrome.storage.onChanged.addListener(function (changes, area) {
          if (area !== 'local' || !changes.vitoolSettings) return;
          settings = Object.assign({}, V.DEFAULT_SETTINGS, changes.vitoolSettings.newValue || {});
          runningMemory = settings;
          runAll('settings');
        });
      }
      window.addEventListener('popstate', function () { schedule('nav'); });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  V.vitoolSettings = function () { return settings; };
})(typeof window !== 'undefined' ? window : globalThis);
