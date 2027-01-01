/*
 * VITOOL — marks totals + "marks needed in FAT" banner.
 *
 * VTOP's Marks View now watches its #fixedTableContainer and hides the
 * marks with an "unauthorized browser extension detected" warning if
 * anything mutates that container. (This is exactly what breaks the
 * original ViBoot, which appended rows into the watched container.)
 *
 * So VITOOL never touches the original: it clones the container,
 * strips duplicate ids in the clone, adds the Total row and the
 * green/red banner row to the clone, shows the clone, and hides the
 * original with a CSS rule only (`html.vitool-marks-active`). A
 * MutationObserver on the original rebuilds the clone whenever VTOP
 * re-renders marks (semester switch, AJAX refresh).
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  var observed = new WeakMap(); // container -> {hash, observer}
  var summarized = new WeakSet(); // original tables already given a fallback strip

  function isMarksTable(table) {
    var idx = V.headerIndex(table);
    return V.colIndex(idx, ['mark title']) >= 0 &&
           V.colIndex(idx, ['weightage %', 'weightage']) >= 0 &&
           V.colIndex(idx, ['scored mark', 'scored marks', 'mark scored']) >= 0;
  }

  /* Wrap each marks table in its own container when VTOP does not
     provide #fixedTableContainer (defensive; same clone treatment). */
  function containers() {
    var found = [];
    var fixed = document.getElementById('fixedTableContainer');
    if (fixed && !V.isClone(fixed)) {
      var tables = V.$$('table', fixed).filter(isMarksTable);
      if (tables.length) found.push(fixed);
    }
    if (!found.length) {
      V.allTables().filter(isMarksTable).forEach(function (t) {
        var p = t.parentElement;
        if (p && !p.dataset.vitoolMarksHost) { p.dataset.vitoolMarksHost = '1'; found.push(p); }
      });
    }
    return found;
  }

  function rowsOf(table) {
    var idx = V.headerIndex(table);
    var cTitle = V.colIndex(idx, ['mark title', 'assessment', 'component']);
    var cMax = V.colIndex(idx, ['max. mark', 'max mark', 'maximum mark', 'max. marks']);
    var cPct = V.colIndex(idx, ['weightage %', 'weightage']);
    var cStatus = V.colIndex(idx, ['status']);
    var cScored = V.colIndex(idx, ['scored mark', 'scored marks', 'mark scored', 'secured mark', 'obtained mark', 'mark obtained', 'scored']);
    var cWMark = V.colIndex(idx, ['weightage mark', 'weightage scored', 'weighted mark', 'weighted scored']);
    var cLost = V.colIndex(idx, ['lost weightage', 'lost']);
    var rows = [];
    var trs = [];
    // NOTE: read rows directly here — V.bodyRows() deliberately skips
    // clones when scanning the page, but inside the clone we WANT them.
    V.$$('tr', table).forEach(function (tr) {
      if (!tr.querySelector('td')) return;
      if (tr.classList.contains('vitool-total-row') || tr.classList.contains('vitool-banner-row')) return;
      trs.push(tr);
      rows.push({
        title: V.cellText(tr, cTitle),
        max: V.cellText(tr, cMax),
        weightagePct: V.cellText(tr, cPct),
        status: V.cellText(tr, cStatus),
        scored: V.cellText(tr, cScored),
        weightageMark: V.cellText(tr, cWMark)
      });
    });
    return { rows: rows, trs: trs, cols: { cMax: cMax, cPct: cPct, cScored: cScored, cWMark: cWMark, cLost: cLost } };
  }

  function courseTypeNear(table) {
    // The course header (code/title/type/faculty) sits just above the
    // component table — often in a previous table or a heading row.
    var node = table;
    for (var hops = 0; hops < 6 && node; hops++) {
      var prev = node.previousElementSibling;
      if (prev) {
        var t = V.norm(V.text(prev));
        if (/theory only|lab only|embedded theory|embedded lab|soft skill|project only/.test(t)) {
          if (/embedded theory/.test(t)) return 'Embedded Theory';
          if (/embedded lab/.test(t)) return 'Embedded Lab';
          if (/lab only/.test(t)) return 'Lab Only';
          if (/theory only/.test(t)) return 'Theory Only';
          return V.text(prev);
        }
        node = prev;
      } else {
        node = node.parentElement;
      }
    }
    return '';
  }

  function enhanceCloneTable(table) {
    var data = rowsOf(table);
    if (!data.rows.length) return;
    var type = courseTypeNear(table);
    var summary = V.logic.summariseMarks(data.rows, type);
    var headCells = V.headerCells(table).cells;
    var n = headCells.length;
    if (!n) return;
    var body = table.querySelector('tbody') || table;
    var cols = data.cols;

    var totalRow = document.createElement('tr');
    totalRow.className = 'vitool-total-row';
    for (var i = 0; i < n; i++) {
      var td = document.createElement('td');
      td.textContent = '';
      if (i === 0) td.textContent = 'Total:';
      else if (i === cols.cMax) td.textContent = V.logic.fmt2(summary.totals.max);
      else if (i === cols.cPct) td.textContent = V.logic.fmt2(summary.totals.weightagePct);
      else if (i === cols.cScored) td.textContent = V.logic.fmt2(summary.totals.scored);
      else if (i === cols.cWMark) td.textContent = V.logic.fmt2(summary.totals.weightageMark);
      totalRow.appendChild(td);
    }
    body.appendChild(totalRow);

    if (summary.banner && summary.banner.text) {
      var bannerRow = document.createElement('tr');
      bannerRow.className = 'vitool-banner-row vitool-banner-' + summary.banner.level;
      var btd = document.createElement('td');
      btd.colSpan = n;
      btd.textContent = summary.banner.text;
      bannerRow.appendChild(btd);
      body.appendChild(bannerRow);
    }

    // Fill a "Lost Weightage" column when VTOP provides one.
    if (cols.cLost >= 0) {
      (data.trs || []).forEach(function (tr) {
        var cells = V.rowCells(tr);
        var lostCell = cells[cols.cLost];
        if (!lostCell || lostCell.textContent.trim()) return;
        var pct = parseFloat(String(V.cellText(tr, cols.cPct)).replace(/[^0-9.]/g, ''));
        var wm = parseFloat(String(V.cellText(tr, cols.cWMark)).replace(/[^0-9.]/g, ''));
        if (isFinite(pct) && isFinite(wm)) lostCell.textContent = V.logic.fmt2(Math.max(0, pct - wm));
      });
    }
  }

  function buildClone(container) {
    var clone = container.cloneNode(true);
    clone.classList.add('vitool-marks-clone');
    clone.removeAttribute('id');
    // strip duplicate ids so VTOP's lookups keep hitting the real nodes
    V.$$('[id]', clone).forEach(function (el) { el.removeAttribute('id'); });
    V.$$('table', clone).filter(isMarksTable).forEach(enhanceCloneTable);
    return clone;
  }

  function hashesEqual(a, b) { return a === b; }

  function ensure(container) {
    var html = container.innerHTML;
    var prev = observed.get(container);
    var clone = container.previousElementSibling;
    var hasClone = clone && clone.classList.contains('vitool-marks-clone') && clone.dataset.vitoolFor === '1';

    if (hasClone && prev && hashesEqual(prev.hash, html)) return; // unchanged

    if (hasClone) clone.remove();
    var fresh = buildClone(container);
    fresh.dataset.vitoolFor = '1';
    container.parentNode.insertBefore(fresh, container);
    observed.set(container, { hash: container.innerHTML });

    if (prev && prev.observer) prev.observer.disconnect();
    var timer = null;
    var obs = new MutationObserver(function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        var cur = observed.get(container);
        if (cur && cur.hash !== container.innerHTML) ensure(container);
      }, 250);
    });
    obs.observe(container, { childList: true, subtree: true, characterData: true });
    var state = observed.get(container);
    if (state) state.observer = obs;
  }

  function cleanup() {
    V.$$('.vitool-marks-clone').forEach(function (n) { n.remove(); });
    document.documentElement.classList.remove('vitool-marks-active');
    observed = new WeakMap();
  }

  function run() {
    var list = containers();
    // Detach clones whose originals vanished (semester switch replaced DOM)
    V.$$('.vitool-marks-clone').forEach(function (clone) {
      var orig = clone.nextElementSibling;
      if (!orig || list.indexOf(orig) === -1) clone.remove();
    });
    if (!list.length) {
      cleanup();
      return;
    }
    list.forEach(ensure);
    document.documentElement.classList.add('vitool-marks-active');
    fallbackSummaries();
  }

  V.modules = V.modules || {};
  V.modules.marks = { run: run, cleanup: cleanup };
})(typeof window !== 'undefined' ? window : globalThis);
