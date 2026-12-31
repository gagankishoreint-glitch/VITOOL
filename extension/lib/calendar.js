/*
 * VITOOL — calendar export helpers.
 *
 * The original ViBoot synced DA deadlines and exam timetables to Google
 * Calendar through an OAuth client bound to its own extension ID. A
 * re-implementation cannot (and should not) reuse that identity, so
 * VITOOL takes the portable route that works on a Mac out of the box:
 *
 *   - one-click .ics download — double-click it and it lands in Apple
 *     Calendar; the same file imports into Google Calendar
 *     (Settings → Import) anywhere else.
 *   - per-event "Add to Google Calendar" links using Google's public
 *     template URL — no sign-in or OAuth needed.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  function pad(n) { return String(n).padStart(2, '0'); }

  /* Floating local time (no timezone) — VTOP times are campus-local. */
  function icsDate(d) {
    return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + 'T' +
           pad(d.getHours()) + pad(d.getMinutes()) + '00';
  }

  function googleDate(d) { return icsDate(d); }

  function escapeICS(s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;')
      .replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }

  function eventEnd(ev) {
    if (ev.end) return ev.end;
    var end = new Date(ev.start.getTime());
    if (ev.allDay) end.setHours(23, 59, 0, 0);
    else end.setHours(end.getHours() + 1);
    return end;
  }

  function buildICS(events, calendarName) {
    var lines = ['BEGIN:VCALENDAR', 'PRODID:-//VITOOL//VTOP Enhancer//EN', 'VERSION:2.0',
                 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
                 'X-WR-CALNAME:' + escapeICS(calendarName || 'VITOOL')];
    var stamp = new Date();
    events.forEach(function (ev, i) {
      lines.push('BEGIN:VEVENT');
      lines.push('UID:vitool-' + Date.now() + '-' + i + '@vitool.local');
      lines.push('DTSTAMP:' + icsDate(stamp) + 'Z');
      lines.push(ev.allDay ? 'DTSTART;VALUE=DATE:' + icsDate(ev.start).slice(0, 8)
                           : 'DTSTART:' + icsDate(ev.start));
      lines.push(ev.allDay ? 'DTEND;VALUE=DATE:' + icsDate(eventEnd(ev)).slice(0, 8)
                           : 'DTEND:' + icsDate(eventEnd(ev)));
      lines.push('SUMMARY:' + escapeICS(ev.title));
      if (ev.venue) lines.push('LOCATION:' + escapeICS(ev.venue));
      if (ev.description) lines.push('DESCRIPTION:' + escapeICS(ev.description));
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');
    return lines.join('\r\n');
  }

  function googleCalendarUrl(ev) {
    var params = new URLSearchParams({
      action: 'TEMPLATE',
      text: ev.title,
      dates: googleDate(ev.start) + '/' + googleDate(eventEnd(ev))
    });
    if (ev.venue) params.set('location', ev.venue);
    if (ev.description) params.set('details', ev.description);
    return 'https://calendar.google.com/calendar/render?' + params.toString();
  }

  function downloadICS(filename, events, calendarName) {
    if (!events || !events.length) return false;
    V.downloadText(filename, buildICS(events, calendarName), 'text/calendar;charset=utf-8');
    return true;
  }

  V.calendar = {
    buildICS: buildICS,
    googleCalendarUrl: googleCalendarUrl,
    downloadICS: downloadICS,
    icsDate: icsDate
  };
})(typeof window !== 'undefined' ? window : globalThis);
