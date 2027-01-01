/*
 * VITOOL — home (Spotlight) page helpers.
 *
 * 1) Hide CGPA: blurs the numeric values in VTOP's "CGPA and CREDIT
 *    Status" panel (Current CGPA, Earned Credits, Total Credits) so a
 *    shared screen or screenshot doesn't broadcast them. Hovering a
 *    blurred value peeks at it; the popup toggle turns this off.
 *
 * 2) Forthcoming Digital Assignments: VTOP's home already lists the
 *    upcoming DA deadlines (Course | Title | Last Date). VITOOL adds a
 *    days-left countdown, urgency colours, Google Calendar links and a
 *    one-click .ics export — no need to open every course page.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  /* ---------------- Hide CGPA ---------------- */

  function findCgpaPanel() {
    var leaves = V.$$('td, th, span, div, h1, h2, h3, h4, h5, strong, b').filter(function (el) {
      return el.children.length === 0 && /current cgpa/i.test(V.text(el));
    });
    for (var i = 0; i < leaves.length; i++) {
      var node = leaves[i];
      for (var depth = 0; depth < 7 && node; depth++) {
        var t = V.norm(V.text(node));
        if (t.indexOf('current cgpa') !== -1 && t.indexOf('earned credits') !== -1 && t.length < 600) {
          return node;
        }
        node = node.parentElement;
      }
    }
    return null;
  }

  function setCgpaBlur(on) {
    var panel = findCgpaPanel();
    if (!panel) return 0;
    var count = 0;
    V.$$('td, th, span, div, strong, b', panel).forEach(function (el) {
      var isValue = el.children.length === 0 && /^\s*\d+(\.\d+)?\s*$/.test(V.text(el));
      if (isValue) {
        el.classList.toggle('vitool-cgpa-blurred', on);
        if (on) {
          el.title = 'Hidden by VITOOL — hover to peek, or turn off “Hide CGPA” in the VITOOL popup';
          count++;
        }
      } else if (!on) {
        el.classList.remove('vitool-cgpa-blurred');
      }
    });
    return count;
  }

  /* ---------------- Forthcoming Digital Assignments ---------------- */

  function findForthcomingTable() {
    var tables = V.allTables();
    for (var i = 0; i < tables.length; i++) {
      var idx = V.headerIndex(tables[i]);
      var lastDate = V.colIndex(idx, ['last date', 'due date', 'deadline']);
      var course = V.colIndex(idx, ['course name', 'course title', 'course']);
      var title = V.colIndex(idx, ['title', 'assignment']);
      if (lastDate >= 0 && (course >= 0 || title >= 0)) {
        var near = tables[i].parentElement ? V.norm(V.text(tables[i].parentElement)).slice(0, 2000) : '';
        if (/forthcoming|digital assignment|upcoming/.test(near) || V.colIndex(idx, ['uploaded']) >= 0) {
          return { table: tables[i], lastDate: lastDate, course: course, title: title };
        }
      }
    }
    return null;
  }

  function enhanceForthcoming() {
    var found = findForthcomingTable();
    if (!found) return;
    var table = found.table;
    var idx = V.headerIndex(table);
    var rows = V.bodyRows(table);
    if (!rows.length) return;

    if (!table.previousElementSibling || !table.previousElementSibling.classList.contains('vitool-toolbar')) {
      var bar = V.make('div', 'vitool-toolbar vitool-injected');
      var btn = V.make('button', 'vitool-btn vitool-btn-secondary');
      btn.type = 'button';
      btn.textContent = '📅 Sync these deadlines (.ics)';
      var status = V.make('span', 'vitool-status');
      btn.addEventListener('click', function () {
        var events = [];
        rows.forEach(function (tr) {
          var ev = rowEvent(found, tr);
          if (ev) events.push(ev);
        });
        if (!events.length) { status.textContent = 'No readable dates yet.'; return; }
        V.calendar.downloadICS('vitool-forthcoming-dues.ics', events, 'VITOOL DA Dues');
        status.textContent = events.length + ' deadline(s) saved.';
      });
      bar.appendChild(btn);
      bar.appendChild(status);
      table.parentNode.insertBefore(bar, table);
    }

    if (V.colIndex(idx, ['vitool']) < 0 && V.colIndex(idx, ['days left']) < 0) {
      V.insertColumn(table, -1, 'Days Left', 'vitool-head');
    }
    var col = V.colIndex(V.headerIndex(table), ['days left']);
    if (col < 0) return;
    rows.forEach(function (tr) {
      var cell = V.rowCells(tr)[col];
      if (!cell) return;
      var ev = rowEvent(found, tr);
      cell.textContent = '';
      if (!ev) { cell.textContent = '—'; return; }
      var days = V.logic.daysUntil(ev.start, new Date());
      var chip = V.make('span', 'vitool-due-chip ' + (days < 0 ? 'vitool-chip-past' : days <= 2 ? 'vitool-chip-soon' : 'vitool-chip-ok'),
        days < 0 ? 'overdue' : days === 0 ? 'due today' : days + 'd left');
      cell.appendChild(chip);
      var a = V.make('a', null, ' 🗓');
      a.href = V.calendar.googleCalendarUrl(ev);
      a.target = '_blank';
      a.rel = 'noopener';
      a.title = 'Add to Google Calendar';
      cell.appendChild(a);
    });
  }

  function rowEvent(found, tr) {
    var dateText = V.cellText(tr, found.lastDate);
    var date = V.logic.parseDateFlexible(dateText);
    if (!date) {
      var m = String(dateText).match(/(\d{1,2}[-\/][A-Za-z]{3,9}[-\/]\d{4}|\d{1,2}[-\/]\d{1,2}[-\/]\d{4}|\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{1,2}-\d{1,2})/);
      if (m) date = V.logic.parseDateFlexible(m[1]);
    }
    if (!date) return null;
    var course = found.course >= 0 ? V.cellText(tr, found.course).trim() : '';
    var title = found.title >= 0 ? V.cellText(tr, found.title).trim() : '';
    var end = new Date(date.getTime());
    end.setHours(23, 59, 0, 0);
    return {
      title: 'DA due: ' + [course, title].filter(Boolean).join(' — '),
      start: date, end: end, allDay: true,
      description: 'Digital Assignment deadline from VTOP home page.'
    };
  }

  function run(settings) {
    if (!settings) settings = V.DEFAULT_SETTINGS;
    try { setCgpaBlur(settings.hideCgpa !== false); } catch (e) { V.log('cgpa hide failed', e); }
    if (settings.homeDues !== false) {
      try { enhanceForthcoming(); } catch (e) { V.log('forthcoming dues failed', e); }
    } else {
      V.$$('.vitool-due-chip').forEach(function (n) { n.remove(); });
    }
  }

  V.modules = V.modules || {};
  V.modules.home = { run: run, findCgpaPanel: findCgpaPanel, findForthcoming: findForthcomingTable };
})(typeof window !== 'undefined' ? window : globalThis);
