/* VITOOL popup — feature toggles, stored locally (chrome.storage.local
 * in Chrome/Edge/Brave/Arc, and in Safari's converted extension). */
(function () {
  'use strict';

  var DEFAULTS = {
    navbar: true,
    attendance: true,
    marks: true,
    dues: true,
    downloads: true,
    examCalendar: true,
    academicCalendar: true,
    hideCgpa: true,
    homeDues: true,
    debug: false,
    captcha: true,
    captchaMinConfidence: 0.30
  };

  function storageGet(cb) {
    var api = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) ||
              (typeof browser !== 'undefined' && browser.storage && browser.storage.local);
    if (api && api.get) {
      var res = api.get({ vitoolSettings: DEFAULTS }, function (r) {
        cb(Object.assign({}, DEFAULTS, (r && r.vitoolSettings) || {}));
      });
      if (res && res.then) res.then(function (r) {
        cb(Object.assign({}, DEFAULTS, (r && r.vitoolSettings) || {}));
      });
    } else {
      cb(DEFAULTS);
    }
  }

  function storageSet(settings) {
    var api = (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) ||
              (typeof browser !== 'undefined' && browser.storage && browser.storage.local);
    if (api && api.set) {
      try {
        var res = api.set({ vitoolSettings: settings });
        if (res && res.catch) res.catch(function () {});
      } catch (e) { /* ignored */ }
    }
  }

  document.addEventListener('DOMContentLoaded', function () {
    var boxes = Array.prototype.slice.call(document.querySelectorAll('input[data-key]'));
    storageGet(function (settings) {
      boxes.forEach(function (box) {
        box.checked = settings[box.dataset.key] !== false;
        box.addEventListener('change', function () {
          settings[box.dataset.key] = box.checked;
          storageSet(settings);
        });
      });
    });

    var open = document.getElementById('open-vtop');
    if (open) {
      open.addEventListener('click', function () {
        var api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);
        if (api && api.tabs && api.tabs.create) api.tabs.create({ url: 'https://vtop.vit.ac.in/' });
        else window.open('https://vtop.vit.ac.in/', '_blank');
      });
    }

    /* Quick access: navigate the CURRENT VTOP tab by clicking its menu
       item — no hunting through VTOP's sidebar. Falls back to opening
       VTOP home if the tab isn't VTOP or the item can't be found. */
    var status = document.getElementById('quickStatus');
    Array.prototype.forEach.call(document.querySelectorAll('#quickNav button'), function (btn) {
      btn.addEventListener('click', function () { quickGo(btn.dataset.go); });
    });

    function quickGo(kind) {
      var api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);
      function say(msg) { if (status) status.textContent = msg; }
      if (!api || !api.tabs || !api.scripting) {
        say('Open VTOP first, then use the VITOOL bar at the top of the page.');
        return;
      }
      api.tabs.query({ active: true, currentWindow: true }, function (tabs) {
        var tab = tabs && tabs[0];
        if (!tab || !/^https:\/\/(vtop|vtopcc)\.vit\.ac\.in\//.test(tab.url || '')) {
          api.tabs.create({ url: 'https://vtop.vit.ac.in/' });
          say('Opened VTOP — sign in, then tap again.');
          return;
        }
        var done = function (results) {
          var ok = results && results[0] && results[0].result;
          say(ok ? 'Opening…' : 'Could not find that menu item on this page — open VTOP home and tap again.');
          if (!ok) window.close();
        };
        try {
          var p = api.scripting.executeScript({ target: { tabId: tab.id }, func: navigateInPage, args: [kind] }, done);
          if (p && p.catch) p.catch(function () { say('Popup access blocked here — use the top bar on the VTOP page.'); });
        } catch (e) {
          say('Popup access blocked here — use the top bar on the VTOP page.');
        }
      });
    }

    /* Runs INSIDE the VTOP tab (serialized by executeScript — keep it
       fully self-contained, no outer references). */
    function navigateInPage(kind) {
      var words = {
        marks: ['marks view', 'mark view', 'marks'],
        attendance: ['attendance'],
        course: ['course page', 'coursepage', 'my courses', 'courses'],
        da: ['da upload', 'digital assignment', 'assignments'],
        timetable: ['time table', 'timetable'],
        calendar: ['academic calendar', 'calendar']
      }[kind] || [];
      function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim().toLowerCase(); }
      function clickDeep(el) {
        var target = el.closest ? (el.closest('a, button, [routerlink], [onclick], [role="button"], li, [tabindex]') || el) : el;
        ['mousedown', 'mouseup', 'click'].forEach(function (t) {
          try { target.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window })); } catch (e) {}
        });
        try { target.click(); } catch (e) {}
        return true;
      }
      var cands = Array.prototype.slice.call(document.querySelectorAll('a, li, button, [title], [aria-label], [routerlink], [onclick], span'))
        .filter(function (el) { return !el.closest('.vitool-nav'); });
      for (var w = 0; w < words.length; w++) {
        var needle = words[w];
        for (var i = 0; i < cands.length; i++) {
          var el = cands[i];
          var hay = [norm(el.getAttribute && el.getAttribute('title')),
                     norm(el.getAttribute && el.getAttribute('aria-label')),
                     norm(el.textContent),
                     norm(el.getAttribute && (el.getAttribute('routerlink') || el.getAttribute('href'))).replace(/[-_/]/g, ' ')];
          if (hay.indexOf(needle) !== -1) return clickDeep(el);
        }
      }
      for (var w2 = 0; w2 < words.length; w2++) {
        for (var j = 0; j < cands.length; j++) {
          var c = cands[j];
          var h = norm(c.getAttribute && c.getAttribute('title')) + ' ' + norm(c.textContent);
          if (h.indexOf(words[w2]) !== -1 && h.length < 80) return clickDeep(c);
        }
      }
      return false;
    }
  });
})();
