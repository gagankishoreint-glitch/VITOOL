/*
 * VITOOL — shared DOM helpers for content scripts.
 * Everything is namespaced under window.VITOOL and every node we inject
 * carries a `vitool-*` class so features can be removed cleanly and our
 * MutationObserver can tell our own changes apart from VTOP's.
 */
(function (global) {
  'use strict';

  var V = global.VITOOL || (global.VITOOL = {});
  V.logic = global.VITOOLLogic;

  V.DEFAULT_SETTINGS = {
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

  V.log = function () {
    if (global.console && console.log) console.log.apply(console, ['[VITOOL]'].concat([].slice.call(arguments)));
  };

  V.$ = function (sel, root) { return (root || document).querySelector(sel); };
  V.$$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  V.norm = function (s) {
    return String(s || '').replace(/ /g, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
  };

  V.text = function (el) { return el ? (el.textContent || '') : ''; };

  V.make = function (tag, className, text) {
    var el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined && text !== null) el.textContent = text;
    return el;
  };

  V.isClone = function (node) {
    return !!(node && node.closest && node.closest('.vitool-marks-clone'));
  };

  /* Header cells of a table's first row (th preferred, else first tr). */
  V.headerCells = function (table) {
    var headRow = table.querySelector('thead tr') ||
      V.$$('tr', table).filter(function (tr) { return tr.querySelector('th'); })[0] ||
      table.querySelector('tr');
    if (!headRow) return { row: null, cells: [] };
    var cells = V.$$(':scope > th, :scope > td', headRow);
    // a header row is mostly <th>; if it is all <td> it is a data row
    if (!headRow.querySelector('th') && cells.length && V.norm(V.text(cells[0])).indexOf('sl') !== 0) {
      // still usable (some VTOP tables style headers as td) — caller decides
    }
    return { row: headRow, cells: cells };
  };

  /* Map normalised header text -> column index. */
  V.headerIndex = function (table) {
    var cells = V.headerCells(table).cells;
    var map = {};
    cells.forEach(function (cell, i) {
      var key = V.norm(V.text(cell));
      if (key && !(key in map)) map[key] = i;
    });
    return map;
  };

  /* Find a column index by any of several candidate header fragments. */
  V.colIndex = function (indexMap, candidates) {
    for (var i = 0; i < candidates.length; i++) {
      var c = candidates[i];
      if (c in indexMap) return indexMap[c];
      for (var key in indexMap) {
        if (indexMap.hasOwnProperty(key) && key.indexOf(c) !== -1) return indexMap[key];
      }
    }
    return -1;
  };

  V.rowCells = function (tr) {
    return V.$$(':scope > td, :scope > th', tr);
  };

  V.cellText = function (tr, idx) {
    if (idx < 0) return '';
    var cells = V.rowCells(tr);
    return idx < cells.length ? V.text(cells[idx]) : '';
  };

  /* All body rows of a table (everything after the header row). */
  V.bodyRows = function (table) {
    var head = V.headerCells(table).row;
    return V.$$('tr', table).filter(function (tr) {
      return tr !== head && tr.querySelector('td') && !V.isClone(tr);
    });
  };

  V.allTables = function () {
    return V.$$('table').filter(function (t) { return !V.isClone(t); });
  };

  /* Insert a cell at a given column position in every row. */
  V.insertColumn = function (table, atIndex, headerText, headerClass) {
    var head = V.headerCells(table);
    if (!head.row) return -1;
    var th = document.createElement(head.cells[0] && head.cells[0].tagName === 'TH' ? 'th' : 'td');
    th.className = 'vitool-injected ' + (headerClass || '');
    th.textContent = headerText;
    var headCells = V.rowCells(head.row);
    if (atIndex < 0 || atIndex > headCells.length) head.row.appendChild(th);
    else if (atIndex < headCells.length) head.row.insertBefore(th, headCells[atIndex]);
    else head.row.appendChild(th);
    V.bodyRows(table).forEach(function (tr) {
      var td = document.createElement('td');
      td.className = 'vitool-injected';
      var cells = V.rowCells(tr);
      if (atIndex >= 0 && atIndex < cells.length) tr.insertBefore(td, cells[atIndex]);
      else tr.appendChild(td);
      tr.dataset.vitoolCol = '1';
    });
    return atIndex < 0 ? V.rowCells(head.row).length - 1 : atIndex;
  };

  /* Remove a column we previously inserted (cells marked .vitool-injected
     that are siblings from insertColumn carry data-vitool-col on rows). */
  V.removeInjectedColumns = function () {
    V.$$('td.vitool-injected, th.vitool-injected').forEach(function (c) { c.remove(); });
    V.$$('tr[data-vitool-col]').forEach(function (tr) { delete tr.dataset.vitoolCol; });
  };

  V.removeAllInjected = function () {
    V.removeInjectedColumns();
    V.$$('.vitool-nav, .vitool-toolbar, .vitool-marks-clone, .vitool-banner-host-note').forEach(function (n) { n.remove(); });
    document.documentElement.classList.remove('vitool-marks-active');
    V.$$('table').forEach(function (t) { delete t.dataset.vitoolMarks; delete t.dataset.vitoolDues; });
  };

  /* Settings: chrome.storage.local when available (Chrome/Edge/Brave/Arc
     on macOS, and Safari's converted extension), in-memory otherwise. */
  V.memorySettings = null;
  V.loadSettings = function (cb) {
    var api = global.chrome && chrome.storage && chrome.storage.local;
    if (api) {
      api.get({ vitoolSettings: V.DEFAULT_SETTINGS }, function (res) {
        cb(Object.assign({}, V.DEFAULT_SETTINGS, (res && res.vitoolSettings) || {}));
      });
    } else {
      cb(V.memorySettings || V.DEFAULT_SETTINGS);
    }
  };

  V.saveSettings = function (settings, cb) {
    V.memorySettings = settings;
    var api = global.chrome && chrome.storage && chrome.storage.local;
    if (api) api.set({ vitoolSettings: settings }, cb || function () {});
  };

  /* Ask the background worker to download a URL under a custom filename.
     Falls back to a plain anchor download (works same-origin, including
     in Safari where service workers differ) if the worker is unreachable. */
  V.downloadFile = function (url, filename, done) {
    var finished = false;
    function finish(ok) { if (!finished) { finished = true; if (done) done(ok); } }
    try {
      if (global.chrome && chrome.runtime && chrome.runtime.sendMessage) {
        var timer = setTimeout(function () { anchorFallback(); }, 2500);
        chrome.runtime.sendMessage({ type: 'vitool-download', url: url, filename: filename }, function (res) {
          clearTimeout(timer);
          if (chrome.runtime.lastError || !res || !res.ok) anchorFallback();
          else finish(true);
        });
        return;
      }
    } catch (e) { /* fall through */ }
    anchorFallback();

    function anchorFallback() {
      try {
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        setTimeout(function () { a.remove(); }, 1000);
        finish(true);
      } catch (e2) { finish(false); }
    }
  };

  /* Resolve a navigable/downloadable URL from any clickable element —
     the new VTOP UI uses icon buttons, data-* attributes and inline
     onclick handlers instead of plain <a href>. Returns an absolute URL
     or null. */
  V.resolveUrl = function (el) {
    if (!el || !el.nodeType) return null;
    try {
      var a = el.closest ? el.closest('a[href]') : (el.tagName === 'A' ? el : null);
      if (a && a.href && !/^(javascript:|#)/i.test(a.getAttribute('href') || '') && a.href.indexOf('#') !== 0) {
        return a.href;
      }
    } catch (e) { /* ignore */ }
    var attrs = ['data-href', 'data-url', 'data-link', 'data-route', 'data-download-url'];
    var node = el;
    for (var depth = 0; depth < 3 && node; depth++) {
      for (var i = 0; i < attrs.length; i++) {
        var v = node.getAttribute && node.getAttribute(attrs[i]);
        if (v) { try { return new URL(v, document.baseURI).href; } catch (e) { return v; } }
      }
      var oc = node.getAttribute && node.getAttribute('onclick');
      if (oc) {
        var quoted = oc.match(/'([^']+)'|"([^"]+)"/g) || [];
        for (var q = 0; q < quoted.length; q++) {
          var cand = quoted[q].slice(1, -1);
          if (/^https?:\/\//.test(cand) || cand.charAt(0) === '/' ||
              /\.(html?|jsp|do|action|php)([?#]|$)/.test(cand) || cand.indexOf('?') !== -1) {
            try { return new URL(cand, document.baseURI).href; } catch (e) { return cand; }
          }
        }
      }
      node = node.parentElement;
    }
    var rl = el.getAttribute && el.getAttribute('routerlink');
    if (rl) { try { return new URL(rl, document.baseURI).href; } catch (e) { return null; } }
    return null;
  };

  /* Click an element the way a user would: find the nearest clickable
     ancestor and fire the full mousedown/mouseup/click sequence, which
     jQuery-era and Angular-era menus both listen for. */
  V.clickDeep = function (el) {
    if (!el) return false;
    var target = el;
    if (el.closest) {
      target = el.closest('a, button, [routerlink], [onclick], [role="button"], li, [tabindex]') || el;
    }
    try {
      ['mousedown', 'mouseup', 'click'].forEach(function (type) {
        target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window }));
      });
      if (typeof target.click === 'function') target.click();
      if (target !== el && typeof el.click === 'function') el.click();
      return true;
    } catch (e) {
      try { target.click(); return true; } catch (e2) { return false; }
    }
  };

  /* Download text content (e.g. a generated .ics) as a file. */
  V.downloadText = function (filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  };
})(typeof window !== 'undefined' ? window : globalThis);
