# Publishing VITOOL — making it a true one-click install

Unpacked extensions always need those 3 clicks (Developer mode → Load
unpacked) because Chrome reserves them for a human. The only way to get a
real **"Add to Chrome"** button is a store listing. Here's the route,
cheapest first.

## 1. Chrome Web Store — recommended (one-time $5)

1. Run `bash scripts/package.sh` → upload `dist/vitool-chrome.zip`
   (manifest is at the zip root, as the store requires).
2. At <https://chrome.google.com/webstore/developer/dashboard> pay the
   one-time **$5 developer fee** and verify identity.
3. **New item** → upload the zip. Listing copy:
   - **Name:** `VITOOL — ViBoot Alternative for Mac`
   - **Summary (≤132 chars):** `Enhance VTOP on Mac (Chrome, Edge, Brave, Arc, Safari): 75% attendance alerts, marks/FAT totals, DA due dates, quick-nav.`
   - **Description:** use the feature list from the main README.
   - **Single purpose:** "Quality-of-life enhancements for VIT's VTOP student portal (attendance, marks, downloads, calendar export)."
   - **Permission justifications:**
     - `storage` — saves the user's on/off feature toggles locally.
     - `downloads` — saves course materials under clean filenames.
     - `scripting` + `activeTab` — popup quick-access buttons navigate the current VTOP tab when clicked.
     - Host permissions (`vtop.vit.ac.in`, `vtopcc.vit.ac.in`) — the extension only runs on VTOP.
   - **Privacy:** declare no data collection (true — everything is local; see README → Privacy).
4. Submit for review (typically 1–3 days for this permission set). After
   approval, `install.command` / `install.sh` become unnecessary — the
   README link becomes the store URL and it's one click forever.

## 2. Edge Add-ons & Opera Add-ons — free

- **Edge:** Partner Center accepts the same Chromium zip
  (`dist/vitool-chrome.zip`) — import it, same listing text, free.
- **Opera:** Opera Add-ons accepts the Chromium zip too, free.
  The same zip also loads unpacked in Brave, Arc, Vivaldi, Yandex
  and Whale without any store listing.

## 3. Firefox Add-ons (AMO) — free

Upload `dist/vitool-firefox.zip` at <https://addons.mozilla.org/developers/>
(self-distribution signing or listed review — both free).

## 4. Safari App Store — $99/year, optional

Safari users build locally for free (see `safari/README.md`). Listing on
the Mac App Store needs the paid Apple Developer Program; only worth it
if VITOOL gets real traction.

## Interim (today)

GitHub Releases carry `vitool-chrome.zip` / `vitool-firefox.zip` direct
downloads, and the README's fast-install section + `install.command`
(double-click) / `install.sh` (one-line curl) cover everyone until the
store listing lands.
