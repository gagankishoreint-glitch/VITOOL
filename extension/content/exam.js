/*
 * VITOOL — exam timetable → calendar.
 *
 * On the Time Table / Exam Schedule page, ViBoot offered one-click sync
 * of exam date, time and venue to Google Calendar. VITOOL adds a
 * ".ics" export (double-click → Apple Calendar on a Mac, importable
 * into Google Calendar anywhere) and a per-exam Google Calendar link.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  function parseTimeRange(text) {
    var m = String(text || '').match(/(\d{1,2})[:.](\d{2})\s*([AaPp][Mm])?\s*(?:[-–—]|to)\s*(\d{1,2})[:.](\d{2})\s*([AaPp][Mm])?/);
    if (!m) {
      var single = String(text || '').match(/\b(\d{1,2})[:.](\d{2})\s*([AaPp][Mm])?\b/);
      if (!single) return null;
      var s = toDate(single);
      return { start: s, end: new Date(s.getTime() + 3 * 3600000) };
    }
    var start = toDate(m.slice(1, 4));
    var end = toDate(m.slice(4, 7));
    if (end && start && end <= start) end.setHours(end.getHours() + 12);
    return { start: start, end: end };
  }

  function toDate(p) {
    var h = parseInt(p[0], 10), min = parseInt(p[1], 10), ap = (p[2] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12;
    if (ap === 'AM' && h === 12) h = 0;
    if (h > 23 || min > 59) return null;
    var d = new Date();
    d.setHours(h, min, 0, 0);
    return d;
  }

  function atDate(datePart, timePart) {
    var d = new Date(datePart.getTime());
    d.setHours(timePart.getHours(), timePart.getMinutes(), 0, 0);
    return d;
  }

  function findExamTable() {
    var tables = V.allTables();
    for (var i = 0; i < tables.length; i++) {
      var idx = V.headerIndex(tables[i]);
      var date = V.colIndex(idx, ['exam date', 'date']);
      var course = V.colIndex(idx, ['course title', 'course name', 'course code', 'course detail', 'subject']);
      var time = V.colIndex(idx, ['exam time', 'time', 'timing', 'slot timing']);
      var venue = V.colIndex(idx, ['venue', 'room', 'hall', 'location', 'venue / room']);
      if (date >= 0 && course >= 0 && (time >= 0 || venue >= 0)) {
        // the attendance table also has a date-ish layout; require exam-ish words nearby
        var near = V.norm(V.text(tables[i].parentElement)).slice(0, 4000);
        if (/exam|fat|quiz|midterm|mid-term/.test(near) || V.colIndex(idx, ['exam']) >= 0) {
          return { table: tables[i], date: date, course: course, time: time, venue: venue };
        }
      }
    }
    return null;
  }

  function rowEvent(found, idx, tr) {
    var dateText = V.cellText(tr, found.date);
    var date = null;
    var dm = String(dateText).match(/(\d{1,2}[-\/][A-Za-z]{3,9}[-\/]\d{4}|\d{1,2}[-\/]\d{1,2}[-\/]\d{4}|\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{1,2}-\d{1,2})/);
    if (dm) date = V.logic.parseDateFlexible(dm[0]);
    if (!date) date = V.logic.parseDateFlexible(dateText);
    if (!date) return null;

    var titleBits = [];
    var codeCol = V.colIndex(idx, ['course code']);
    if (codeCol >= 0) titleBits.push(V.cellText(tr, codeCol).trim());
    titleBits.push(V.cellText(tr, found.course).trim());
    var title = titleBits.filter(Boolean).join(' — ') || 'Exam';

    var timeText = found.time >= 0 ? V.cellText(tr, found.time) : '';
    if (!parseTimeRange(timeText)) timeText = dateText; // combined "date & time" cell
    var range = parseTimeRange(timeText);
    var start, end, allDay = false;
    if (range && range.start) {
      start = atDate(date, range.start);
      end = range.end ? atDate(date, range.end) : null;
    } else {
      start = date; allDay = true;
      end = new Date(date.getTime()); end.setHours(23, 59, 0, 0);
    }
    var venue = found.venue >= 0 ? V.cellText(tr, found.venue).replace(/\s+/g, ' ').trim() : '';
    var ev = { title: 'Exam: ' + title, start: start, end: end, allDay: allDay,
               venue: venue || undefined, description: 'Exam timetable from VTOP. Venue: ' + (venue || '-') };
    return ev;
  }

  function run() {
    var found = findExamTable();
    if (!found) return;
    var table = found.table;
    var idx = V.headerIndex(table);

    if (!table.previousElementSibling || !table.previousElementSibling.classList.contains('vitool-toolbar')) {
      var bar = V.make('div', 'vitool-toolbar vitool-injected');
      var btn = V.make('button', 'vitool-btn vitool-btn-secondary');
      btn.type = 'button';
      btn.textContent = '📅 Sync exam timetable with Calendar (.ics)';
      var status = V.make('span', 'vitool-status');
      btn.addEventListener('click', function () {
        var events = [];
        V.bodyRows(table).forEach(function (tr) {
          var ev = rowEvent(found, idx, tr);
          if (ev) events.push(ev);
        });
        if (!events.length) { status.textContent = 'No exam dates could be read from this table.'; return; }
        V.calendar.downloadICS('vitool-exam-timetable.ics', events, 'VITOOL Exam Timetable');
        status.textContent = events.length + ' exam(s) saved — double-click the file to add them to Calendar.';
      });
      bar.appendChild(btn);
      bar.appendChild(status);
      table.parentNode.insertBefore(bar, table);
    }

    // Per-row "Add to Google Calendar" column (once per table render)
    if (V.colIndex(idx, ['calendar']) < 0 && V.bodyRows(table).length) {
      V.insertColumn(table, -1, 'Calendar', 'vitool-cal-head');
    }
    var calCol = V.colIndex(V.headerIndex(table), ['calendar']);
    if (calCol >= 0) {
      V.bodyRows(table).forEach(function (tr) {
        var cell = V.rowCells(tr)[calCol];
        if (!cell || cell.dataset.vitoolDone) return;
        cell.dataset.vitoolDone = '1';
        var ev = rowEvent(found, idx, tr);
        if (!ev) { cell.textContent = '—'; return; }
        var a = V.make('a', null, '🗓 Google');
        a.href = V.calendar.googleCalendarUrl(ev);
        a.target = '_blank';
        a.rel = 'noopener';
        a.title = 'Add this exam to Google Calendar';
        cell.appendChild(a);
      });
    }
  }

  V.modules = V.modules || {};
  V.modules.exam = { run: run, findTable: findExamTable };
})(typeof window !== 'undefined' ? window : globalThis);
