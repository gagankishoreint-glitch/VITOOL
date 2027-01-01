#!/bin/bash
# VITOOL installer for Mac — double-click this file.
#
# What it does:
#   1. Copies the extension to ~/Applications/VITOOL-extension
#      (a stable folder — Chrome breaks unpacked extensions if the
#       folder lives in Downloads and gets cleaned up)
#   2. Opens your browser's extensions page
#   3. You do the last 3 clicks (Chrome requires a human for these):
#        Developer mode ON  ->  Load unpacked  ->  pick VITOOL-extension
set -e

cd "$(dirname "$0")"
SRC="$PWD/extension"
DEST="$HOME/Applications/VITOOL-extension"

if [ ! -d "$SRC" ]; then
  osascript -e 'display alert "VITOOL installer" message "The extension/ folder is missing next to install.command. Unzip the full VITOOL download first, then double-click install.command again."' 2>/dev/null || echo "extension/ folder missing next to install.command"
  exit 1
fi

mkdir -p "$HOME/Applications"
rm -rf "$DEST"
cp -R "$SRC" "$DEST"

BROWSER=""
URL="chrome://extensions/"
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

osascript -e "display dialog \"VITOOL is copied to ~/Applications/VITOOL-extension.

Almost done — in your browser (opening next):
1. Turn ON Developer mode (top-right)
2. Click Load unpacked
3. Choose the VITOOL-extension folder in ~/Applications

Then open https://vtop.vit.ac.in — done!\" buttons {\"Open extensions page\"} default button 1" >/dev/null 2>&1 || true

if [ -n "$BROWSER" ]; then
  open -a "$BROWSER" "$URL" >/dev/null 2>&1 || open "$URL"
else
  open "https://www.google.com/chrome/"
  echo "Install Google Chrome first, then open chrome://extensions"
fi

echo "VITOOL installed to: $DEST"
echo "Next: Developer mode ON -> Load unpacked -> select that folder."
