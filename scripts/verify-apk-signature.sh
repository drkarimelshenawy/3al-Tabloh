#!/usr/bin/env bash
set -euo pipefail
: "${EXPECTED_SIGNER_SHA256:?Original installed APK signer SHA-256 required}"
apk=${1:?APK path required}
expected=$(printf '%s' "$EXPECTED_SIGNER_SHA256" | tr -d ':[:space:]' | tr '[:upper:]' '[:lower:]')
[[ $expected =~ ^[0-9a-f]{64}$ ]] || { echo 'Invalid expected signer digest' >&2; exit 1; }
output=$("${APKSIGNER:-apksigner}" verify --print-certs "$apk")
# Android SDK and Termux use different certificate labels. Deduplicate only identical digests.
actual=$(printf '%s\n' "$output" | tr -d '\r' | sed -nE 's/^(Signer #[0-9]+|V[0-9]+(\.[0-9]+)* Signer):? certificate SHA-256 digest:[[:space:]]*([[:xdigit:]:]+)[[:space:]]*$/\3/p' | tr -d ':' | tr '[:upper:]' '[:lower:]' | sort -u)
[[ "$actual" == "$expected" ]] || { echo 'APK signer mismatch or unreadable certificate: update not approved' >&2; exit 1; }
echo 'PASS: APK signature verified against expected original certificate'
