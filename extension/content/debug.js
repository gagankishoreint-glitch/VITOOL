/*
 * VITOOL — diagnostics panel (off by default).
 *
 * VTOP changes its pages without notice; when a feature stops
 * recognising a table, this panel shows exactly what VITOOL can see —
 * every table's headers and which detectors matched — so a screenshot
 * of it is enough to fix the feature. Enable it from the VITOOL popup
 * ("Diagnostics panel"), screenshot it, and send it over.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  function describe() {
    var lines = ['VITOOL diagnostics — ' + location.pathname, ''];
    var tables = V.allTables();
    lines.push('tables found: ' + tables.length);
    tables.forEach(function (table, i) {
      var head = V.headerCells(table).cells.map(function (c) {
        return V.text(c).replace(/\s+/g, ' ').trim();
      }).filter(Boolean).join(' | ');
      var rows = 0;
      try { rows = V.bodyRows(table).length; } catch (e) { rows = -1; }
      lines.push('[' + i + '] rows=' + rows + ' headers: ' + (head.slice(0, 220) || '(none)'));
    });
    lines.push('');
    function has(name, fn) {
      try { lines.push(name + ': ' + (fn() ? 'MATCH' : '—')); }
      catch (e) { lines.push(name + ': error ' + e.message); }
    }
    var mods = V.modules || {};
    has('attendance table', function () { return mods.attendance && mods.attendance.findTable && mods.attendance.findTable(); });
    has('marks tables', function () {
      return V.allTables().some(function (t) {
        var idx = V.headerIndex(t);
        return V.colIndex(idx, ['mark title', 'assessment']) >= 0 && V.colIndex(idx, ['scored mark', 'scored']) >= 0;
      });
    });
    has('course list (DA dues)', function () {
      return V.allTables().some(function (t) {
        var idx = V.headerIndex(t);
        return V.colIndex(idx, ['course title']) >= 0 && V.colIndex(idx, ['dashboard']) >= 0;
      });
    });
    has('exam table', function () { return mods.exam && mods.exam.findTable && mods.exam.findTable(); });
    has('academic calendar', function () { return mods.academicCalendar && mods.academicCalendar.findTable && mods.academicCalendar.findTable(); });
    has('cgpa panel (home)', function () { return mods.home && mods.home.findCgpaPanel && mods.home.findCgpaPanel(); });
    has('forthcoming DA (home)', function () { return mods.home && mods.home.findForthcoming && mods.home.findForthcoming(); });
    lines.push('');
    lines.push('injected: nav=' + !!V.$('.vitool-nav') +
      ' toolbars=' + V.$$('.vitool-toolbar').length +
      ' marksClone=' + !!V.$('.vitool-marks-clone'));
    return lines.join('\n');
  }

  function run(settings) {
    var existing = V.$('.vitool-debug');
    if (!settings || !settings.debug) {
      if (existing) existing.remove();
      return;
    }
    var panel = existing;
    if (!panel) {
      panel = V.make('div', 'vitool-debug vitool-injected');
      var head = V.make('div', 'vitool-debug-head');
      head.appendChild(V.make('span', null, '🛠 VITOOL diagnostics (screenshot this)'));
      var close = V.make('button', 'vitool-debug-close', '×');
      close.type = 'button';
      close.title = 'Hide for this page (re-enable in the VITOOL popup)';
      close.addEventListener('click', function () { panel.style.display = 'none'; });
      head.appendChild(close);
      panel.appendChild(head);
      panel.appendChild(V.make('pre', 'vitool-debug-body'));
      document.body.appendChild(panel);
    }
    panel.style.display = '';
    var body = panel.querySelector('.vitool-debug-body');
    if (body) body.textContent = describe();
  }

  V.modules = V.modules || {};
  V.modules.debug = { run: run };
})(typeof window !== 'undefined' ? window : globalThis);
