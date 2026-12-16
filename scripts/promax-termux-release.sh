#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
BRANCH="feat/altabloh-promax"
VERSION="$(node -p 'require("./package.json").version')"
VERSION_CODE="$(node -e 'process.stdout.write(String(require("./scripts/release-version.cjs").releaseCode(require("./package.json").version)))')"
EXPECTED_SIGNER="d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3"

test "$VERSION" = "1.2.0"
test "$VERSION_CODE" = "1020000"
test "$(node -p 'require("./capacitor.config.json").appId')" = "com.altabloh.app"
if [ "$(git branch --show-current)" != "$BRANCH" ]; then echo "ERROR: switch to $BRANCH"; exit 1; fi
if ! git diff --quiet || ! git diff --cached --quiet; then echo "ERROR: tracked source changes"; git status --short; exit 1; fi

export JAVA_HOME="${JAVA_HOME:-$PREFIX/lib/jvm/java-21-openjdk}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/android-sdk}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/36.0.0:$PATH"

KS="${TABLOH_KEYSTORE:-$HOME/altabloh-signing/3al-tabloh-v1.p12}"
PASSFILE="${TABLOH_KEYSTORE_PASSWORD_FILE:-$HOME/altabloh-signing/password.txt}"
ALIAS="${TABLOH_KEY_ALIAS:-altabloh}"
SIGNER="${APKSIGNER:-$(command -v apksigner || true)}"
[ -n "$SIGNER" ] || SIGNER="$ANDROID_HOME/build-tools/36.0.0/apksigner"
ZIPALIGN="${ZIPALIGN:-$(command -v zipalign || true)}"
[ -n "$ZIPALIGN" ] || ZIPALIGN="$ANDROID_HOME/build-tools/36.0.0/zipalign"
AAPT2="${AAPT2:-$(command -v aapt2 || true)}"
[ -n "$AAPT2" ] || AAPT2="$ANDROID_HOME/build-tools/36.0.0/aapt2"

for file in "$KS" "$PASSFILE"; do test -s "$file"; done
for tool in "$SIGNER" "$ZIPALIGN" "$AAPT2" "$JAVA_HOME/bin/java"; do test -x "$tool"; done

LOG="$(mktemp -d "$HOME/AlTabloh-$VERSION-Release-XXXXXX")"
run_logged(){ local name="$1"; shift; printf '\n=== %s ===\n' "$name"; if "$@" >"$LOG/$name.log" 2>&1; then tail -n 24 "$LOG/$name.log"; else tail -n 140 "$LOG/$name.log"; echo "FAILED: $LOG/$name.log"; return 1; fi; }

run_logged dependencies npm ci --no-audit --no-fund
rm -rf -- "$ROOT/dist" "$ROOT/dist-android"
run_logged source-check npm run verify:bundle
run_logged native-syntax npm run check:android:native
run_logged syntax npm run check
run_logged pages node scripts/build-pages.cjs
run_logged android-web node scripts/prepare-android.cjs
run_logged bundle-contract node scripts/verify-native-bundle.cjs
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
 run_logged gradle-unit bash ./gradlew --no-daemon --console=plain testReleaseUnitTest
 run_logged gradle-lint bash ./gradlew --no-daemon --console=plain lintRelease
 run_logged gradle-release bash ./gradlew --no-daemon --console=plain assembleRelease
)

INPUT="$ROOT/android/app/build/outputs/apk/release/app-release-unsigned.apk"
test -s "$INPUT"
ALIGNED="$LOG/AlTabloh-$VERSION-aligned.apk"
OUT="$LOG/AlTabloh-$VERSION.apk"
"$ZIPALIGN" -P 16 -f 4 "$INPUT" "$ALIGNED"

export KS_PASS="$(cat "$PASSFILE")"
trap 'unset KS_PASS' EXIT
"$SIGNER" sign --ks "$KS" --ks-type PKCS12 --ks-key-alias "$ALIAS" --ks-pass env:KS_PASS --key-pass env:KS_PASS --v2-signing-enabled true --v3-signing-enabled true --out "$OUT" "$ALIGNED"
unset KS_PASS

EXPECTED_SIGNER_SHA256="$EXPECTED_SIGNER" APKSIGNER="$SIGNER" bash scripts/verify-apk-signature.sh "$OUT"
"$SIGNER" verify --verbose --print-certs "$OUT" | tee "$LOG/signature.txt"
"$ZIPALIGN" -c -P 16 4 "$OUT"
"$AAPT2" dump badging "$OUT" > "$LOG/badging.txt"
grep -F "package: name='com.altabloh.app' versionCode='$VERSION_CODE' versionName='$VERSION'" "$LOG/badging.txt"
if grep -q "application-debuggable" "$LOG/badging.txt"; then echo "ERROR: release APK is debuggable"; exit 1; fi

mkdir -p "$ROOT/verified-apk"
cp "$OUT" "$ROOT/verified-apk/AlTabloh-$VERSION.apk"
GITHUB_SHA="$(git rev-parse HEAD)" node scripts/release-manifest.cjs "$ROOT/verified-apk/AlTabloh-$VERSION.apk"
sha256sum "$ROOT/verified-apk/AlTabloh-$VERSION.apk" | tee "$LOG/apk-sha256.txt"
git rev-parse HEAD | tee "$LOG/source-commit.txt"

if [ -d "$HOME/storage/downloads" ]; then
 cp "$ROOT/verified-apk/AlTabloh-$VERSION.apk" "$HOME/storage/downloads/"
 echo "APK=$HOME/storage/downloads/AlTabloh-$VERSION.apk"
else
 echo "APK=$ROOT/verified-apk/AlTabloh-$VERSION.apk"
fi
echo "SUCCESS: AlTabloh $VERSION release APK verified"
