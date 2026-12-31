/*
 * VITOOL — attendance calculator column.
 *
 * Finds VTOP's attendance table (headers: Course Code / Attended Classes /
 * Total Classes / Attendance …) and appends a "75% Alert" column telling
 * you how many more classes/labs you can skip — or must attend — to stay
 * at or above the 75% minimum. See lib/logic.js for the maths; the
 * numbers reproduce ViBoot's screenshot alerts exactly.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  function findAttendanceTable() {
    var tables = V.allTables();
    for (var i = 0; i < tables.length; i++) {
      var idx = V.headerIndex(tables[i]);
      var attended = V.colIndex(idx, ['attended classes', 'attended class', 'classes attended']);
      var total = V.colIndex(idx, ['total classes', 'total class', 'classes held', 'conducted']);
      var code = V.colIndex(idx, ['course code']);
      if (attended >= 0 && total >= 0 && code >= 0) {
        return { table: tables[i], attended: attended, total: total, code: code };
      }
    }
    return null;
  }

  function run() {
    var found = findAttendanceTable();
    if (!found) return;
    var table = found.table;
    var idx = V.headerIndex(table);
    var typeCol = V.colIndex(idx, ['course type', 'type of course']);
    var pctCol = V.colIndex(idx, ['attendance percentage', 'attendance %', 'percentage']);

    // Column already added for this rendering of the table?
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
      var attended = V.logic ? parseFloat(String(V.cellText(tr, found.attended)).replace(/[^0-9.]/g, '')) : NaN;
      var total = parseFloat(String(V.cellText(tr, found.total)).replace(/[^0-9.]/g, ''));
      var type = typeCol >= 0 ? V.cellText(tr, typeCol) : '';
      var alert = V.logic.attendanceAlert(attended, total, type);
      cell.className = 'vitool-injected vitool-alert-' + alert.level;
      cell.textContent = '';
      var main = V.make('span', 'vitool-alert-cell', alert.message);
      cell.appendChild(main);
      if (alert.ok) {
        var sub = V.make('span', 'vitool-alert-sub');
        if (pctCol >= 0 && V.cellText(tr, pctCol).trim()) {
          sub.textContent = V.cellText(tr, pctCol).trim() + '%';
        } else {
          sub.textContent = String(attended) + '/' + String(total) + ' · ' + alert.percent + '%';
        }
        cell.appendChild(sub);
      }
      cell.title = 'Attended ' + attended + ' of ' + total + ' ' + (alert.lab ? 'labs' : 'classes') +
        ' — VIT requires at least 75%.';
    });
  }

  V.modules = V.modules || {};
  V.modules.attendance = { run: run };
})(typeof window !== 'undefined' ? window : globalThis);
