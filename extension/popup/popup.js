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
  });
})();
