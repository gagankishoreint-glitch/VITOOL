/*
 * VITOOL — background worker (tiny by design).
 *
 * Its only job: download a VTOP file under the clean filename VITOOL
 * chose ("<Lecture Topic> - Reference Material I.pdf"). Content scripts
 * fall back to a plain anchor download if this worker is unreachable
 * (e.g. older Safari), so nothing depends on it.
 *
 * No servers, no analytics, no storage of student data.
 */
'use strict';

var api = typeof chrome !== 'undefined' ? chrome : (typeof browser !== 'undefined' ? browser : null);

if (api && api.runtime && api.runtime.onMessage) {
  api.runtime.onMessage.addListener(function (message, sender, sendResponse) {
    if (!message || message.type !== 'vitool-download') return undefined;
    if (!api.downloads || !api.downloads.download) {
      sendResponse({ ok: false, error: 'downloads API unavailable' });
      return undefined;
    }
    try {
      var result = api.downloads.download(
        { url: message.url, filename: message.filename, saveAs: false, conflictAction: 'uniquify' },
        function (id) {
          var err = (api.runtime && api.runtime.lastError) || null;
          sendResponse({ ok: !err && id !== undefined, id: id, error: err ? String(err.message || err) : null });
        }
      );
      // Firefox returns a promise instead of taking a callback
      if (result && typeof result.then === 'function') {
        result.then(function (id) { sendResponse({ ok: true, id: id }); })
              .catch(function (e) { sendResponse({ ok: false, error: String(e) }); });
        return true; // keep the message channel open
      }
    } catch (e) {
      sendResponse({ ok: false, error: String(e) });
    }
    return true;
  });
}
