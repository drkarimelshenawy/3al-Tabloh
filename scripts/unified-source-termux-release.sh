#!/usr/bin/env bash
set -euo pipefail
# Run in a clean Termux directory with gh, Node 22, Java 21, Android SDK 36 and Python/Pillow installed.
repo='drkarimelshenawy/3al-Tabloh'
branch='feat/unified-source-foundation'
: "${EXPECTED_SIGNER_SHA256:?Set SHA-256 of the original installed APK signer}"
: "${ANDROID_KEYSTORE_PATH:?Set path to existing original keystore}"
: "${ANDROID_KEYSTORE_PASSWORD:?Missing existing keystore password}"
: "${ANDROID_KEY_PASSWORD:?Missing existing key password}"
: "${ANDROID_KEY_ALIAS:?Missing existing key alias}"
if [[ ! -d 3al-Tabloh/.git ]]; then gh repo clone "$repo" 3al-Tabloh; fi
cd 3al-Tabloh
git fetch origin "$branch"
git checkout "$branch"
git pull --ff-only origin "$branch"
test "$(node -p 'require("./package.json").version')" = '1.0.5.0'
npm install --no-audit --no-fund
npm run verify:bundle
npm run check
npm test
npm run build:android:web
node scripts/verify-native-bundle.cjs
npx cap add android
npx cap sync android
node scripts/inject-obd-wifi-native.cjs
python scripts/brand-android.py
node scripts/configure-android.cjs
node scripts/configure-android.cjs --check
(cd android && bash ./gradlew --no-daemon assembleDebug)
mkdir -p verified-apk
apksigner sign --ks "$ANDROID_KEYSTORE_PATH" --ks-key-alias "$ANDROID_KEY_ALIAS" --ks-pass env:ANDROID_KEYSTORE_PASSWORD --key-pass env:ANDROID_KEY_PASSWORD --out verified-apk/AlTabloh-1.0.5.0.apk android/app/build/outputs/apk/debug/app-debug.apk
bash scripts/verify-apk-signature.sh verified-apk/AlTabloh-1.0.5.0.apk
aapt dump badging verified-apk/AlTabloh-1.0.5.0.apk | grep -F "package: name='com.altabloh.app' versionCode='1000500' versionName='1.0.5.0'"
GITHUB_SHA="$(git rev-parse HEAD)" node scripts/release-manifest.cjs verified-apk/AlTabloh-1.0.5.0.apk
echo 'Verified APK: verified-apk/AlTabloh-1.0.5.0.apk'
echo 'Web bundle: dist/; evidence: release/'
