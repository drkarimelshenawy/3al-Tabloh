#!/usr/bin/env bash
set -euo pipefail
: "${EXPECTED_SIGNER_SHA256:?Original installed APK signer SHA-256 required}"
apk=${1:?APK path required}
expected=$(printf '%s' "$EXPECTED_SIGNER_SHA256" | tr -d ':[:space:]' | tr '[:upper:]' '[:lower:]')
[[ $expected =~ ^[0-9a-f]{64}$ ]] || { echo 'Invalid expected signer digest' >&2; exit 1; }
output=$(apksigner verify --print-certs "$apk")
actual=$(printf '%s\n' "$output" | sed -n 's/^Signer #[0-9]* certificate SHA-256 digest: //p' | tr '[:upper:]' '[:lower:]')
[[ "$actual" == "$expected" ]] || { echo 'APK signer mismatch: update not approved' >&2; exit 1; }
echo 'PASS: APK signature verified against expected original certificate'
