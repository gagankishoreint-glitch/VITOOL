#!/bin/bash
# VITOOL one-line installer for macOS:
#
#   curl -fsSL https://raw.githubusercontent.com/gagankishoreint-glitch/VITOOL/main/install.sh | bash
#
# Downloads VITOOL (release zip if published, else the repo tarball),
# installs it to ~/Applications/VITOOL-extension, and opens your
# browser's extensions page. You still do the final 3 clicks (Developer
# mode -> Load unpacked) because Chrome reserves those for a human —
# everything else is done for you.
set -e

DEST="$HOME/Applications/VITOOL-extension"
TMP="$(mktemp -d)"
EXTDIR=""

echo "==> Downloading VITOOL…"
ZIP_URL="https://github.com/gagankishoreint-glitch/VITOOL/releases/latest/download/vitool-chrome.zip"
if curl -fsSL "$ZIP_URL" -o "$TMP/pkg.zip" 2>/dev/null; then
  mkdir -p "$TMP/unzip"
  unzip -qo "$TMP/pkg.zip" -d "$TMP/unzip"
  EXTDIR="$TMP/unzip"
else
  echo "    (no release asset yet — using repo tarball)"
  TAR_URL="https://codeload.github.com/gagankishoreint-glitch/VITOOL/tar.gz/refs/heads/arena/b71db2ef-vitool"
  curl -fL --progress-bar "$TAR_URL" -o "$TMP/pkg.tar.gz"
  mkdir -p "$TMP/src"
  tar -xzf "$TMP/pkg.tar.gz" -C "$TMP/src"
  EXTDIR="$(find "$TMP/src" -maxdepth 2 -type d -name extension | head -n 1)"
fi

if [ -z "$EXTDIR" ] || [ ! -f "$EXTDIR/manifest.json" ]; then
  echo "Install failed: extension folder not found after download."
  echo "Grab it manually: https://github.com/gagankishoreint-glitch/VITOOL/releases/latest"
  rm -rf "$TMP"
  exit 1
fi

echo "==> Installing to $DEST …"
mkdir -p "$HOME/Applications"
rm -rf "$DEST"
cp -R "$EXTDIR" "$DEST"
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
