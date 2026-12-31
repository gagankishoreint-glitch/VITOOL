/*
 * VITOOL — DA due dates ("Upcoming Dues") + course-material downloads.
 *
 * 1) On the DA Upload / course list page, ViBoot adds an "Upcoming Dues"
 *    column: for every course it opens the course page, finds the
 *    Digital Assignment due date, and shows it with a "(N days left)"
 *    countdown, colour-coded by urgency. Clicking the column header
 *    sorts by due date. VITOOL does the same read-only, and adds
 *    one-click calendar export (.ics for Apple Calendar / Google
 *    Calendar import, plus a per-course Google Calendar link).
 *
 * 2) On a course page, ViBoot adds "Download ALL Materials" /
 *    "Download Selected" / "Download Course Plan" buttons that save the
 *    faculty material with clean filenames
 *    ("<Lecture Topic> - Reference Material I.pdf") instead of VTOP's
 *    cryptic names. VITOOL does the same, numbering duplicates so a
 *    second file for the same lecture no longer overwrites/skips.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});
  var fetchCache = new Map(); // absolute url -> Promise<text>

  function fetchText(url) {
    if (fetchCache.has(url)) return fetchCache.get(url);
    var p = fetch(url, { credentials: 'include' })
      .then(function (r) { return r.text(); })
      .catch(function () { return ''; });
    fetchCache.set(url, p);
    return p;
  }

  /* ---------------------------------------------------------- *
   * 1) Upcoming dues column
   * ---------------------------------------------------------- */

  function findCourseListTable() {
    var tables = V.allTables();
    for (var i = 0; i < tables.length; i++) {
      var idx = V.headerIndex(tables[i]);
      var title = V.colIndex(idx, ['course title', 'course name']);
      var dash = V.colIndex(idx, ['dashboard']);
      if (title >= 0 && dash >= 0) {
        // must look like a list (rows carry links into course pages)
        var rows = V.bodyRows(tables[i]);
        if (rows.length && rows.some(function (tr) { return tr.querySelector('a[href]'); })) {
          return { table: tables[i], titleCol: title, dashCol: dash };
        }
      }
    }
    return null;
  }

  function dashboardHref(row) {
    var anchors = V.$$('a[href]', row);
    var best = null;
    anchors.forEach(function (a) {
      var href = a.href;
      if (!href || /javascript:|#/.test(href)) return;
      var hint = (V.norm(a.title) + ' ' + V.norm(a.getAttribute('class')) + ' ' + V.norm(V.text(a)) + ' ' + href).toLowerCase();
      if (/dashboard|course|material|folder|view/.test(hint)) best = href;
      else if (!best) best = href;
    });
    return best;
  }

  function dueEvent(title, date, type) {
    var end = new Date(date.getTime());
    end.setHours(23, 59, 0, 0);
    return {
      title: 'DA due: ' + title,
      start: date, end: end, allDay: true,
      description: 'Digital Assignment deadline (' + (type || '') + '). Uploaded via VTOP DA Upload.'
    };
  }

  function renderDueCell(cell, courseTitle, courseType, due) {
    cell.textContent = '';
    cell.classList.remove('vitool-due-future', 'vitool-due-soon', 'vitool-due-none');
    if (!due) {
      cell.classList.add('vitool-due-none');
      cell.textContent = 'Nothing Left.';
      cell.dataset.ts = String(Number.MAX_SAFE_INTEGER);
      return;
    }
    var days = V.logic.daysUntil(due, new Date());
    cell.dataset.ts = String(due.getTime());
    cell.classList.add(days <= 2 ? 'vitool-due-soon' : 'vitool-due-future');
    var when = days === 0 ? ' (due today)' : ' (' + days + ' day' + (days === 1 ? '' : 's') + ' left)';
    cell.textContent = V.logic.formatDate(due) + when;

    var ev = dueEvent(courseTitle, due, courseType);
    var actions = V.make('span', 'vitool-due-actions');
    var ics = V.make('a', null, '📅');
    ics.href = 'javascript:void(0)';
    ics.title = 'Download calendar file (.ics) for this deadline';
    ics.addEventListener('click', function (e) {
      e.preventDefault();
      V.calendar.downloadICS('vitool-da-due.ics', [ev], 'VITOOL DA Dues');
    });
    var gcal = V.make('a', null, '🗓');
    gcal.href = V.calendar.googleCalendarUrl(ev);
    gcal.target = '_blank';
    gcal.rel = 'noopener';
    gcal.title = 'Add to Google Calendar';
    actions.appendChild(ics);
    actions.appendChild(gcal);
    cell.appendChild(actions);
  }

  function sortByDue(table, colIdx) {
    var rows = V.bodyRows(table);
    var head = V.headerCells(table).row;
    var asc = head.dataset.vitoolSortAsc !== '1';
    head.dataset.vitoolSortAsc = asc ? '1' : '';
    rows.sort(function (a, b) {
      var ta = parseInt((V.rowCells(a)[colIdx] || {}).dataset.ts || '0', 10);
      var tb = parseInt((V.rowCells(b)[colIdx] || {}).dataset.ts || '0', 10);
      return asc ? ta - tb : tb - ta;
    });
    rows.forEach(function (tr) { tr.parentNode.appendChild(tr); });
  }

  function enhanceDues() {
    var found = findCourseListTable();
    if (!found) return;
    var table = found.table, idx = V.headerIndex(table);
    var doneCol = V.colIndex(idx, ['upcoming dues']);
    var typeCol = V.colIndex(idx, ['course type', 'type']);

    // toolbar: "sync assignments" (calendar export, like ViBoot's button)
    if (!table.previousElementSibling || !table.previousElementSibling.classList.contains('vitool-toolbar')) {
      var bar = V.make('div', 'vitool-toolbar vitool-injected');
      var btn = V.make('button', 'vitool-btn vitool-btn-secondary');
      btn.type = 'button';
      btn.textContent = '📅 Sync assignments with Calendar (.ics)';
      var status = V.make('span', 'vitool-status');
      btn.addEventListener('click', function () {
        var events = table._vitoolDueEvents || [];
        if (!events.length) { status.textContent = 'Still reading due dates — try again in a second.'; return; }
        V.calendar.downloadICS('vitool-da-dues.ics', events, 'VITOOL DA Dues');
        status.textContent = events.length + ' deadline(s) saved — double-click the file to add them to Calendar.';
      });
      bar.appendChild(btn);
      bar.appendChild(status);
      table.parentNode.insertBefore(bar, table);
    }

    if (doneCol < 0) {
      doneCol = V.insertColumn(table, found.titleCol + 1, 'Upcoming Dues', 'vitool-due-head');
      var th = V.rowCells(V.headerCells(table).row)[doneCol];
      if (th) {
        th.classList.add('vitool-sortable');
        th.title = 'Click to sort by due date';
        th.addEventListener('click', function () { sortByDue(table, doneCol); });
      }
    }

    table._vitoolDueEvents = table._vitoolDueEvents || [];
    V.bodyRows(table).forEach(function (tr) {
      var cells = V.rowCells(tr);
      var cell = cells[doneCol];
      if (!cell || cell.dataset.vitoolStarted) return;
      var href = dashboardHref(tr);
      if (!href) return;
      cell.dataset.vitoolStarted = '1';
      cell.textContent = 'Reading…';
      var title = V.cellText(tr, V.colIndex(idx, ['course title', 'course name'])) || 'Course';
      var type = typeCol >= 0 ? V.cellText(tr, typeCol) : '';
      if (!table._vitoolEventsByHref) table._vitoolEventsByHref = {};
      fetchText(href).then(function (html) {
        var text = html.replace(/<script[\s\S]*?<\/script>/gi, ' ')
                       .replace(/<style[\s\S]*?<\/style>/gi, ' ')
                       .replace(/<[^>]+>/g, ' ');
        var dates = V.logic.extractDueDates(text);
        var due = V.logic.findUpcomingDue(dates, new Date());
        renderDueCell(cell, title.trim(), type.trim(), due);
        if (due && !table._vitoolEventsByHref[href]) {
          table._vitoolEventsByHref[href] = 1;
          table._vitoolDueEvents.push(dueEvent(title.trim(), due, type.trim()));
        }
      });
    });
  }

  /* ---------------------------------------------------------- *
   * 2) Course-page material downloads
   * ---------------------------------------------------------- */

  var FILE_RE = /\.(pdf|pptx?|docx?|xlsx?|zip|rar|txt|mp4|html?)([?#]|$)/i;

  function isMaterialAnchor(a) {
    if (!a.href || /javascript:|^#$/.test(a.href)) return false;
    var txt = V.norm(V.text(a));
    if (/course plan/i.test(txt) || /course plan/i.test(a.href)) return 'plan';
    if (FILE_RE.test(a.href)) return 'file';
    if (/reference material|material|download|lecture|notes/i.test(txt) ||
        /material|download|lecture|notes|content/i.test(a.href)) return 'file';
    return null;
  }

  function topicForRow(tr, anchor) {
    var best = '';
    V.rowCells(tr).forEach(function (td) {
      if (td.contains(anchor)) return;
      var t = V.text(td).replace(/\s+/g, ' ').trim();
      // lecture-topic-like cell: text, not a day code / date / checkbox
      if (t.length > best.length && t.length < 120 && !/^(mon|tue|wed|thu|fri|sat|sun)$/i.test(t) &&
          !/^\d/.test(t) && !/reference material/i.test(t)) best = t;
    });
    if (best) return best;
    var h = tr.previousElementSibling;
    return h ? V.text(h).replace(/\s+/g, ' ').trim().slice(0, 80) : '';
  }

  function collectMaterials(scope) {
    var files = [], plan = null;
    var seen = new Set();
    V.$$('a[href]', scope || document).forEach(function (a) {
      if (a.closest('.vitool-toolbar') || a.closest('.vitool-nav')) return;
      var kind = isMaterialAnchor(a);
      if (!kind || seen.has(a.href)) return;
      seen.add(a.href);
      var tr = a.closest('tr');
      var label = V.text(a).replace(/\s+/g, ' ').trim() || 'Material';
      if (/download/i.test(label)) label = 'Material';
      var item = {
        url: a.href, label: label,
        topic: tr ? topicForRow(tr, a) : '',
        checked: tr ? (tr.querySelector('input[type="checkbox"]:checked') !== null) : false,
        el: a
      };
      if (kind === 'plan') plan = item; else files.push(item);
    });
    return { files: files, plan: plan };
  }

  function downloadMany(items, statusEl, doneLabel) {
    var queue = items.slice();
    var total = queue.length, finished = 0;
    if (!total) { if (statusEl) statusEl.textContent = 'No files found on this page.'; return; }
    if (statusEl) statusEl.textContent = 'Downloading 0/' + total + '…';
    var perName = {};
    function next() {
      if (!queue.length) {
        if (statusEl) statusEl.textContent = 'Saved ' + total + ' file(s) to your Downloads folder.';
        return;
      }
      var item = queue.shift();
      var key = (item.topic + '|' + item.label).toLowerCase();
      var dup = perName[key] || 0;
      perName[key] = dup + 1;
      var filename = V.logic.materialFilename(item.topic, item.label, item.url, dup);
      V.downloadFile(item.url, filename, function () {
        finished++;
        if (statusEl) statusEl.textContent = 'Downloading ' + finished + '/' + total + '…';
        setTimeout(next, 650); // browsers prompt on bursts of downloads
      });
    }
    next();
  }

  function makeToolbar(getItems) {
    var bar = V.make('div', 'vitool-toolbar vitool-injected');
    var status = V.make('span', 'vitool-status');

    function btn(label, picker) {
      var b = V.make('button', 'vitool-btn');
      b.type = 'button';
      b.textContent = '⬇ ' + label;
      b.addEventListener('click', function () {
        var picked = picker(getItems());
        downloadMany(picked, status);
      });
      return b;
    }

    bar.appendChild(btn('Download ALL Materials', function (m) { return m.files; }));
    bar.appendChild(btn('Download Selected', function (m) {
      var sel = m.files.filter(function (f) { return f.checked; });
      return sel.length ? sel : m.files;
    }));
    bar.appendChild(btn('Download Course Plan', function (m) { return m.plan ? [m.plan] : []; }));
    bar.appendChild(status);
    return bar;
  }

  function enhanceDownloads() {
    var materials = collectMaterials(document);
    if (!materials.files.length && !materials.plan) return;

    // Anchor the toolbar at the materials table (or plan link), top + bottom
    var hostTable = null;
    if (materials.files.length) {
      var tr = materials.files[0].el.closest('tr');
      hostTable = tr ? tr.closest('table') : null;
    }
    if (!hostTable && materials.plan) hostTable = materials.plan.el.closest('table');

    if (hostTable && !hostTable.dataset.vitoolDownloads) {
      hostTable.dataset.vitoolDownloads = '1';
      var scope = hostTable;
      var getter = function () { return collectMaterials(scope); };
      hostTable.parentNode.insertBefore(makeToolbar(getter), hostTable);
      var after = hostTable.nextElementSibling;
      var bottom = makeToolbar(getter);
      if (after) hostTable.parentNode.insertBefore(bottom, after);
      else hostTable.parentNode.appendChild(bottom);
    } else if (!hostTable && !V.$('.vitool-toolbar[data-vitool-standalone]')) {
      var bar = makeToolbar(function () { return collectMaterials(document); });
      bar.dataset.vitoolStandalone = '1';
      var a = (materials.files[0] || materials.plan).el;
      a.parentNode.insertBefore(bar, a);
    }
  }

  function run(settings) {
    if (!settings) settings = V.DEFAULT_SETTINGS;
    if (settings.dues) { try { enhanceDues(); } catch (e) { V.log('dues failed', e); } }
    if (settings.downloads) { try { enhanceDownloads(); } catch (e) { V.log('downloads failed', e); } }
  }

  V.modules = V.modules || {};
  V.modules.courses = { run: run };
})(typeof window !== 'undefined' ? window : globalThis);
