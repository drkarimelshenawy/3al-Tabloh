#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
BRANCH="feat/unified-source-foundation"
VERSION="$(node -p 'require("./package.json").version')"
VERSION_CODE="$(node -p 'require("./package.json").version.split(".").reduce((v,n)=>v*100+Number(n),0)')"
EXPECTED_SIGNER="d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3"
if [ "$(git branch --show-current)" != "$BRANCH" ]; then echo "ERROR: switch to $BRANCH before building"; exit 1; fi
if ! git diff --quiet || ! git diff --cached --quiet; then echo "ERROR: tracked source changes; preserve or commit them before building"; git status --short; exit 1; fi
test "$(node -p 'require("./package.json").version')" = "$VERSION"
test "$(node -p 'require("./capacitor.config.json").appId')" = "com.altabloh.app"
export JAVA_HOME="$PREFIX/lib/jvm/java-21-openjdk"
export ANDROID_HOME="$HOME/android-sdk"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$PATH"
KS="$HOME/altabloh-signing/3al-tabloh-v1.p12"
PASSFILE="$HOME/altabloh-signing/password.txt"
SIGNER="$(command -v apksigner || true)"
[ -n "$SIGNER" ] || SIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
for file in "$KS" "$PASSFILE"; do test -s "$file"; done
for tool in "$SIGNER" "$PREFIX/bin/aapt2" "$JAVA_HOME/bin/java"; do test -x "$tool"; done
command -v zip >/dev/null || { echo 'Install zip in Termux (pkg install zip)'; exit 1; }
test -d "$HOME/storage/downloads"
PREVIOUS="$HOME/storage/downloads/AlTabloh-1.0.4.5.apk"
if [ -s "$PREVIOUS" ]; then
  PREVIOUS_SIGNER="$("$SIGNER" verify --print-certs "$PREVIOUS" | sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p' | tr '[:upper:]' '[:lower:]' | tr -d '\r')"
  test "$PREVIOUS_SIGNER" = "$EXPECTED_SIGNER" || { echo 'Previous APK signer differs: do not upgrade'; exit 1; }
fi
LOG="$(mktemp -d "$HOME/AlTabloh-$VERSION-QA-XXXXXX")"
run_logged(){ local name="$1"; shift; printf '\n=== %s ===\n' "$name"; if "$@" >"$LOG/$name.log" 2>&1; then tail -n 18 "$LOG/$name.log"; else tail -n 120 "$LOG/$name.log"; echo "FAILED: $LOG/$name.log"; return 1; fi; }
run_logged dependencies npm install --no-audit --no-fund
rm -rf -- "$ROOT/dist" "$ROOT/dist-android"
run_logged source-check npm run verify:bundle
run_logged native-syntax npm run check:android:native
run_logged syntax npm run check
run_logged catalog node scripts/catalog-coverage.cjs "$LOG/catalog"
run_logged pages node scripts/build-pages.cjs
run_logged android-web node scripts/prepare-android.cjs
run_logged tests env TABLOH_REQUIRE_NATIVE_BUNDLE=1 npm test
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
 run_logged gradle-build bash ./gradlew --no-daemon --console=plain -Pandroid.aapt2FromMavenOverride="$PREFIX/bin/aapt2" assembleDebug
 run_logged gradle-lint bash ./gradlew --no-daemon --console=plain -Pandroid.aapt2FromMavenOverride="$PREFIX/bin/aapt2" lintDebug
)
APK="$ROOT/android/app/build/outputs/apk/debug/app-debug.apk"
test -s "$APK"
OUT="$LOG/AlTabloh-$VERSION.apk"
export KS_PASS="$(cat "$PASSFILE")"
trap 'unset KS_PASS' EXIT
"$SIGNER" sign --ks "$KS" --ks-type PKCS12 --ks-key-alias altabloh --ks-pass env:KS_PASS --key-pass env:KS_PASS --out "$OUT" "$APK"
unset KS_PASS
RESULT="$("$SIGNER" verify --verbose --print-certs "$OUT")"
printf '%s\n' "$RESULT" | tee "$LOG/signature.txt"
ACTUAL="$(printf '%s\n' "$RESULT" | sed -n 's/^.*Signer.*certificate SHA-256 digest: //p' | tr '[:upper:]' '[:lower:]' | tr -d '\r' | sort -u)"
test "$ACTUAL" = "$EXPECTED_SIGNER"
"$PREFIX/bin/aapt2" dump badging "$OUT" >"$LOG/badging.txt"
grep -F "package: name='com.altabloh.app' versionCode='$VERSION_CODE' versionName='$VERSION'" "$LOG/badging.txt"
sha256sum "$OUT" | tee "$LOG/apk-sha256.txt"
git rev-parse HEAD | tee "$LOG/source-commit.txt"
mkdir -p verified-apk
cp "$OUT" "verified-apk/AlTabloh-$VERSION.apk"
GITHUB_SHA="$(git rev-parse HEAD)" node scripts/release-manifest.cjs "verified-apk/AlTabloh-$VERSION.apk"
cp -R release "$LOG/"
command -v zip >/dev/null || { echo 'Install zip in Termux (pkg install zip)'; exit 1; }
(cd "$ROOT" && zip -qr "$LOG/AlTabloh-$VERSION-Web.zip" dist)
test -d "$HOME/storage/downloads"
cp "$OUT" "$HOME/storage/downloads/AlTabloh-$VERSION.apk"
cp "$LOG/AlTabloh-$VERSION-Web.zip" "$HOME/storage/downloads/"
printf 'SUCCESS\nbranch=%s\ncommit=%s\napk=%s\n' "$BRANCH" "$(git rev-parse HEAD)" "$HOME/storage/downloads/AlTabloh-$VERSION.apk" | tee "$LOG/summary.txt"
(cd "$LOG" && zip -qr "$HOME/storage/downloads/AlTabloh-$VERSION-Reports.zip" . -x '*.apk' '*-Web.zip')
