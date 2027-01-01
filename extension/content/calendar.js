/*
 * VITOOL — academic calendar → calendar export.
 *
 * VTOP's Calendar page lists the semester as Date | Day | Details with
 * rows like "05.10.2026 & 06.10.2026 — Course wish list registration"
 * or "24.01.2027 to 31.01.2027 — Continuous Assessment Test - 1".
 * VITOOL adds per-event Google Calendar links, a one-click .ics sync
 * for the whole semester, and highlights the next upcoming event so
 * CATs, holidays and deadlines are visible at a glance.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  function findCalendarTable() {
    var tables = V.allTables();
    for (var i = 0; i < tables.length; i++) {
      var idx = V.headerIndex(tables[i]);
      var date = V.colIndex(idx, ['date']);
      var details = V.colIndex(idx, ['details', 'event', 'description', 'particulars']);
      var day = V.colIndex(idx, ['day']);
      if (date >= 0 && details >= 0 && day >= 0) {
        var rows = V.bodyRows(tables[i]);
        // sanity: most rows must start with a parseable date
        var ok = 0;
        rows.forEach(function (tr) {
          if (V.logic.extractDateRanges(V.cellText(tr, date)).length) ok++;
        });
        if (rows.length && ok >= Math.max(1, Math.floor(rows.length / 2))) {
          return { table: tables[i], date: date, details: details, day: day };
        }
      }
    }
    return null;
  }

  function rowEvent(found, tr) {
    var ranges = V.logic.extractDateRanges(V.cellText(tr, found.date));
    if (!ranges.length) ranges = V.logic.extractDateRanges(V.cellText(tr, found.details));
    if (!ranges.length) return null;
    var r = ranges[0];
    var end = new Date(r.end.getTime());
    end.setHours(23, 59, 0, 0);
    var title = V.cellText(tr, found.details).replace(/\s+/g, ' ').trim() || 'Academic calendar';
    return { title: title, start: r.start, end: end, allDay: true,
             description: 'VIT academic calendar. Day: ' + V.cellText(tr, found.day).trim() };
  }

  function run() {
    var found = findCalendarTable();
    if (!found) return;
    var table = found.table;
    var idx = V.headerIndex(table);
    var rows = V.bodyRows(table);
    if (!rows.length) return;

    // toolbar: whole-semester .ics
    if (!table.previousElementSibling || !table.previousElementSibling.classList.contains('vitool-toolbar')) {
      var bar = V.make('div', 'vitool-toolbar vitool-injected');
      var btn = V.make('button', 'vitool-btn vitool-btn-secondary');
      btn.type = 'button';
      btn.textContent = '📅 Sync academic calendar (.ics)';
      var status = V.make('span', 'vitool-status');
      btn.addEventListener('click', function () {
        var events = [];
        rows.forEach(function (tr) {
          var ev = rowEvent(found, tr);
          if (ev) events.push(ev);
        });
        if (!events.length) { status.textContent = 'No dates could be read from this calendar.'; return; }
        V.calendar.downloadICS('vitool-academic-calendar.ics', events, 'VITOOL Academic Calendar');
        status.textContent = events.length + ' event(s) saved — double-click the file to add them to Calendar.';
      });
      bar.appendChild(btn);
      bar.appendChild(status);
      table.parentNode.insertBefore(bar, table);
    }

    // per-row Google Calendar column + next-event highlight
    if (V.colIndex(idx, ['calendar']) < 0) {
      V.insertColumn(table, -1, 'Calendar', 'vitool-cal-head');
    }
    var calCol = V.colIndex(V.headerIndex(table), ['calendar']);
    var today = V.logic.parseDateFlexible(new Date());
    var markedNext = false;
    rows.forEach(function (tr) {
      tr.classList.remove('vitool-next-event');
      var cell = V.rowCells(tr)[calCol];
      if (!cell) return;
      var ev = rowEvent(found, tr);
      cell.textContent = '';
      cell.classList.remove('vitool-injected');
      cell.classList.add('vitool-injected');
      if (!ev) { cell.textContent = '—'; return; }
      var a = V.make('a', null, '🗓 Google');
      a.href = V.calendar.googleCalendarUrl(ev);
      a.target = '_blank';
      a.rel = 'noopener';
      a.title = 'Add to Google Calendar';
      cell.appendChild(a);
      var isFuture = ev.end.getTime() >= today.getTime();
      if (isFuture && !markedNext) {
        markedNext = true;
        tr.classList.add('vitool-next-event');
        var chip = V.make('span', 'vitool-next-chip', ' NEXT · ' + V.logic.daysUntil(ev.start, new Date()) + 'd');
        cell.appendChild(chip);
      }
    });
  }

  V.modules = V.modules || {};
  V.modules.academicCalendar = { run: run, findTable: findCalendarTable };
})(typeof window !== 'undefined' ? window : globalThis);
