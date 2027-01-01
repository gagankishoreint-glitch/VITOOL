#!/usr/bin/env bash
# VITOOL packaging:
#   dist/vitool-chrome.zip   — for Chrome / Edge / Brave / Arc on macOS
#   dist/vitool-firefox.zip  — same code + Gecko id (Firefox/Zen on macOS)
# Safari/macOS app is built on the Mac itself: see safari/build-safari.sh
# (Apple requires Xcode there; it cannot be prebuilt in CI/Linux).
set -euo pipefail
cd "$(dirname "$0")/.."

node --test tests/logic.test.js >/dev/null && echo "tests: OK"
python3 -m json.tool extension/manifest.json >/dev/null && echo "manifest: valid JSON"
for f in extension/background.js extension/lib/*.js extension/content/*.js extension/popup/popup.js; do
  node --check "$f" >/dev/null || { echo "syntax error in $f"; exit 1; }
done
echo "syntax: OK"

rm -rf dist/chrome dist/firefox
mkdir -p dist/chrome dist/firefox
cp -R extension/. dist/chrome/
cp -R extension/. dist/firefox/

# Firefox needs a Gecko id; Chrome/Safari builds must NOT carry this key.
python3 - <<'PY'
import json
p = "dist/firefox/manifest.json"
m = json.load(open(p))
m["browser_specific_settings"] = {"gecko": {"id": "vitool@mac.local", "strict_min_version": "142.0"}}
json.dump(m, open(p, "w"), indent=2)
PY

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
echo "Done. Chrome/Edge/Brave/Arc: unzip, chrome://extensions -> Developer mode -> Load unpacked."
