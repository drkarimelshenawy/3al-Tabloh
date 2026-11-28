#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
test "$(node -p 'require("./package.json").version')" = "1.0.4.0"
test "$(node -p 'require("./capacitor.config.json").appId')" = "com.altabloh.app"
export JAVA_HOME="$PREFIX/lib/jvm/java-21-openjdk"
export ANDROID_HOME="$HOME/android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"
KS="$HOME/altabloh-signing/3al-tabloh-v1.p12"
PASSFILE="$HOME/altabloh-signing/password.txt"
EXPECTED="d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3"
SIGNER="$(command -v apksigner || true)"
if [ -z "$SIGNER" ]; then SIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"; fi
test -s "$KS"
test -s "$PASSFILE"
test -x "$SIGNER"
test -x "$PREFIX/bin/aapt2"
test -x "$JAVA_HOME/bin/java"
LOG="$HOME/AlTabloh-1.0.4.0-QA"
mkdir -p "$LOG"
run_logged() {
  local name="$1"; shift
  printf '\n=== %s ===\n' "$name"
  if "$@" >"$LOG/$name.log" 2>&1; then tail -n 12 "$LOG/$name.log"
  else tail -n 100 "$LOG/$name.log"; printf '\nFAILED: %s\n' "$LOG/$name.log"; return 1; fi
}
run_logged dependencies npm install --no-audit --no-fund
# Remove only generated native web assets so old bundle cannot pass the checks.
rm -rf -- "$ROOT/dist-android"
run_logged web-bundle npm run qa:android:bundle
run_logged tests npm test
run_logged catalog node scripts/catalog-coverage.cjs "$LOG/catalog"
run_logged source-check npm run verify:bundle
if [ ! -d android ]; then run_logged cap-add npx --no-install cap add android; fi
run_logged cap-sync npx --no-install cap sync android
node scripts/inject-obd-wifi-native.cjs
node scripts/inject-obd-wifi-native.cjs --check
python scripts/brand-android.py
python scripts/brand-android.py --check
node scripts/configure-android.cjs
node scripts/configure-android.cjs --check
(
 cd android
 run_logged gradle bash ./gradlew --no-daemon --console=plain \
  -Pandroid.aapt2FromMavenOverride="$PREFIX/bin/aapt2" assembleDebug
)
APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
test -s "$APK"
OUT="$LOG/AlTabloh-1.0.4.0.apk"
export KS_PASS="$(cat "$PASSFILE")"
trap 'unset KS_PASS' EXIT
"$SIGNER" sign --ks "$KS" --ks-type PKCS12 --ks-key-alias altabloh \
 --ks-pass env:KS_PASS --key-pass env:KS_PASS --out "$OUT" "$APK"
unset KS_PASS
RESULT="$("$SIGNER" verify --verbose --print-certs "$OUT")"
printf '%s\n' "$RESULT" | tee "$LOG/signature.txt"
ACTUAL="$(printf '%s\n' "$RESULT" | sed -n 's/^.*Signer.*certificate SHA-256 digest: //p' | tr '[:upper:]' '[:lower:]' | tr -d '\r' | sort -u)"
test "$ACTUAL" = "$EXPECTED"
"$PREFIX/bin/aapt2" dump badging "$OUT" >"$LOG/badging.txt"
grep -F "package: name='com.altabloh.app' versionCode='1000400' versionName='1.0.4.0'" "$LOG/badging.txt"
cp "$OUT" "$HOME/storage/downloads/"
sha256sum "$OUT" | tee "$LOG/apk-sha256.txt"
git rev-parse HEAD > "$LOG/source-commit.txt"
echo "SUCCESS - SIGNED DEBUG APK VERIFIED"
ls -lh "$HOME/storage/downloads/AlTabloh-1.0.4.0.apk"
