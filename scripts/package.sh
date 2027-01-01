#!/usr/bin/env bash
# VITOOL packaging — one codebase, per-browser manifests:
#   dist/vitool-chrome.zip    — Chrome, Edge, Brave, Arc, Opera, Vivaldi,
#                               Yandex, Whale, Samsung Internet (all Chromium MV3)
#   dist/vitool-firefox.zip   — Firefox 142+ / Zen (background page + Gecko id)
#   dist/safari-extension/    — folder for Apple's safari-web-extension-converter
#                               (Safari itself is built on the Mac: safari/build-safari.sh)
# Orion (WebKit) accepts the Chrome build best-effort — see README matrix.
set -euo pipefail
cd "$(dirname "$0")/.."

node --test tests/logic.test.js >/dev/null && echo "tests: OK"
python3 -m json.tool extension/manifest.json >/dev/null && echo "manifest: valid JSON"
for f in extension/background.js extension/lib/*.js extension/content/*.js extension/popup/popup.js; do
  node --check "$f" >/dev/null || { echo "syntax error in $f"; exit 1; }
done
echo "syntax: OK"

rm -rf dist/chrome dist/firefox dist/safari-extension
mkdir -p dist/chrome dist/firefox dist/safari-extension
cp -R extension/. dist/chrome/
cp -R extension/. dist/firefox/
cp -R extension/. dist/safari-extension/

# Per-browser manifest surgery (extension/ itself stays the Chromium MV3
# source of truth; each target gets only the keys its engine understands):
#  - Firefox/Zen: background PAGE (scripts) instead of service worker,
#    Gecko id, AMO data-collection declaration, no Chrome-only keys.
#  - Safari converter input: drop minimum_chrome_version (unknown to WebKit).
python3 - <<'PY'
import json

def load(p):
    with open(p) as f: return json.load(f)
def save(p, m):
    with open(p, "w") as f: json.dump(m, f, indent=2)

ff = load("dist/firefox/manifest.json")
ff.pop("minimum_chrome_version", None)
ff["background"] = {"scripts": ["background.js"]}
ff["browser_specific_settings"] = {"gecko": {"id": "vitool@mac.local", "strict_min_version": "142.0"}}
ff["data_collection_permissions"] = {"required": ["none"]}
save("dist/firefox/manifest.json", ff)

sf = load("dist/safari-extension/manifest.json")
sf.pop("minimum_chrome_version", None)
save("dist/safari-extension/manifest.json", sf)
print("manifests adjusted: firefox (background page + gecko), safari (chrome keys stripped)")
PY
for f in dist/chrome/manifest.json dist/firefox/manifest.json dist/safari-extension/manifest.json; do
  python3 -m json.tool "$f" >/dev/null || { echo "invalid JSON: $f"; exit 1; }
done
echo "variant manifests: valid JSON"

python3 - <<'PY'
import os, zipfile
for name in ("chrome", "firefox"):
    src = os.path.join("dist", name)
    out = os.path.join("dist", "vitool-%s.zip" % name)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for root, _dirs, files in os.walk(src):
            for f in sorted(files):
                full = os.path.join(root, f)
                z.write(full, os.path.relpath(full, src))
    print("built", out)
PY
ls -la dist/*.zip
echo "Done."
echo "  Chromium (Chrome/Edge/Brave/Arc/Opera/Vivaldi): unzip vitool-chrome.zip -> <browser>://extensions -> Developer mode -> Load unpacked"
echo "  Firefox/Zen: unzip vitool-firefox.zip -> about:debugging -> Load Temporary Add-on -> manifest.json"
echo "  Safari: bash safari/build-safari.sh (uses dist/safari-extension if present, else extension/)"
