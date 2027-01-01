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
        var rows = V.bodyRows(tables[i]);
        // new VTOP dashboard cells hold icon buttons (not always anchors) —
        // accept anchors, buttons, onclick/data-* clickables alike
        var clickable = rows.some(function (tr) {
          return tr.querySelector('a[href], button, [onclick], [data-href], [data-url], [routerlink], [role="button"]');
        });
        if (rows.length && clickable) {
          return { table: tables[i], titleCol: title, dashCol: dash };
        }
      }
    }
    return null;
  }

  /* URL of a row's course-dashboard page, resolved from whatever the
     new VTOP UI puts in the Dashboard cell (anchor, icon button with
     data-attributes or onclick, routerlink) — else any link in the row. */
  function dashboardUrl(row, dashCol) {
    var cells = V.rowCells(row);
    var dashCell = (dashCol >= 0 && cells[dashCol]) ? cells[dashCol] : null;
    if (dashCell) {
      var probes = V.$$('a[href], button, [onclick], [data-href], [data-url], [routerlink], [role="button"], img, span, i', dashCell);
      for (var i = 0; i < probes.length; i++) {
        var u = V.resolveUrl(probes[i]);
        if (u) return u;
      }
      var u2 = V.resolveUrl(dashCell);
      if (u2) return u2;
    }
    var anchors = V.$$('a[href]', row);
    for (var j = 0; j < anchors.length; j++) {
      var u3 = V.resolveUrl(anchors[j]);
      if (u3) return u3;
    }
    return null;
  }

  function stripHtml(html) {
    return String(html || '').replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ');
  }

  function looksLikeAppShell(html, text) {
    // Angular/React SPA shells carry almost no readable text
    if (/<(app-root|my-app|pm-root|app)[\s>]|ng-version|id=["']root["']/.test(html)) return true;
    return text.replace(/\s+/g, ' ').trim().length < 400;
  }

  var iframeCache = new Map();

  /* Fallback for SPA course pages: load the dashboard URL in a hidden
     same-origin iframe, wait for the app to render, and read its text.
     Resolves '' on any failure (cross-origin, timeout). */
  function scrapeViaIframe(url) {
    if (iframeCache.has(url)) return iframeCache.get(url);
    var p = new Promise(function (resolve) {
      var iframe = document.createElement('iframe');
      iframe.style.cssText = 'position:fixed;left:-12000px;top:0;width:1200px;height:850px;visibility:hidden';
      iframe.setAttribute('aria-hidden', 'true');
      var done = false;
      function finish(text) {
        if (done) return;
        done = true;
        try { iframe.remove(); } catch (e) {}
        resolve(text || '');
      }
      var timer = setTimeout(function () { finish(readText()); }, 9000);
      function readText() {
        try {
          var doc = iframe.contentDocument;
          return doc && doc.body ? (doc.body.innerText || doc.body.textContent || '') : '';
        } catch (e) { return ''; }
      }
      iframe.onload = function () {
        var tries = 0;
        (function poll() {
          var text = readText();
          tries++;
          if ((text && text.length > 250 && /due|assignment|material|course/i.test(text)) || tries >= 18) {
            clearTimeout(timer);
            finish(text);
          } else {
            setTimeout(poll, 350);
          }
        })();
      };
      iframe.onerror = function () { clearTimeout(timer); finish(''); };
      document.body.appendChild(iframe);
      iframe.src = url;
    });
    iframeCache.set(url, p);
    return p;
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
    // IMPORTANT: inserting our column shifts every column after it —
    // recompute indices before reading cells (dashboard was read stale
    // and pointed at the Faculty cell; icon-button rows broke).
    idx = V.headerIndex(table);
    typeCol = V.colIndex(idx, ['course type', 'type']);
    found.dashCol = V.colIndex(idx, ['dashboard']);

    table._vitoolDueEvents = table._vitoolDueEvents || [];
    if (!table._vitoolEventsByHref) table._vitoolEventsByHref = {};

    // Process rows one-by-one through a per-table queue: fetch the course
    // page; if it is just an SPA shell, render it in a hidden iframe and
    // read the due dates from there. Sequential = gentle on VTOP.
    if (!table._vitoolDueQueue) table._vitoolDueQueue = Promise.resolve();
    V.bodyRows(table).forEach(function (tr) {
      var cells = V.rowCells(tr);
      var cell = cells[doneCol];
      if (!cell || cell.dataset.vitoolStarted) return;
      cell.dataset.vitoolStarted = '1';
      var title = (V.cellText(tr, V.colIndex(idx, ['course title', 'course name'])) || 'Course').trim();
      var type = typeCol >= 0 ? V.cellText(tr, typeCol).trim() : '';
      var url = dashboardUrl(tr, found.dashCol);

      if (!url) {
        cell.classList.add('vitool-due-none');
        cell.textContent = 'Open course page to read due date';
        cell.dataset.ts = String(Number.MAX_SAFE_INTEGER);
        return;
      }
      cell.textContent = 'Reading…';
      var href = url;
      table._vitoolDueQueue = table._vitoolDueQueue.then(function () {
        return fetchText(href).then(function (html) {
          var text = stripHtml(html);
          var dates = V.logic.extractDueDates(text);
          if (!dates.length && looksLikeAppShell(html, text)) {
            return scrapeViaIframe(href).then(function (rendered) {
              return V.logic.extractDueDates(rendered);
            });
          }
          return dates;
        }).then(function (dates) {
          var due = V.logic.findUpcomingDue(dates, new Date());
          if (cell.isConnected) renderDueCell(cell, title, type, due);
          if (due && !table._vitoolEventsByHref[href]) {
            table._vitoolEventsByHref[href] = 1;
            table._vitoolDueEvents.push(dueEvent(title, due, type));
          }
        }).catch(function () {
          if (cell.isConnected) renderDueCell(cell, title, type, null);
        });
      });
    });
  }

  /* ---------------------------------------------------------- *
   * 2) Course-page material downloads
   * ---------------------------------------------------------- */

  var FILE_RE = /\.(pdf|pptx?|docx?|xlsx?|zip|rar|txt|mp4|html?)([?#]|$)/i;

  function isMaterialEl(el, url) {
    if (!url || /^javascript:/i.test(url)) return null;
    var txt = V.norm(V.text(el)) + ' ' +
      V.norm(el.getAttribute && (el.getAttribute('title') || el.getAttribute('aria-label'))) + ' ' +
      V.norm(el.getAttribute && el.getAttribute('data-label'));
    if (/course plan/i.test(txt) || /course.?plan/i.test(url)) return 'plan';
    if (FILE_RE.test(url)) return 'file';
    if (/reference material|material|download|lecture|notes|slides|syllabus/i.test(txt) ||
        /material|download|lecture|notes|content|viewfile|filedownload/i.test(url)) return 'file';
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
    var root = scope || document;
    var candidates = V.$$((root === document ? '' : '') +
      'a[href], [data-href], [data-url], [data-link], button, [onclick], [title]', root);
    // de-duplicate nested matches, keeping the deepest element
    // (icon inside anchor inside button…)
    var kept = candidates.filter(function (el) {
      if (el.closest && (el.closest('.vitool-toolbar') || el.closest('.vitool-nav'))) return false;
      return !candidates.some(function (other) { return other !== el && el.contains(other); });
    });
    kept.forEach(function (el) {
      var url = V.resolveUrl(el);
      var kind = isMaterialEl(el, url);
      if (!kind || seen.has(url)) return;
      seen.add(url);
      var tr = el.closest('tr');
      var label = (V.norm(el.getAttribute && (el.getAttribute('title') || el.getAttribute('aria-label'))) ||
                   V.text(el).replace(/\s+/g, ' ').trim() || 'Material');
      if (/download/i.test(label) || label.length > 60) label = 'Material';
      var item = {
        url: url, label: label,
        topic: tr ? topicForRow(tr, el) : '',
        checked: tr ? (tr.querySelector('input[type="checkbox"]:checked') !== null) : false,
        el: el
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
  V.modules.courses = { run: run, findTable: findCourseListTable };
})(typeof window !== 'undefined' ? window : globalThis);
