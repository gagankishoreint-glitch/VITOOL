Sure — no commit, no push, no file edits. Let me base it on the current README so everything stays accurate, then I'll paste the full copy-ready version here:

Here you go — nothing edited, committed or pushed. Just copy everything inside the block and paste it as your `README.md`:

# 🍎 VITOOL — ViBoot Alternative for Mac

![Version](https://img.shields.io/badge/version-1.2.1-blue)
![License](https://img.shields.io/badge/license-Apache--2.0-green)
![Manifest](https://img.shields.io/badge/Manifest-V3-orange)
![Platform](https://img.shields.io/badge/macOS%20%7C%20Windows%20%7C%20Linux-lightgrey)
![Browsers](https://img.shields.io/badge/Chrome%20%C2%B7%20Safari%20%C2%B7%20Firefox%20%C2%B7%20Edge%20%C2%B7%20Brave%20%C2%B7%20Arc%20%C2%B7%20Opera%20%C2%B7%20Vivaldi-informational)

**Enhance your VTOP in one click — now on almost every browser and every OS.**

> VIT's VTOP portal is where students live — attendance, marks, assignments, timetables.
> ViBoot made it better, but only in Chrome, and it never worked in Safari on a MacBook.
> **VITOOL rebuilds the ViBoot experience from scratch** as one free, open-source extension
> that works in **Chrome, Safari, Firefox, Edge, Brave, Arc, Opera, Vivaldi and more** —
> on macOS, Windows and Linux.

**No servers. No tracking. No account.** Everything runs locally on your device and only talks to VTOP itself.

---

## 📑 Table of Contents

- [✨ Features](#-features)
- [⚡ Quick Install](#-quick-install-mac)
- [🌐 Browser Support](#-browser-support)
- [🍎 Safari on Mac](#-safari-on-mac)
- [🦊 Firefox / Zen](#-firefox--zen)
- [🎮 Try the Demo (No Login Needed)](#-try-the-demo-no-login-needed)
- [🔒 Privacy](#-privacy)
- [❓ Troubleshooting](#-troubleshooting)
- [⚠️ Honest Limitations](#️-honest-limitations)
- [🛠️ For Developers](#️-for-developers)
- [📜 License & Disclaimer](#-license--disclaimer)
- [🏷️ Tags](#️-tags)

---

## ✨ Features

| Feature | What it does |
|---|---|
| 🧭 **Quick-Nav Bar** | Marks View · Attendance · Course Page · DA Upload · Time Table · Calendar — right in VTOP's top bar |
| ✅ **75% Attendance Alerts** | *"Only 4 labs can be skipped — be cautious"* or *"10 classes should be attended"* for every course, colour-coded |
| 📊 **Marks & FAT Helper** | Component totals + *"You need only 40 marks out of 100 in FAT to pass"* — no manual calculation, ever |
| 📅 **DA Due Dates** | Upcoming-Dues column with countdown + days left, sortable, with one-click **Apple / Google Calendar** export |
| 🎓 **Hide CGPA** | Blurs your CGPA & credits on the home page (hover to peek) — safe for screenshots and screen-sharing |
| 📆 **Exam Timetable → Calendar** | One-click `.ics` sync + per-exam "Add to Google Calendar" links (date, time, venue) |
| 🗓️ **Academic Calendar Helper** | Next upcoming semester event highlighted with a countdown chip |
| ⬇️ **Smart Downloads** | Download ALL / Selected / Course Plan with clean names like `Loops - Reference Material I.pdf` |
| 🤖 **Captcha Auto-Fill** | Experimental on-device reader for the login captcha. Fills the box, **never** presses Sign in |
| ⚡ **Popup Quick Access** | One-click buttons in the toolbar popup jump straight to any VTOP page |

> **Why not just use ViBoot?** VITOOL also fixes two things ViBoot can't survive anymore:
> VTOP's new anti-tamper check that breaks ViBoot's marks page (VITOOL enhances a safe clone —
> your real portal data is never touched), and calendar sync that no longer depends on
> someone else's Google login.

---

## ⚡ Quick Install (Mac)

**The 1-minute way:**

1. ⬇️ Download the repo **ZIP** (green *Code* button above) and unzip it
2. 🖱️ Double-click **`install.command`** — it opens your browser's extensions page for you
3. 👆 Last 3 clicks (Chrome makes a human do these): **Developer mode ON → Load unpacked → select the folder**
4. 🎉 Open [vtop.vit.ac.in](https://vtop.vit.ac.in), sign in — done!

Prefer Terminal? One line does the same thing:

```bash
curl -fsSL https://raw.githubusercontent.com/gagankishoreint-glitch/VITOOL/main/install.sh | bash
---

## 🌐 Browser Support

Same features everywhere — VTOP is a website, so VITOOL works identically in every browser:

| Browser | Works? | Install |
|---|---|---|
| 🟢 **Chrome** | ✅ Full | `chrome://extensions` → Developer mode → Load unpacked |
| 🟢 **Edge** | ✅ Full | `edge://extensions` → Developer mode → Load unpacked |
| 🟢 **Brave** | ✅ Full | `brave://extensions` → Developer mode → Load unpacked |
| 🟢 **Arc** | ✅ Full | `arc://extensions` → Developer mode → Load unpacked |
| 🟢 **Opera** | ✅ Full | `opera://extensions` → Developer mode → Load unpacked |
| 🟢 **Vivaldi** | ✅ Full | `vivaldi://extensions` → Developer mode → Load unpacked |
| 🟢 **Yandex / Whale / Samsung Internet** | ✅ Full | Their extensions page → Developer mode → Load unpacked |
| 🦊 **Firefox 142+ / Zen** | ✅ Full | `about:debugging` → Load Temporary Add-on… → `manifest.json` |
| 🍎 **Safari (macOS)** | ✅ Full | Built with Xcode — see next section |
| 🟠 **Orion** | ⚠️ Best effort | Chrome build; downloads may save with plain names |

---

## 🍎 Safari on Mac

Safari can't load Chrome extensions — Apple requires a native wrapper. We've made it painless:

```bash
bash safari/build-safari.sh   # after installing Xcode (free) from the App Store
```

Then: open the generated Xcode project → select your free Apple ID team → press **▶ Run** →
tick **VITOOL** in Safari → Settings → Extensions. Full step-by-step guide: [`safari/README.md`](safari/README.md)

---

## 🦊 Firefox / Zen

Needs **Firefox 142+** (or a recent Zen build). Run `bash scripts/package.sh`, unzip
`dist/vitool-firefox.zip`, then `about:debugging` → *This Firefox* → **Load Temporary Add-on…**

---

## 🎮 Try the Demo (No Login Needed)

Not sure yet? Open [`demo/index.html`](demo/index.html) in any browser — it's a mock VTOP page
running the real extension on sample data, so you can see every feature (including the captcha
reader trying a sample captcha) before trusting it with your real portal.

---

## 🔒 Privacy

- 🔐 Permissions are minimal: `storage` (your on/off toggles, local only), `downloads`
  (renamed material saves), popup quick-access, and access to **`vtop.vit.ac.in` only**
- 🚫 No analytics, no remote servers, no accounts, no credential handling
- 🖥️ The captcha reader runs **entirely on your device** — your password is never read
- 📄 Due-date reading fetches your own course pages from VTOP, same-origin, just like browsing

---

## ❓ Troubleshooting

| Problem | Fix |
|---|---|
| Feature doesn't appear on a page | Click the VITOOL icon → enable **Diagnostics panel** → screenshot it and open an issue — it shows exactly what VITOOL sees |
| After updating VITOOL, nothing changed | Reload the VTOP tab (extensions don't re-inject into already-open pages) |
| Every DA row says "Nothing Left" | Open one course page manually to confirm you're signed in, then reload the list |
| Browser asks permission to download files | Click **Allow** once per site — that's your browser's safety prompt for batch downloads |
| Captcha fill looks wrong | Check it before signing in (it never submits for you), or turn it off in the popup |

---

## ⚠️ Honest Limitations

- VTOP changes its pages without warning. If a feature ever stops recognising a table,
  it **fails silently** instead of breaking the portal — the Diagnostics panel screenshot
  is all we need to fix it fast.
- The captcha reader is best-effort: very noisy captchas can fool it. Always glance before you sign in.
- Calendar sync is export-based (`.ics` file + Google links) — double-click the file and
  it's in Apple Calendar; import into Google Calendar anywhere else. No Google sign-in needed.

---

## 🛠️ For Developers

```bash
npm test                    # calculator logic, pinned to real ViBoot screenshot numbers
bash scripts/package.sh     # builds Chrome + Firefox zips and the Safari folder
python3 scripts/make_icons.py
```

```
extension/     the whole extension — one codebase for every browser
  lib/         pure calculators (attendance · marks · dates · filenames)
  content/     navbar · attendance · marks · courses · exam · calendar · captcha · home
  popup/       macOS-style popup: quick access + feature toggles
safari/        Xcode converter script + Safari setup guide
scripts/       packaging for every browser family
tests/         unit tests (Node, zero dependencies)
demo/          mock-VTOP preview page
docs/          store publishing guide (Chrome Web Store / Edge / Opera / AMO)
```

The rules live in one place (`extension/lib/logic.js`): **75% attendance minimum**
(labs count as 2-hour sessions) and theory pass = **50 overall weightage points +
at least 40% of FAT weightage**. VIT changes the rule in one file, we change one constant.

---

## 📜 License & Disclaimer

**Apache-2.0** — see [LICENSE](LICENSE).

VITOOL is an independent, unofficial student project, written from scratch.
It is **not affiliated with, endorsed by, or supported by** VIT (Vellore Institute
of Technology), ViTrendz (ViBoot), or Google. No ViBoot code, models or assets are included.
Use at your own risk — every feature can be toggled off, or the extension uninstalled, in one click.

---

## 🏷️ Tags

`vtop` `vit` `vit-vellore` `viboot` `chrome-extension` `safari-extension` `firefox-extension`
`browser-extension` `web-extension` `manifest-v3` `macos` `student-portal`
`attendance-calculator` `marks-calculator` `calendar-sync` `productivity`
`edge-extension` `brave-extension` `opera-extension` `vivaldi-extension` `arc-browser`

> ⭐ Found VITOOL useful? Star the repo — it helps other VIT students find it.

<sub>Made for students, by a student. Works on MacBook, Windows and Linux — in Chrome, Safari, Firefox, Edge, Brave, Arc, Opera, Vivaldi and more.</sub>
```

**Tip for the tags:** GitHub Topics can't be set from the README itself — paste that tag list into **Repo → ⚙️ About → Topics** (gear icon on the right side of the repo home page, max 20 topics).
