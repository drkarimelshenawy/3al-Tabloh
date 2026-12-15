#!/usr/bin/env bash
# 3al-Tabloh Drive — local QA on Termux; never installs/overwrites production.
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
EXPECTED_BRANCH="${TABLOH_QA_BRANCH:-feat/3al-tabloh-drive-launcher-20261129}"
case "$EXPECTED_BRANCH" in feat/3al-tabloh-drive-launcher-20261129|feat/altabloh-promax) ;; *) echo "Unsupported QA branch"; exit 2;; esac
git diff --quiet && git diff --cached --quiet || { echo "ERROR: dirty tracked source"; exit 2; }
[ "$(git branch --show-current)" = "$EXPECTED_BRANCH" ] || { echo "ERROR: switch to $EXPECTED_BRANCH"; exit 2; }
git fetch origin "$EXPECTED_BRANCH"
git merge --ff-only "origin/$EXPECTED_BRANCH"
[ -z "${EXPECTED_COMMIT:-}" ] || [ "$(git rev-parse HEAD)" = "$EXPECTED_COMMIT" ] || { echo "ERROR: commit mismatch"; exit 2; }
VERSION="$(node -p "require('./package.json').version")"
APP_ID="$(node -p "require('./capacitor.config.json').appId")"
[ "$APP_ID" = "com.altabloh.app" ] || { echo "ERROR: unexpected applicationId $APP_ID"; exit 2; }
# Version follows package.json; the source bundle checker validates its four-part format.
if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
  echo "ERROR: tracked source is dirty; commit or stash before QA"; git status --short; exit 2
fi
command -v node >/dev/null && command -v npm >/dev/null && command -v git >/dev/null || { echo "Install Node.js / npm / git before QA"; exit 2; }
if [ "${1:-}" != "" ] && [ "$1" != "--web-only" ]; then echo "Usage: bash scripts/drive-termux-qa.sh [--web-only]"; exit 2; fi
MODE="${1:---android}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
OUT="${TABLOH_QA_OUT:-$HOME/AlTabloh-Drive-$STAMP-QA}"
mkdir -p "$OUT"
printf 'branch=%s\ncommit=%s\nversion=%s\nmode=%s\n' "$EXPECTED_BRANCH" "$(git rev-parse HEAD)" "$VERSION" "$MODE" >"$OUT/manifest.txt"
run(){
  local title="$1"; shift
  echo "=== $title ==="
  if "$@" >"$OUT/$title.log" 2>&1; then
    echo "$title: PASS" >> "$OUT/stages.txt"
    tail -n 8 "$OUT/$title.log"
  else
    echo "$title: FAIL" >> "$OUT/stages.txt"
    echo "FAILED: $title"; tail -n 70 "$OUT/$title.log"; echo "Logs: $OUT"; return 1
  fi
}
trap 'rc=$?; printf "exit=%s\\n" "$rc" >>"$OUT/result.txt"; echo "QA logs: $OUT"' EXIT
if [ -f package-lock.json ]; then run npm-deps npm ci --no-audit --no-fund
else run npm-deps npm install --no-audit --no-fund; fi
run generate npm run build
run source-check npm run verify:bundle
run js-check npm run check
run native-syntax npm run check:android:native
run pages node scripts/build-pages.cjs
run web-bundle node scripts/prepare-android.cjs
# Native tests require the generated WebView package; do not silently skip them.
run tests env TABLOH_REQUIRE_NATIVE_BUNDLE=1 npm test
run native-bundle node scripts/verify-native-bundle.cjs
VISUAL_RESULT=0
if [ "${TABLOH_QA_VISUAL:-0}" = 1 ]; then
  if node -e "require.resolve('playwright')" >/dev/null 2>&1; then
    mkdir -p "$OUT/captures"
    if run visual env TABLOH_PHASE2_PERF=1 TABLOH_CAPTURES="$OUT/captures" npm run qa:phase2:visual; then
      :
    else
      VISUAL_RESULT=1
    fi
    if run live-design env TABLOH_PHASE2_PERF=1 TABLOH_CAPTURES="$OUT/captures" node tests/live-design.cjs; then
      :
    else
      VISUAL_RESULT=1
    fi
  else
    echo "visual: BLOCKED (Playwright unavailable)" | tee -a "$OUT/stages.txt"
    VISUAL_RESULT=2
  fi
fi
# A successful build alone must not mark a failed or blocked visual run as passed.
summary(){
  local target="$1"
  case "$VISUAL_RESULT" in
    0) echo "PASS $target" ;;
    1) echo "FAIL $target (visual checks failed)" ;;
    *) echo "BLOCKED $target (visual checks unavailable)" ;;
  esac
}
if [ "$MODE" = "--web-only" ]; then
  summary "WEB QA" | tee "$OUT/result.txt"
  exit "$VISUAL_RESULT"
fi
[ -n "${PREFIX:-}" ] || { echo "ERROR: run under Termux (PREFIX not set)"; exit 2; }
export JAVA_HOME="${JAVA_HOME:-$PREFIX/lib/jvm/java-21-openjdk}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"
[ -x "$JAVA_HOME/bin/java" ] || { echo "ERROR: Java 21 is required in Termux"; exit 2; }
[ -d "$ANDROID_HOME" ] || { echo "ERROR: Android SDK not found at $ANDROID_HOME"; exit 2; }
if [ ! -d android ]; then run cap-add npx --no-install cap add android; fi
run cap-sync npx --no-install cap sync android
run obd-inject node scripts/inject-obd-wifi-native.cjs
run obd-check node scripts/inject-obd-wifi-native.cjs --check
run brand python scripts/brand-android.py
run brand-check python scripts/brand-android.py --check
run configure-android node scripts/configure-android.cjs
run configure-check node scripts/configure-android.cjs --check
run drive-launcher-check node scripts/configure-drive-launcher.cjs --check
# Apply ONLY to the generated Android debug variant; release and user data stay intact.
run qa-config node scripts/configure-qa-debug.cjs
run qa-config-check node scripts/configure-qa-debug.cjs --check
if [ -x "$PREFIX/bin/aapt2" ]; then
  run android-debug bash -c 'cd android && bash ./gradlew --no-daemon --console=plain -Pandroid.aapt2FromMavenOverride="$PREFIX/bin/aapt2" assembleDebug'
else
  run android-debug bash -c 'cd android && bash ./gradlew --no-daemon --console=plain assembleDebug'
fi
# Refuse to copy a package that could conflict with the official installation.
run qa-apk-verify node scripts/verify-qa-apk.cjs
APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
[ -s "$APK" ] || { echo "ERROR: debug APK not produced"; exit 1; }
NAME="3al-Tabloh-QA-$VERSION-$STAMP.apk"
cp "$APK" "$OUT/$NAME"
sha256sum "$APK" >"$OUT/debug-apk-sha256.txt"
if [ -d "$HOME/storage/downloads" ] && [ -w "$HOME/storage/downloads" ]; then
  cp "$OUT/$NAME" "$HOME/storage/downloads/$NAME"
  echo "DOWNLOADS_APK=$HOME/storage/downloads/$NAME" | tee "$OUT/result.txt"
else
  echo "NOTE: Downloads not mounted or writable. Run termux-setup-storage to enable copying."
fi
summary "QA DEBUG (com.altabloh.app.qa, built without installation)" | tee -a "$OUT/result.txt"
echo "Artifact: $OUT/$NAME"
echo "No auto-install and no production signing. Device data and installed original app untouched."
exit "$VISUAL_RESULT"
