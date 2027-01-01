/*
 * VITOOL — attendance calculator column.
 *
 * Supports both VTOP layouts:
 *   old: Course Code | Course Title | Course Type | … | Attended Classes
 *   new: Course Detail ("BCSE209L - Machine Learning - Theory Only") |
 *        Class Detail | Faculty Detail | Attended Classes/Days |
 *        Total Classes | Attendance Percentage | Debar Status | …
 * The course type is read from its own column when present, otherwise
 * mined from the row text ("Theory Only", "Lab Only", "Soft Skill", …).
 * Appends a "75% Alert" column: skips left, or must-attend count (the
 * debar line). See lib/logic.js for the maths.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  function findAttendanceTable() {
    var tables = V.allTables();
    for (var i = 0; i < tables.length; i++) {
      var idx = V.headerIndex(tables[i]);
      var attended = V.colIndex(idx, ['attended classes/days', 'attended classes/day', 'attended classes', 'attended class', 'classes attended']);
      var total = V.colIndex(idx, ['total classes', 'total class', 'classes held', 'conducted classes']);
      var pct = V.colIndex(idx, ['attendance percentage', 'attendance %', 'percentage']);
      var code = V.colIndex(idx, ['course code', 'course detail']);
      var debar = V.colIndex(idx, ['debar']);
      if (attended >= 0 && total >= 0 && pct >= 0 && (code >= 0 || debar >= 0)) {
        return { table: tables[i], attended: attended, total: total, pct: pct, code: code, debar: debar };
      }
      // looser fallback: attended+total+percentage without code/debar
      if (attended >= 0 && total >= 0 && pct >= 0) {
        return { table: tables[i], attended: attended, total: total, pct: pct, code: code, debar: debar };
      }
    }
    return null;
  }

  var TYPE_RE = /(embedded theory|embedded lab|theory only|lab only|soft skill|project only|project work|theory|lab)/i;

  function typeForRow(tr, typeCol, detailCol) {
    if (typeCol >= 0) {
      var t = V.cellText(tr, typeCol).trim();
      if (t) return t;
    }
    var hay = detailCol >= 0 ? V.cellText(tr, detailCol) : V.text(tr);
    var m = TYPE_RE.exec(hay);
    if (m) return m[1];
    var m2 = TYPE_RE.exec(V.text(tr));
    return m2 ? m2[1] : '';
  }

  /* Worst-case fallback: if VTOP ever renders attendance as divs
     instead of a <table>, find the header leaf ("Attended Classes/Days"),
     climb to its grid container, map columns from the header row's
     children, and append alert chips to each row element. */
  function findDivAttendance() {
    var leaves = V.$$('td, th, span, div').filter(function (el) {
      return el.children.length === 0 && /attended classes/i.test(V.text(el));
    });
    for (var i = 0; i < leaves.length; i++) {
      var node = leaves[i];
      for (var depth = 0; depth < 6 && node; depth++) {
        var kids = Array.prototype.slice.call(node.children || []);
        var headerIdx = kids.findIndex(function (k) { return /attended classes/i.test(V.text(k)); });
        var totalIdx = kids.findIndex(function (k) { return /total classes/i.test(V.text(k)); });
        if (headerIdx >= 0 && totalIdx >= 0 && kids.length >= 4) {
          var rows = kids.filter(function (k) { return /%/.test(V.text(k)) && k.children.length >= 4; });
          if (rows.length >= 2) {
            return { headerRow: node, kids: kids, attendedIdx: headerIdx, totalIdx: totalIdx, rows: rows };
          }
        }
        node = node.parentElement;
      }
    }
    return null;
  }

  function runDivFallback() {
    var found = findDivAttendance();
    if (!found) return false;
    if (found.headerRow.dataset.vitoolDivDone) return true;
    found.headerRow.dataset.vitoolDivDone = '1';
    var pctIdx = found.kids.findIndex(function (k) { return /percentage/i.test(V.text(k)); });
    found.rows.forEach(function (row) {
      var cells = Array.prototype.slice.call(row.children);
      var attended = parseFloat(String(cells[found.attendedIdx] ? V.text(cells[found.attendedIdx]) : '').replace(/[^0-9.]/g, ''));
      var total = parseFloat(String(cells[found.totalIdx] ? V.text(cells[found.totalIdx]) : '').replace(/[^0-9.]/g, ''));
      if (!isFinite(attended) || !isFinite(total)) return;
      var m = TYPE_RE.exec(V.text(row));
      var alert = V.logic.attendanceAlert(attended, total, m ? m[1] : '');
      var chip = V.make('span', 'vitool-alert-cell vitool-chip-inline vitool-alert-' + alert.level,
        '75%: ' + alert.message);
      row.appendChild(chip);
    });
    return true;
  }

  function run() {
    var found = findAttendanceTable();
    if (!found) { runDivFallback(); return; }
    var table = found.table;
    var idx = V.headerIndex(table);
    var typeCol = V.colIndex(idx, ['course type', 'type of course']);

    var existing = V.headerIndex(table)['75% alert'];
    var rows = V.bodyRows(table);
    if (existing === undefined) {
      if (!rows.length) return;
      V.insertColumn(table, -1, '75% Alert', 'vitool-alert-head');
      existing = V.headerIndex(table)['75% alert'];
    }
    if (existing === undefined) return;
    table.dataset.vitoolAttendance = '1';

    rows.forEach(function (tr) {
      var cells = V.rowCells(tr);
      var cell = cells[existing];
      if (!cell) return;
      var attended = parseFloat(String(V.cellText(tr, found.attended)).replace(/[^0-9.]/g, ''));
      var total = parseFloat(String(V.cellText(tr, found.total)).replace(/[^0-9.]/g, ''));
      var type = typeForRow(tr, typeCol, found.code);
      var alert = V.logic.attendanceAlert(attended, total, type);
      cell.className = 'vitool-injected vitool-alert-' + alert.level;
      cell.textContent = '';
      var main = V.make('span', 'vitool-alert-cell', alert.message);
      cell.appendChild(main);
      if (alert.ok) {
        var pctText = found.pct >= 0 ? V.cellText(tr, found.pct).trim() : '';
        var sub = V.make('span', 'vitool-alert-sub');
        sub.textContent = (pctText ? pctText.replace(/%$/, '') + '% · ' : alert.percent + '% · ') +
          attended + '/' + total;
        cell.appendChild(sub);
        var debar = found.debar >= 0 ? V.cellText(tr, found.debar).trim() : '';
        if (debar && debar !== '-' && !/^no$/i.test(debar)) {
          var warn = V.make('span', 'vitool-alert-sub vitool-debarred');
          warn.textContent = '⚠ VTOP: ' + debar;
          cell.appendChild(warn);
          cell.classList.add('vitool-alert-danger');
        }
      }
      cell.title = 'Attended ' + attended + ' of ' + total + ' ' + (alert.lab ? 'labs' : 'classes') +
        ' — VIT requires at least 75% to sit the exams.';
    });
  }

  V.modules = V.modules || {};
  V.modules.attendance = { run: run, findTable: findAttendanceTable };
})(typeof window !== 'undefined' ? window : globalThis);
