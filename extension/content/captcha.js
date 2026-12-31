/*
 * VITOOL — VTOP login captcha auto-fill (experimental).
 *
 * ViBoot's headline trick: read the squiggly captcha on the VTOP login
 * page and type it for you, so "invalid captcha" loops stop. VITOOL
 * implements its own reader from scratch (no copied models/code):
 *
 *   1. rasterise the captcha image to a canvas,
 *   2. median-filter the speckle noise away, binarise, erase the long
 *      strikethrough strokes, drop tiny specks,
 *   3. split the word into 6 equal cells (VTOP uses 6 characters),
 *      refining each boundary at the emptiest column nearby,
 *   4. match each cell against templates rendered live in the browser
 *      (bold serif/sans — macOS ships Georgia & Times, which are close
 *      to VTOP's face) by intersection-over-union over small shifts.
 *
 * Honest limits: this is a best-effort reader, not a guarantee. It only
 * ever *fills the box* (and selects the text) — it never presses
 * "Sign in". If confidence is low it still fills its best guess but
 * flags it in the field's tooltip so you can fix it. Toggle it off in
 * the VITOOL popup if you prefer typing captchas yourself.
 */
(function (global) {
  'use strict';
  var V = global.VITOOL || (global.VITOOL = {});

  var CHARSET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ23456789'; // 0/1 omitted: look like O/I
  var EXPECTED_LEN = 6;
  var TW = 24, TH = 32; // normalised glyph bitmap size
  var templateCache = null;

  /* ---------------- locating the captcha ---------------- */

  function findCaptchaImage() {
    var imgs = V.$$('img');
    var scored = [];
    imgs.forEach(function (img) {
      var hay = ((img.id || '') + ' ' + (img.name || '') + ' ' + (img.alt || '') + ' ' +
                 (img.className || '') + ' ' + (img.src || '')).toLowerCase();
      var score = 0;
      if (/captcha/.test(hay)) score += 10;
      if (/refresh|reload/.test(hay)) score -= 10;
      var r = img.getBoundingClientRect();
      if (r.width >= 60 && r.width <= 400 && r.height >= 15 && r.height <= 120) score += 2;
      // near a text input that is not username/password
      var scope = img.closest('form') || img.parentElement;
      if (scope && scope.querySelector('input[type="password"]')) score += 3;
      if (score > 0) scored.push({ img: img, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    return scored.length ? scored[0].img : null;
  }

  function findCaptchaInput(img) {
    var inputs = V.$$('input').filter(function (inp) {
      var hay = ((inp.id || '') + ' ' + (inp.name || '') + ' ' + (inp.placeholder || '') +
                 ' ' + (inp.getAttribute('aria-label') || '')).toLowerCase();
      return /captcha/.test(hay);
    });
    if (inputs.length) return inputs[0];

    // otherwise: first text-like input *after* the image inside its form
    var scope = img.closest('form') || document.body;
    var after = null;
    V.$$('input', scope).forEach(function (inp) {
      if (after) return;
      if (inp.type === 'password' || inp.type === 'hidden' || inp.type === 'checkbox' ||
          inp.type === 'radio' || inp.type === 'submit' || inp.type === 'button') return;
      if (img.compareDocumentPosition(inp) & Node.DOCUMENT_POSITION_FOLLOWING) after = inp;
    });
    return after;
  }

  /* ---------------- image cleanup ---------------- */

  function medianBlur(gray, w, h) {
    var out = new Uint8Array(gray.length);
    for (var y = 0; y < h; y++) {
      for (var x = 0; x < w; x++) {
        var vals = [];
        for (var dy = -1; dy <= 1; dy++) {
          for (var dx = -1; dx <= 1; dx++) {
            var xx = Math.min(w - 1, Math.max(0, x + dx));
            var yy = Math.min(h - 1, Math.max(0, y + dy));
            vals.push(gray[yy * w + xx]);
          }
        }
        vals.sort(function (a, b) { return a - b; });
        out[y * w + x] = vals[4];
      }
    }
    return out;
  }

  function binarise(gray, threshold) {
    var dark = new Uint8Array(gray.length);
    for (var i = 0; i < gray.length; i++) dark[i] = gray[i] < threshold ? 1 : 0;
    return dark;
  }

  /* Erase long horizontal runs (strikethrough strokes, table borders). */
  function eraseLongRuns(dark, w, h) {
    var minRun = Math.max(24, Math.floor(w * 0.4));
    var out = Uint8Array.from(dark);
    for (var y = 0; y < h; y++) {
      var runStart = -1;
      for (var x = 0; x <= w; x++) {
        var on = x < w && dark[y * w + x];
        if (on && runStart < 0) runStart = x;
        if (!on && runStart >= 0) {
          if (x - runStart >= minRun) {
            for (var k = runStart; k < x; k++) out[y * w + k] = 0;
          }
          runStart = -1;
        }
      }
    }
    return out;
  }

  /* Remove tiny specks that survive the median filter. */
  function removeSpecks(dark, w, h, minArea) {
    var out = Uint8Array.from(dark);
    var seen = new Uint8Array(dark.length);
    var stack, i, x, y, p, comp;
    for (i = 0; i < dark.length; i++) {
      if (!dark[i] || seen[i]) continue;
      comp = [];
      stack = [i];
      seen[i] = 1;
      while (stack.length) {
        p = stack.pop();
        comp.push(p);
        x = p % w; y = Math.floor(p / w);
        var nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
        for (var n = 0; n < nb.length; n++) {
          var nx = nb[n][0], ny = nb[n][1];
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          var np = ny * w + nx;
          if (dark[np] && !seen[np]) { seen[np] = 1; stack.push(np); }
        }
      }
      if (comp.length < minArea) comp.forEach(function (p) { out[p] = 0; });
    }
    return out;
  }

  /* Resize a binary crop (rows of 0/1 with explicit w/h) to TW x TH. */
  function normalise(crop, cw, ch) {
    var out = new Uint8Array(TW * TH);
    for (var y = 0; y < TH; y++) {
      var sy = Math.min(ch - 1, Math.floor(((y + 0.5) * ch) / TH));
      for (var x = 0; x < TW; x++) {
        var sx = Math.min(cw - 1, Math.floor(((x + 0.5) * cw) / TW));
        out[y * TW + x] = crop[sy * cw + sx] ? 1 : 0;
      }
    }
    return out;
  }

  function shiftedIoU(a, b, dx, dy) {
    var inter = 0, union = 0;
    for (var y = 0; y < TH; y++) {
      for (var x = 0; x < TW; x++) {
        var av = a[y * TW + x] ? 1 : 0;
        var bx = x + dx, by = y + dy;
        var bv = (bx >= 0 && by >= 0 && bx < TW && by < TH && b[by * TW + bx]) ? 1 : 0;
        if (av && bv) inter++;
        if (av || bv) union++;
      }
    }
    return union ? inter / union : 0;
  }

  /* ---------------- templates ---------------- */

  function renderGlyph(ch, font) {
    var c = document.createElement('canvas');
    c.width = 80; c.height = 80;
    var ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 80, 80);
    ctx.fillStyle = '#000';
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, 40, 44);
    var img = ctx.getImageData(0, 0, 80, 80).data;
    var minX = 80, maxX = -1, minY = 80, maxY = -1;
    var i, x, y;
    for (y = 0; y < 80; y++) for (x = 0; x < 80; x++) {
      if (img[(y * 80 + x) * 4] < 160) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    if (maxX < 0) return null;
    var cw = maxX - minX + 1, ch = maxY - minY + 1;
    var crop = new Uint8Array(cw * ch);
    for (y = minY; y <= maxY; y++) for (x = minX; x <= maxX; x++) {
      crop[(y - minY) * cw + (x - minX)] = img[(y * 80 + x) * 4] < 160 ? 1 : 0;
    }
    return normalise(crop, cw, ch);
  }

  function templates() {
    if (templateCache) return templateCache;
    var fonts = [
      '700 52px Georgia, "Times New Roman", serif',
      '700 52px "Times New Roman", Georgia, serif',
      '700 52px Arial, Helvetica, sans-serif',
      '700 52px "Courier New", monospace'
    ];
    var map = {};
    CHARSET.split('').forEach(function (ch) {
      map[ch] = [];
      fonts.forEach(function (f) {
        var g = renderGlyph(ch, f);
        if (g) map[ch].push(g);
      });
    });
    templateCache = map;
    return map;
  }

  function classifySegment(seg) {
    var glyphs = templates();
    var best = { ch: '?', score: 0 };
    Object.keys(glyphs).forEach(function (ch) {
      glyphs[ch].forEach(function (tpl) {
        for (var dy = -2; dy <= 2; dy++) {
          for (var dx = -2; dx <= 2; dx++) {
            var s = shiftedIoU(seg, tpl, dx, dy);
            if (s > best.score) best = { ch: ch, score: s };
          }
        }
      });
    });
    return best;
  }

  /* ---------------- segmentation + OCR ---------------- */

  function readImage(img) {
    var w = img.naturalWidth || img.width;
    var h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    var canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    var ctx = canvas.getContext('2d');
    try { ctx.drawImage(img, 0, 0); } catch (e) { return null; }
    var data;
    try { data = ctx.getImageData(0, 0, w, h).data; } catch (e) { return null; } // tainted

    var gray = new Uint8Array(w * h);
    for (var i = 0; i < w * h; i++) {
      var r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    }
    gray = medianBlur(medianBlur(gray, w, h), w, h);
    var dark = binarise(gray, 150);
    dark = eraseLongRuns(dark, w, h);
    dark = removeSpecks(dark, w, h, Math.max(6, Math.round(w * h * 0.0015)));

    // bounding box of remaining ink
    var minX = w, maxX = -1, minY = h, maxY = -1, x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      if (dark[y * w + x]) {
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    if (maxX < 0) return null;
    var inkW = maxX - minX + 1;

    // column ink sums inside the bbox, for valley-refined equal splits
    var colSum = new Array(inkW).fill(0);
    for (y = minY; y <= maxY; y++) {
      for (x = minX; x <= maxX; x++) if (dark[y * w + x]) colSum[x - minX]++;
    }
    var bounds = [0];
    for (var s = 1; s < EXPECTED_LEN; s++) {
      var ideal = Math.round((inkW * s) / EXPECTED_LEN);
      var lo = Math.max(bounds[s - 1] + 2, ideal - Math.round(inkW * 0.1));
      var hi = Math.min(inkW - 2, ideal + Math.round(inkW * 0.1));
      var bestX = ideal, bestV = Infinity;
      for (var bx = lo; bx <= hi; bx++) {
        var v = colSum[bx - 1] + colSum[bx];
        if (v < bestV) { bestV = v; bestX = bx; }
      }
      bounds.push(bestX);
    }
    bounds.push(inkW);

    var text = '', scores = [];
    for (var seg = 0; seg < EXPECTED_LEN; seg++) {
      var x0 = minX + bounds[seg], x1 = minX + bounds[seg + 1] - 1;
      var sMinX = x1, sMaxX = x0, sMinY = maxY, sMaxY = minY;
      for (y = minY; y <= maxY; y++) for (x = x0; x <= x1; x++) {
        if (dark[y * w + x]) {
          if (x < sMinX) sMinX = x; if (x > sMaxX) sMaxX = x;
          if (y < sMinY) sMinY = y; if (y > sMaxY) sMaxY = y;
        }
      }
      if (sMaxX < sMinX) { scores.push(0); text += '?'; continue; }
      var cw = sMaxX - sMinX + 1, ch = sMaxY - sMinY + 1;
      var crop = new Uint8Array(cw * ch);
      for (y = sMinY; y <= sMaxY; y++) for (x = sMinX; x <= sMaxX; x++) {
        crop[(y - sMinY) * cw + (x - sMinX)] = dark[y * w + x];
      }
      var res = classifySegment(normalise(crop, cw, ch));
      text += res.ch;
      scores.push(res.score);
    }
    var avg = scores.reduce(function (a, b) { return a + b; }, 0) / Math.max(1, scores.length);
    return { text: text.replace(/\?/g, ''), scores: scores, confidence: avg };
  }

  /* ---------------- driver ---------------- */

  var current = { img: null, src: '', observer: null, settings: null };

  function fillFromImage(img, settings) {
    if (!img || (img.naturalWidth || 0) === 0) return;
    var input = findCaptchaInput(img);
    if (!input) return;
    var result;
    try { result = readImage(img); } catch (e) { V.log('captcha read failed', e); return; }
    if (!result || !result.text) return;
    var minConf = (settings && typeof settings.captchaMinConfidence === 'number')
      ? settings.captchaMinConfidence : 0.30;
    var pct = Math.round(result.confidence * 100);
    if (result.confidence < minConf) {
      input.title = 'VITOOL captcha reader was not confident (' + pct + '%). Type the captcha yourself.';
      return;
    }
    input.value = result.text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    input.title = 'VITOOL filled this captcha (' + pct + '% confidence). Check it, then Sign in. VITOOL never submits for you.';
    try { input.select(); } catch (e) { /* noop */ }
    V.log('captcha filled:', result.text, pct + '%');
  }

  function watch(img, settings) {
    if (current.observer) current.observer.disconnect();
    current.img = img;
    current.settings = settings;
    current.src = img.src;
    if (img.complete && img.naturalWidth) fillFromImage(img, settings);
    else img.addEventListener('load', function () { fillFromImage(img, settings); }, { once: true });

    // VTOP swaps the image on refresh — follow along
    current.observer = new MutationObserver(function () {
      if (img.src !== current.src) {
        current.src = img.src;
        if (img.complete && img.naturalWidth) fillFromImage(img, settings);
        else img.addEventListener('load', function () { fillFromImage(img, settings); }, { once: true });
      }
    });
    current.observer.observe(img, { attributes: true, attributeFilter: ['src'] });
  }

  function run(settings) {
    var img = findCaptchaImage();
    if (!img) return;
    if (current.img === img) { current.settings = settings; return; }
    watch(img, settings);
  }

  V.modules = V.modules || {};
  V.modules.captcha = { run: run };
})(typeof window !== 'undefined' ? window : globalThis);
