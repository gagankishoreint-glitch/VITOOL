/*
 * VITOOL — pure calculator helpers.
 *
 * No DOM, no chrome.* APIs: this file is loaded as a plain content script in
 * the browser and as a CommonJS module from Node for unit tests
 * (tests/logic.test.js). Keep it dependency-free.
 */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Attendance
   *
   * VIT de-bars students below 75% attendance. The alert answers two
   * questions from the *current* attended/total counters only (VTOP does
   * not publish how many classes remain in the semester):
   *
   *   - at/above 75%: how many more sessions can be skipped?
   *       attended / (total + skipped) >= 0.75
   *   - below 75%:    how many sessions must be attended next?
   *       (attended + n) / (total + n) >= 0.75
   *
   * Lab sessions run for two class-hours on VTOP, so one future lab adds
   * 2 to the denominator: skips/attends are computed in "class units"
   * and converted back to lab sessions. These formulas reproduce the
   * alerts shown in ViBoot's screenshots exactly, e.g.
   *   44/50 labs  -> "Only 4 labs can be skipped"   (44/(50+2*4) = 76%)
   *   23/34 theory -> "10 classes should be attended" ((23+10)/(34+10) = 75%)
   * ------------------------------------------------------------------ */

  var ATTENDANCE_TARGET = 0.75; // 75% minimum, VIT norm

  function attendanceAlert(attended, total, courseType) {
    var a = Number(attended);
    var t = Number(total);
    if (!isFinite(a) || !isFinite(t) || t <= 0) {
      return { ok: false, percent: null, skippable: 0, mustAttend: 0, unit: 1,
               lab: false, level: 'none', message: '-' };
    }
    var type = String(courseType || '').toLowerCase();
    var lab = /lab|ela|loa|pela/.test(type);
    var unit = lab ? 2 : 1; // one lab session = 2 class units
    var percent = Math.round((a / t) * 100);
    var label = lab ? 'lab' : 'class';
    var labelPlural = lab ? 'labs' : 'class(es)';

    if (a / t >= ATTENDANCE_TARGET) {
      // skippable class units = floor((attended - 0.75*total) / 0.75),
      // then convert units to sessions (a lab session is 2 units)
      var skippableUnits = Math.floor((a - ATTENDANCE_TARGET * t) / ATTENDANCE_TARGET + 1e-9);
      var skippable = Math.max(0, Math.floor(skippableUnits / unit));
      var message = skippable > 0
        ? 'Only ' + skippable + ' ' + labelPlural + ' can be skipped — be cautious'
        : 'At the limit — do not skip the next ' + label;
      return { ok: true, percent: percent, skippable: skippable, mustAttend: 0,
               unit: unit, lab: lab,
               level: skippable > 0 ? 'safe' : 'warning', message: message };
    }

    var mustAttendUnits = Math.ceil(((ATTENDANCE_TARGET * t - a) / (1 - ATTENDANCE_TARGET)) - 1e-9);
    var mustAttendSessions = Math.max(0, Math.ceil(mustAttendUnits / unit));
    return { ok: true, percent: percent, skippable: 0, mustAttend: mustAttendSessions,
             unit: unit, lab: lab, level: 'danger',
             message: mustAttendSessions + ' ' + labelPlural + ' should be attended' };
  }

  /* ------------------------------------------------------------------ *
   * Marks
   *
   * A VTOP component table (theory or lab) is made of rows with
   * Max. Mark / Weightage % / Status / Scored Mark / Weightage Mark.
   * Continuous weightage (CATs, DA, quizzes, lab assessments) normally
   * totals 60 and the end-semester FAT carries the remaining 40, for a
   * component total of 100 weightage points.
   *
   * Passing rules implemented here (ViBoot-compatible, see screenshots):
   *   - overall component: at least 50 weightage points, and
   *   - FAT (theory): at least 40% of the FAT weightage
   *     (= 40 marks out of 100 raw FAT marks when FAT weightage is 40).
   *
   * The banner for theory reports the raw FAT marks still needed:
   *   max(0.40 * remainingWeightage, 50 - scoredWeightage)
   * converted back to a /100 FAT score. With 60/60 continuous weightage
   * scored that is max(16, 0)/40*100 = 40 — "You need only 40 marks out
   * of 100 in FAT to pass theory component".
   *
   * For lab-only components there is no separate FAT banner; the banner
   * reports the weightage marks still needed to reach 50
   * (e.g. 44 scored -> "Minimum marks required … is : 6").
   *
   * VTOP's own "Weightage Mark" column is trusted when present (it
   * already accounts for dropped/best-of assessments); the value is
   * recomputed from Scored/Max * Weightage% only as a fallback.
   * ------------------------------------------------------------------ */

  var COMPONENT_PASS_MARK = 50;   // weightage points out of 100
  var FAT_MIN_FRACTION = 0.4;     // 40% of FAT weightage must be scored in FAT

  function num(v) {
    if (v === null || v === undefined) return null;
    var s = String(v).replace(/,/g, '').trim();
    if (s === '' || s === '-' || /^absent/i.test(s)) return null;
    var n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function summariseMarks(rows, courseType) {
    var totals = { max: 0, weightagePct: 0, scored: 0, weightageMark: 0, count: 0 };
    (rows || []).forEach(function (r) {
      totals.count += 1;
      if (num(r.max) !== null) totals.max += num(r.max);
      if (num(r.weightagePct) !== null) totals.weightagePct += num(r.weightagePct);
      var scored = num(r.scored);
      if (scored !== null && !/^absent/i.test(String(r.status || ''))) {
        totals.scored += scored;
        var wm = num(r.weightageMark);
        if (wm === null && num(r.max) && num(r.weightagePct) !== null) {
          wm = (scored / num(r.max)) * num(r.weightagePct);
        }
        if (wm !== null) totals.weightageMark += wm;
      }
    });

    var type = String(courseType || '').toLowerCase();
    var isLabOnly = /lab only|only lab/.test(type) || (/\blab\b/.test(type) && !/theory|embedded/.test(type));
    var remainingWeightage = Math.max(0, 100 - totals.weightagePct);
    var stillNeededOverall = Math.max(0, COMPONENT_PASS_MARK - totals.weightageMark);

    var banner;
    if (totals.weightagePct <= 0) {
      banner = { level: 'none', text: '' };
    } else if (isLabOnly) {
      banner = stillNeededOverall > 0
        ? { level: remainingWeightage > 0 ? 'danger' : 'danger',
            text: 'Minimum marks required to clear this component is : ' + fmt(stillNeededOverall) }
        : { level: 'safe', text: 'You have cleared this component 🎉' };
    } else if (remainingWeightage > 0) {
      var neededWeightage = Math.max(stillNeededOverall, FAT_MIN_FRACTION * remainingWeightage);
      var neededFatRaw = Math.min(100, (neededWeightage / remainingWeightage) * 100);
      banner = neededWeightage <= remainingWeightage
        ? { level: 'safe',
            text: 'You need only ' + fmt(neededFatRaw) + ' marks out of 100 in FAT to pass theory component' }
        : { level: 'danger',
            text: 'Even a full score in FAT cannot clear this component — talk to your faculty' };
    } else {
      // FAT already conducted and included in the table.
      banner = totals.weightageMark >= COMPONENT_PASS_MARK
        ? { level: 'safe', text: 'You have cleared this component 🎉' }
        : { level: 'danger',
            text: 'You needed ' + fmt(stillNeededOverall) + ' more weightage mark(s) to clear this component' };
    }

    return {
      totals: totals,
      remainingWeightage: remainingWeightage,
      stillNeededOverall: stillNeededOverall,
      isLabOnly: isLabOnly,
      banner: banner
    };
  }

  function fmt(n) {
    var r = Math.round(n * 100) / 100;
    return (r % 1 === 0) ? String(Math.round(r)) : String(r);
  }

  function fmt2(n) {
    return (Math.round(n * 100) / 100).toFixed(2);
  }

  /* ------------------------------------------------------------------ *
   * Dates (DA due dates, exam timetable)
   * VTOP writes dates as 03-Nov-2022, 03/11/2022, 2022-11-03, …
   * ------------------------------------------------------------------ */

  var MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5,
                 jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

  function startOfDay(d) {
    var x = new Date(d.getTime());
    x.setHours(0, 0, 0, 0);
    return x;
  }

  function parseDateFlexible(input) {
    if (!input) return null;
    if (input instanceof Date) return isNaN(input) ? null : startOfDay(input);
    var s = String(input).trim();

    var m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);                    // yyyy-mm-dd
    if (m) return safeDate(+m[1], +m[2] - 1, +m[3]);

    m = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{2,4})/);               // dd/mm/yyyy
    if (m) {
      var y = +m[3] < 100 ? 2000 + (+m[3]) : +m[3];
      return safeDate(y, +m[2] - 1, +m[1]);
    }

    m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/);                       // dd.mm.yyyy (new VTOP calendar)
    if (m) return safeDate(+m[3], +m[2] - 1, +m[1]);

    m = s.match(/^(\d{1,2})[-\s]([A-Za-z]{3,9})[-\s,\/](\d{4})/);        // 03-Nov-2022
    if (m) {
      var mon = MONTHS[m[2].toLowerCase().slice(0, 3)];
      if (mon !== undefined) return safeDate(+m[3], mon, +m[1]);
    }

    m = s.match(/^([A-Za-z]{3,9})[-\s](\d{1,2}),?\s+(\d{4})/);          // Nov 03 2022
    if (m) {
      var mon2 = MONTHS[m[1].toLowerCase().slice(0, 3)];
      if (mon2 !== undefined) return safeDate(+m[3], mon2, +m[2]);
    }
    return null;
  }

  function safeDate(y, mo, d) {
    var dt = new Date(y, mo, d);
    return (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) ? dt : null;
  }

  function daysUntil(date, now) {
    var t = startOfDay(now || new Date());
    return Math.round((startOfDay(date).getTime() - t.getTime()) / 86400000);
  }

  function formatDate(date) {
    var mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()];
    var dd = String(date.getDate()).padStart(2, '0');
    return dd + '-' + mon + '-' + date.getFullYear();
  }

  /* Earliest date on/after today, or null when nothing is upcoming. */
  function findUpcomingDue(dates, now) {
    var today = startOfDay(now || new Date());
    var best = null;
    (dates || []).forEach(function (d) {
      var dt = d instanceof Date ? d : parseDateFlexible(d);
      if (!dt) return;
      if (dt.getTime() >= today.getTime() && (!best || dt < best)) best = dt;
    });
    return best;
  }

  /* Extract every plausible date mentioned near due-date keywords,
     falling back to all dates in the text. Returns Date objects. */
  function extractDueDates(text) {
    var s = String(text || '');
    var found = [];
    var re = /(\d{1,2}[-\/][A-Za-z]{3,9}[-\/]\d{4}|\d{1,2}-\d{1,2}-\d{4}|\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{1,2}-\d{1,2}|[A-Za-z]{3,9}\s\d{1,2},?\s\d{4})/g;
    var m;
    while ((m = re.exec(s)) !== null) {
      // keyword must appear in the same sentence/clause before the date
      var segStart = Math.max(s.lastIndexOf('.', m.index), s.lastIndexOf(';', m.index), s.lastIndexOf('\n', m.index)) + 1;
      var ctx = s.slice(segStart, m.index).toLowerCase();
      var dt = parseDateFlexible(m[0]);
      if (!dt) continue;
      var nearDue = /(due|deadline|last date|submit|closing|end date|valid)/.test(ctx);
      found.push({ date: dt, nearDue: nearDue });
    }
    var near = found.filter(function (f) { return f.nearDue; });
    var pool = near.length ? near : found;
    return pool.map(function (f) { return f.date; });
  }

  /* Date ranges as written on VTOP's academic calendar, e.g.
   * "05.10.2026 & 06.10.2026", "02.12.2026 to 04.12.2026",
   * "20.12.2026 - 03.01.2027". Returns [{start, end}] (end == start for
   * single days). Pairs consecutive dates joined by to/&/-/–/and. */
  function extractDateRanges(text) {
    var s = String(text || '');
    var re = /(\d{1,2}[-\/][A-Za-z]{3,9}[-\/]\d{4}|\d{1,2}-\d{1,2}-\d{4}|\d{1,2}\.\d{1,2}\.\d{4}|\d{4}-\d{1,2}-\d{1,2}|[A-Za-z]{3,9}\s\d{1,2},?\s\d{4})/g;
    var hits = [], m;
    while ((m = re.exec(s)) !== null) {
      var dt = parseDateFlexible(m[0]);
      if (dt) hits.push({ date: dt, index: m.index, end: m.index + m[0].length });
    }
    var ranges = [];
    for (var i = 0; i < hits.length; i++) {
      var start = hits[i].date, end = start;
      if (i + 1 < hits.length) {
        var between = s.slice(hits[i].end, hits[i + 1].index).toLowerCase();
        if (/^\s*(to|&|-|–|—|,|and)\b/.test(between) || /^\s*[-–—&]\s*$/.test(between)) {
          end = hits[i + 1].date;
          i++;
        }
      }
      ranges.push({ start: start, end: end });
    }
    return ranges;
  }

  /* ------------------------------------------------------------------ *
   * Filenames for downloaded course material
   * ------------------------------------------------------------------ */

  function sanitizeFilename(name, fallback) {
    var s = String(name || '').replace(/[\\/:*?"<>|]/g, '-')
      .replace(/\s+/g, ' ').replace(/^\.+/, '').trim().slice(0, 120);
    return s || fallback || 'material';
  }

  function materialFilename(topic, label, href, index) {
    var ext = '';
    var clean = String(href || '').split(/[?#]/)[0];
    var m = clean.match(/\.([A-Za-z0-9]{2,5})$/);
    if (m) ext = '.' + m[1].toLowerCase();
    var base = [topic, label].filter(Boolean).join(' - ');
    base = sanitizeFilename(base, 'material');
    if (!ext && /\.\w{2,5}$/.test(base)) ext = '';
    else if (ext && base.toLowerCase().endsWith(ext)) { /* keep */ }
    var suffix = (typeof index === 'number' && index > 0) ? ' (' + (index + 1) + ')' : '';
    return base + suffix + (ext && !base.toLowerCase().endsWith(ext) ? ext : '');
  }

  var api = {
    ATTENDANCE_TARGET: ATTENDANCE_TARGET,
    COMPONENT_PASS_MARK: COMPONENT_PASS_MARK,
    FAT_MIN_FRACTION: FAT_MIN_FRACTION,
    attendanceAlert: attendanceAlert,
    summariseMarks: summariseMarks,
    parseDateFlexible: parseDateFlexible,
    daysUntil: daysUntil,
    formatDate: formatDate,
    findUpcomingDue: findUpcomingDue,
    extractDueDates: extractDueDates,
    extractDateRanges: extractDateRanges,
    sanitizeFilename: sanitizeFilename,
    materialFilename: materialFilename,
    fmt: fmt,
    fmt2: fmt2
  };

  global.VITOOLLogic = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
