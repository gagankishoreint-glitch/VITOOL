#!/bin/bash
# VITOOL one-line installer for macOS:
#
#   curl -fsSL https://raw.githubusercontent.com/gagankishoreint-glitch/VITOOL/main/install.sh | bash
#
# Downloads the latest release zip, installs it to
# ~/Applications/VITOOL-extension, and opens your browser's extensions
# page. You still do the final 3 clicks (Developer mode -> Load unpacked)
# because Chrome reserves those for a human — everything else is done.
set -e

ZIP_URL="https://github.com/gagankishoreint-glitch/VITOOL/releases/latest/download/vitool-chrome.zip"
DEST="$HOME/Applications/VITOOL-extension"
TMP="$(mktemp -d)"

echo "==> Downloading VITOOL (Chrome/Edge/Brave/Arc build)…"
if ! curl -fL --progress-bar "$ZIP_URL" -o "$TMP/vitool.zip"; then
  echo "Download failed. Grab the zip manually from:"
  echo "  https://github.com/gagankishoreint-glitch/VITOOL/releases/latest"
  exit 1
fi

echo "==> Installing to $DEST …"
mkdir -p "$TMP/unzip" "$HOME/Applications"
unzip -qo "$TMP/vitool.zip" -d "$TMP/unzip"
rm -rf "$DEST"
cp -R "$TMP/unzip" "$DEST"
rm -rf "$TMP"

BROWSER=""; URL="chrome://extensions/"
for app in "Google Chrome" "Brave Browser" "Microsoft Edge" "Arc" "Vivaldi"; do
  if [ -d "/Applications/$app.app" ]; then
    BROWSER="$app"
    case "$app" in
      "Brave Browser") URL="brave://extensions/" ;;
      "Microsoft Edge") URL="edge://extensions/" ;;
      "Arc") URL="arc://extensions/" ;;
    esac
    break
  fi
done

echo ""
echo "Done. Finish in your browser:"
echo "  1. Turn ON Developer mode (top-right)"
echo "  2. Click 'Load unpacked'"
echo "  3. Choose: $DEST"
echo "Then open https://vtop.vit.ac.in 🎉"
echo ""
[ -n "$BROWSER" ] && open -a "$BROWSER" "$URL" >/dev/null 2>&1 || true
