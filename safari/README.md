# VITOOL for Safari on Mac 📸

Chrome extensions — including ViBoot — **cannot run in Safari**. Safari only
loads apps made with Xcode. Apple provides an official converter that wraps
a WebExtension into a native macOS app, and VITOOL's `extension/` folder is
written exactly for that converter (Manifest V3, no build step, no bundler).

> Using **Chrome, Edge, Brave or Arc** on your MacBook instead? You don't
> need any of this — see the main [README](../README.md#chrome-edge-brave-arc-on-mac-no-xcode-needed).
> This page is only for **Safari**.

## One-time setup (≈10 minutes)

1. **Install Xcode** from the App Store (free, ~4 GB). Open it once, accept
   the license, and let it finish installing components.
2. In the repo folder, run:

   ```bash
   bash safari/build-safari.sh
   ```

   This converts `extension/` into a native app project at
   `safari/VITOOL-Safari/`.

3. Open the generated project (the script prints the exact path):

   ```bash
   open safari/VITOOL-Safari/VITOOL/VITOOL.xcodeproj
   ```

4. In Xcode's left sidebar click the **VITOOL** app target →
   **Signing & Capabilities** → **Team:** choose your personal Apple ID
   team (you may need to add it under Xcode → Settings → Accounts).
   Free personal-team signing is enough for your own Mac.
5. Press **▶ Run** (or `⌘R`). A window titled “VITOOL” briefly opens —
   that's the container app; the extension now exists.
6. Open **Safari → Settings → Extensions** and tick **VITOOL**.
   Also allow it on the site when prompted (or Safari → Settings →
   **Websites** if asked).
7. Pin it: right-click Safari's toolbar → **Customize Toolbar** → drag the
   VITOOL icon in, so the feature toggles are one click away.
8. Visit <https://vtop.vit.ac.in>, sign in, and enjoy:
   quick-nav bar, 75% attendance alerts, marks/FAT totals, DA due dates,
   renamed material downloads and captcha auto-fill.

## Updating after editing the extension

`extension/` is the single source of truth. After changing anything there:

- easiest: re-run `bash safari/build-safari.sh` and **Run** again in Xcode, or
- copy the changed files into the generated project's extension
  **Resources** folder, then Run again.

## Notes & honest limits

- **First launch trust:** macOS may warn the app is from an unidentified
  developer the very first time — right-click the built app →
  **Open** → **Open**. (It's your own build, signed with your team.)
- **Re-installs:** Safari may disable unsigned/personal-team extensions
  after Xcode rebuilds; just re-tick it in Settings → Extensions.
- **Downloads:** Safari sometimes asks once per site before allowing
  multiple file downloads — the “Download ALL Materials” button triggers
  that prompt; click **Allow**.
- **Background worker:** very old Safari versions lack MV3 service
  workers. VITOOL only needs its worker for pretty filenames and falls
  back to normal downloads automatically, so every feature still works,
  just possibly with VTOP's original filenames on ancient Safari.
- **Distributing to others** (e.g. publishing on the App Store) requires a
  paid Apple Developer Program membership ($99/yr) — not needed for your
  own MacBook.
