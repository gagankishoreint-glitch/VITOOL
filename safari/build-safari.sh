#!/usr/bin/env bash
# VITOOL for Safari on macOS.
#
# Safari does not load Chrome extensions. Apple ships a converter that
# wraps a WebExtension (our extension/ folder — the exact same code that
# runs in Chrome/Edge/Brave/Arc on Mac) into a native macOS app with an
# Xcode project. This script runs that converter for you.
#
# Prerequisites (one time):
#   1. Install Xcode from the App Store (free).
#   2. Open Xcode once and accept the license / install components.
#
# Then:
#   bash safari/build-safari.sh
#   open safari/VITOOL-Safari/VITOOL/VITOOL.xcodeproj   (path printed below)
# and follow the 6 steps in safari/README.md.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
# Prefer the packaged Safari copy (Chrome-only manifest keys stripped by
# scripts/package.sh); fall back to the raw extension/ folder.
if [ -f "$ROOT/dist/safari-extension/manifest.json" ]; then
  EXT="$ROOT/dist/safari-extension"
else
  EXT="$ROOT/extension"
fi
OUT="$ROOT/safari/VITOOL-Safari"

echo "==> Checking for Xcode…"
if ! xcode-select -p >/dev/null 2>&1; then
  echo ""
  echo "Xcode command line tools not found. Install Xcode from the App Store"
  echo "(free) and run this script again:"
  echo "  bash safari/build-safari.sh"
  exit 1
fi
echo "    Xcode at: $(xcode-select -p)"

echo "==> Converting the web extension in: $EXT"
# Flag spellings vary slightly between Xcode versions; try the full set,
# then progressively simpler forms so the script keeps working everywhere.
run_converter() {
  xcrun safari-web-extension-converter "$EXT" \
    --project-location "$OUT" \
    --app-name VITOOL \
    --bundle-identifier in.local.vitool \
    "$@" >/dev/null 2>&1
}

if run_converter --force-swift; then
  echo "    converter OK (Swift)"
elif run_converter; then
  echo "    converter OK"
else
  echo ""
  echo "The converter failed. Usually this means Xcode needs its first-run"
  echo "setup: open Xcode once, accept the license, let it install"
  echo "components, then re-run:  bash safari/build-safari.sh"
  exit 1
fi

# The converter copies the extension resources into the app bundle.
# Our extension/ folder IS the source of truth — if you edit it later,
# re-run this script (or copy the changed files into the generated
# Resources folder) and rebuild in Xcode.
PROJ="$(find "$OUT" -name '*.xcodeproj' -maxdepth 4 | head -n 1)"
if [ -z "$PROJ" ]; then
  echo "Converter finished but no .xcodeproj found under $OUT — open $OUT and look."
  exit 1
fi

echo ""
echo "Done. Next steps (full guide: safari/README.md):"
echo "  1. open \"$PROJ\""
echo "  2. In the sidebar select the VITOOL app target → Signing & Capabilities"
echo "     → Team: pick your personal Apple ID team (free signing works)."
echo "  3. Press ▶ Run. The VITOOL app launches once — that's expected."
echo "  4. Open Safari → Settings → Extensions → tick VITOOL."
echo "  5. Visit https://vtop.vit.ac.in and sign in — the VITOOL nav bar,"
echo "     attendance alerts and marks totals appear automatically."
echo "  6. Pin VITOOL in the toolbar (right-click toolbar → Customize) to"
echo "     reach its feature toggles."
