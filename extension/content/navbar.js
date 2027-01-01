/*
 * VITOOL — quick-nav bar.
 *
 * ViBoot puts Marks View / Attendance / Course Page / DA Upload /
 * Time Table / Calendar into the blue VTOP header so the pages students
 * open all day are one click away from the home (Spotlight) screen.
 *
 * Clicking a VITOOL link clicks the matching entry in VTOP's own menu
 * (sidebar items, which may be icon-only with a title/aria-label, or
 * elements carrying an onclick handler). If VTOP's menu item carries a
 * real href we navigate to it instead.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  var LINKS = [
    { label: 'Marks View', match: ['marks view', 'mark view', 'marks'] },
    { label: 'Attendance', match: ['attendance'] },
    { label: 'Course Page', match: ['course page', 'coursepage', 'my courses', 'courses'] },
    { label: 'DA Upload', match: ['da upload', 'digital assignment', 'da-upload', 'assignments'] },
    { label: 'Time Table', match: ['time table', 'timetable', 'time-table'] },
    { label: 'Calendar', match: ['academic calendar', 'calendar'] }
  ];

  function menuCandidates() {
    var sels = 'a, li, [title], [aria-label], [onclick], [data-title], span';
    return V.$$(sels).filter(function (el) {
      if (el.closest('.vitool-nav')) return false;
      var t = V.norm(el.getAttribute && (el.getAttribute('title') || el.getAttribute('aria-label') || el.getAttribute('data-title')));
      var own = V.norm(V.text(el));
      return t || own.length <= 40;
    });
  }

  function findMenuItem(link) {
    var cands = menuCandidates();
    for (var n = 0; n < link.match.length; n++) {
      var needle = link.match[n];
      // exact text/title match first
      for (var i = 0; i < cands.length; i++) {
        var el = cands[i];
        var hay = [
          V.norm(el.getAttribute && el.getAttribute('title')),
          V.norm(el.getAttribute && el.getAttribute('aria-label')),
          V.norm(el.getAttribute && el.getAttribute('data-title')),
          V.norm(V.text(el)),
          V.norm(el.getAttribute && (el.getAttribute('routerlink') || el.getAttribute('href'))).replace(/[-_/]/g, ' ')
        ];
        if (hay.indexOf(needle) !== -1) return el;
      }
      // then substring match (prefer anchors/small elements)
      var best = null;
      for (var j = 0; j < cands.length; j++) {
        var c = cands[j];
        var h = V.norm(c.getAttribute && (c.getAttribute('title') || c.getAttribute('aria-label'))) +
                ' ' + V.norm(V.text(c));
        if (h.indexOf(needle) !== -1) {
          if (!best || c.tagName === 'A') best = c;
          if (c.tagName === 'A') break;
        }
      }
      if (best) return best;
    }
    return null;
  }

  function activate(link, anchorEl) {
    var item = findMenuItem(link);
    if (!item) {
      anchorEl.classList.add('vitool-nav-missing');
      anchorEl.title = 'Open the "' + link.label + '" item from the VTOP menu first — VITOOL could not find it on this page.';
      return;
    }
    var href = null;
    var a = item.tagName === 'A' ? item : (item.querySelector && item.querySelector('a'));
    if (item.tagName === 'A') href = item.getAttribute('href');
    if (!href && a) href = a.getAttribute('href');

    var realHref = href && href !== '#' && href !== 'javascript:void(0)' && href !== 'javascript:;' &&
                   /^https?:|^\/|^[\w./-]+\.html|\?/.test(href);
    if (realHref) {
      window.location.href = a ? a.href : item.href;
      return;
    }
    // New VTOP menus are Angular/jQuery clickables: fire the full
    // mousedown/mouseup/click sequence on the nearest clickable ancestor.
    if (!V.clickDeep(item)) item.click();
  }

  function headerHost() {
    // The blue VTOP header contains the VIT crest + "(Vellore Campus)".
    var candidates = V.$$('div, header, nav, td, table').filter(function (el) {
      if (V.isClone(el)) return false;
      var t = V.text(el);
      return t.indexOf('(Vellore Campus)') !== -1 && el.offsetHeight && el.offsetHeight < 140;
    });
    candidates.sort(function (a, b) { return a.offsetHeight - b.offsetHeight; });
    return candidates[0] || null;
  }

  function run() {
    if (V.$('.vitool-nav')) return; // already injected
    var nav = V.make('div', 'vitool-nav');
    LINKS.forEach(function (link) {
      var a = V.make('a', null, link.label);
      a.href = 'javascript:void(0)';
      a.addEventListener('click', function (ev) { ev.preventDefault(); activate(link, a); });
      nav.appendChild(a);
    });

    var host = headerHost();
    if (host) {
      host.appendChild(nav);
    } else if (document.body) {
      var bar = V.make('div', 'vitool-nav-bar vitool-injected');
      bar.appendChild(nav);
      document.body.insertBefore(bar, document.body.firstChild);
    }
  }

  V.modules = V.modules || {};
  V.modules.navbar = { run: run };
})(typeof window !== 'undefined' ? window : globalThis);
