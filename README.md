# VITOOL — ViBoot alternative for Mac 🍎

**Enhance your VTOP in one click — now on macOS.**

ViBoot is a great Chrome extension for VIT's VTOP portal, but it has never
been available for **Safari on a MacBook**, and like everything built for
IT the hard way it assumes you're on Chrome. VITOOL rebuilds the same
quality-of-life features from scratch as one shared codebase that runs in:

- **Chrome, Edge, Brave, Arc, Opera & Vivaldi** (and other Chromium
  browsers: Yandex, Whale, Samsung Internet) — load it unpacked, no store needed
- **Firefox 142+ / Zen** — same code, Gecko manifest variant
- **Safari on macOS** — converted with Apple's own
  `safari-web-extension-converter` into a native app (see [safari/](safari/))
- **Orion** — Chrome build, best effort (see matrix below)


VTOP itself is just a website, so everything below works identically on
macOS regardless of browser. **No servers, no tracking, no account** —
every request goes to VTOP itself, from your Mac.

## ⚡ Fastest install (Mac)

1. Download the repo ZIP (green **Code** button on GitHub) and unzip it —
   or grab `vitool-chrome.zip` from [Releases](https://github.com/gagankishoreint-glitch/VITOOL/releases/latest)
   when a release is published (maintainers: `bash scripts/package.sh`
   then `gh release create v1.2.0 dist/vitool-*.zip`).
2. **Double-click `install.command`** inside the unzipped folder — it
   copies VITOOL to `~/Applications/VITOOL-extension` and opens your
   browser's extensions page. (Or one line in Terminal:
   `curl -fsSL https://raw.githubusercontent.com/gagankishoreint-glitch/VITOOL/main/install.sh | bash`)
3. Last 3 clicks (Chrome makes a human do these): **Developer mode ON →
   Load unpacked → select `VITOOL-extension`** from `~/Applications`.
4. Open VTOP → the VITOOL bar appears. The popup's quick-access buttons
   then jump you straight to Marks / Attendance / DA Upload / etc.

Until the Chrome Web Store listing lands (guide: [docs/PUBLISHING.md](docs/PUBLISHING.md)),
this is the closest thing to one-click. Safari users: [safari/README.md](safari/README.md).

## What's new in 1.2.0

- **Hide CGPA** — blurs Current CGPA / credits on the home page
  (hover to peek; popup toggle to turn off)
- **Forthcoming DA countdown** on the home page — days-left chips,
  Google Calendar links and .ics export straight from VTOP's own panel
- **Popup quick-access buttons** — jump to Marks/Attendance/DA/Courses
  in the current tab without hunting through VTOP menus
- **Worst-case fallbacks everywhere**: marks summary strip if the
  clone path ever fails, div-grid attendance fallback, richer
  diagnostics (CGPA/home panels included)
- **Easy deploy**: GitHub Release zips, double-click `install.command`,
  one-line `install.sh`, and a Web Store publishing guide

## What's new in 1.1.0 — fixed for the new VTOP UI

VTOP's 2026 redesign changed its tables, so 1.1.0 re-audits every feature
against the new layout:

- **Attendance**: recognises the new table (`Course Detail`, `Attended
  Classes/Days`, `Debar Status`) — course type is now read from inside
  the Course Detail text ("…- Theory Only"), and a VTOP debar flag is
  surfaced in the alert cell.
- **DA dues**: dashboard icons are no longer plain links — URLs are
  resolved from anchors, icon buttons, `data-*` attributes and
  `onclick` handlers; if a course page is an SPA shell, it's rendered
  in a hidden same-origin iframe and read from there.
- **Academic Calendar** (new): the semester calendar (`dd.mm.yyyy`
  dates and ranges like `24.01.2027 to 31.01.2027`) gets per-event
  Google Calendar links, a whole-semester .ics sync, and the **next
  upcoming event highlighted** with a countdown chip.
- **Navbar**: wider label matching (DA Upload also answers to
  "Digital Assignment" / "Assignments") and full mouse-event clicks
  for Angular-era menus.
- **Diagnostics panel** (new, off by default): popup → enable
  "Diagnostics panel" to see exactly which tables VITOOL detects on
  the current page. If a feature ever misses again after a VTOP
  update, screenshot that panel and open an issue with it.

## Features (matching ViBoot's)

| ViBoot feature | VITOOL |
| --- | --- |
| Navbar shortcuts on the home screen | Marks View · Attendance · Course Page · DA Upload · Time Table · Calendar injected into VTOP's blue header |
| Attendance calculator (min. 75%) | “75% Alert” column: *“Only 4 labs can be skipped — be cautious”* or *“10 class(es) should be attended”*, colour-coded |
| Marks you need to pass | Per-component totals + *“You need only 40 marks out of 100 in FAT to pass theory component”* (and the lab “minimum marks required” banner) |
| Don't forget assignments | **Upcoming Dues** column with dates + days-left countdown, sortable; one-click **.ics** export for Apple Calendar / Google Calendar import, plus per-course Google Calendar links |
| Exam timetable sync | **Sync exam timetable (.ics)** button + per-exam “Add to Google Calendar” links (date, time, venue) |
| Course-page downloads | **Download ALL Materials / Download Selected / Download Course Plan** with clean filenames (`Loops - Reference Material I.pdf`); duplicates numbered instead of skipped |
| Captcha auto-fill | *Experimental* on-device reader (median-filter → de-strike → template match). Fills the box, **never** presses Sign in; toggleable in the popup |

Two deliberate improvements over the original, learned the hard way by its
users:

- **Marks page no longer breaks.** VTOP now watches its marks container
  for tampering and hides marks when an extension edits it (that's what
  kills ViBoot's marks page today). VITOOL enhances a *clone* and hides
  the original with CSS only — VTOP's own DOM is never touched.
- **Calendar without someone else's OAuth.** ViBoot's Google sync is
  bound to its own extension ID. VITOOL generates standard `.ics` files
  (double-click → Apple Calendar; import into Google Calendar anywhere)
  and per-event Google links that need no sign-in at all.

## Install on your MacBook

### Browser support matrix

One codebase, a manifest variant per browser family (built by
`scripts/package.sh`) — VTOP is a website, so every feature works
identically everywhere:

| Browser | Build | How |
| --- | --- | --- |
| **Chrome** | `vitool-chrome.zip` | `chrome://extensions` → Developer mode → Load unpacked |
| **Edge** | `vitool-chrome.zip` | `edge://extensions` → Developer mode → Load unpacked |
| **Brave** | `vitool-chrome.zip` | `brave://extensions` → Developer mode → Load unpacked |
| **Arc** | `vitool-chrome.zip` | `arc://extensions` → Developer mode → Load unpacked |
| **Opera** | `vitool-chrome.zip` | `opera://extensions` → Developer mode → Load unpacked |
| **Vivaldi** | `vitool-chrome.zip` | `vivaldi://extensions` → Developer mode → Load unpacked |
| **Yandex / Whale / Samsung Internet** | `vitool-chrome.zip` | their extensions page → Developer mode → Load unpacked |
| **Firefox 142+ / Zen** | `vitool-firefox.zip` | `about:debugging` → Load Temporary Add-on… → `manifest.json` |
| **Safari (macOS)** | Xcode converter | `bash safari/build-safari.sh` — see below |
| **Orion** | `vitool-chrome.zip` (best effort) | Orion's Chrome-extension compatibility; downloads fall back to plain saves where Orion limits the API |

### Chromium browsers — Chrome · Edge · Brave · Arc · Opera · Vivaldi (no Xcode)

1. Download this repo (green **Code** button → *Download ZIP*) and unzip it.
2. (Optional, pre-built zip) run `bash scripts/package.sh` → use
   `dist/vitool-chrome.zip`, or just use the `extension/` folder directly.
   Or double-click **`install.command`** — it copies VITOOL to
   `~/Applications/VITOOL-extension` and opens the right extensions page.
3. Open your browser's extensions page (table above).
4. Turn on **Developer mode** (top-right).
5. **Load unpacked** → select the folder.
6. Pin VITOOL in the toolbar, open <https://vtop.vit.ac.in> and sign in.

### Safari on Mac (the one ViBoot can't do)

Safari needs a native wrapper — Apple provides the converter, we provide
the script:

```bash
bash safari/build-safari.sh   # after installing Xcode from the App Store
```

Then open the generated Xcode project, pick your (free) Apple ID team,
press ▶ Run, and tick **VITOOL** under Safari → Settings → Extensions.
Full step-by-step: **[safari/README.md](safari/README.md)**.

### Firefox / Zen on Mac

Needs Firefox **142+** (or a Zen build based on it — the Firefox variant
uses a background page instead of a service worker, plus the Gecko id
and AMO's data-collection declaration).
`bash scripts/package.sh` → unzip `dist/vitool-firefox.zip` →
`about:debugging` → *This Firefox* → *Load Temporary Add-on…* → pick its
`manifest.json`. (Signed `.xpi` builds can come later.)

## Try it without VTOP

Open [`demo/index.html`](demo/) in any browser (or serve the repo:
`python3 -m http.server 8000`). It recreates VTOP-shaped attendance,
marks, course-list and materials tables with sample data and runs the
real content scripts on them — including a synthetic captcha you can
watch the reader attempt. Great for checking everything works before
trusting it with your real portal.

## Privacy

- Permissions: `storage` (your feature toggles, local only), `downloads`
  (renamed material saves), and host access to `vtop.vit.ac.in` /
  `vtopcc.vit.ac.in` **only**.
- No analytics, no remote servers, no credential handling. The captcha
  reader runs entirely on-device; your password is never read.
- Due-date reading fetches your own course pages from VTOP, same-origin,
  exactly like ViBoot did.

## Development

```bash
npm test              # calculator logic pinned to ViBoot's screenshot numbers
bash scripts/package.sh   # validate + build dist/vitool-{chrome,firefox}.zip
python3 scripts/make_icons.py
```

Layout:

```
extension/              the whole extension (single source of truth)
  manifest.json         MV3 — Chrome/Edge/Brave/Arc + Safari-converted
  lib/logic.js          pure calculators (attendance, marks, dates, filenames)
  lib/dom.js            DOM helpers shared by features
  lib/calendar.js       .ics generation + Google Calendar template links
  content/              navbar · attendance · marks · courses · exam · captcha
  background.js         renamed-file downloads
  popup/                macOS-style feature toggles
safari/                 Xcode-converter script + Safari setup guide
scripts/                packaging + icon rendering
tests/                  Node unit tests for lib/logic.js
demo/                   mock-VTOP preview page
```

The passing rules are documented in `lib/logic.js` (75% attendance with
labs counting as 2-hour sessions; theory component = 50 overall weightage
points + at least 40% of FAT weightage). If VIT changes them, change the
constants there — the tests show the expected behaviour.

## Troubleshooting

- **A feature doesn't appear on some page**: click the VITOOL toolbar
  icon → enable **Diagnostics panel** → if it says e.g.
  `attendance table: —`, VTOP changed that table again; screenshot the
  panel (it lists every table's headers) and open an issue.
- **"Nothing Left" on every DA row**: the course pages might be
  SPA-rendered behind a login wall — open one course page manually to
  confirm you're signed in, then reload the list.
- **Downloads prompt**: Safari/Chrome ask once per site before allowing
  batch downloads — click **Allow**.
- **After updating VITOOL**: reload the VTOP tab (extensions don't
  re-inject into already-open pages).

## Honest limitations

- VTOP changes its pages without asking; if a feature stops recognising a
  table, it **fails silent** (no injected junk) rather than breaking the
  portal — please open an issue with a screenshot.
- The captcha reader is best-effort template matching, not magic: heavy
  noise can fool it. It fills the box for you to check; it never logs you
  in. Turn it off in the popup if it misreads for you.
- Google Calendar “sync” is export-based (.ics + template links) since
  nobody can reuse ViBoot's OAuth identity. Apple Calendar import is one
  double-click either way.

## Disclaimer

Unofficial student project. Not affiliated with, endorsed by, or
supported by VIT (Vellore Institute of Technology), ViTrendz (ViBoot), or
Google. VTOP is a trademark-quiet place; VITOOL just makes it nicer to
visit. Use at your own risk — if VTOP ever objects to extensions, the
popup's toggles (or uninstall) are one click away.

## License

Apache-2.0 (see [LICENSE](LICENSE)), inherited from this repository.
VITOOL is an independent re-implementation written from scratch; no
ViBoot code, models, or assets are included.
