#!/usr/bin/env bash
set -euo pipefail

app=com.altabloh.mapbenchmark
activity=$app/.MapBenchmarkActivity
output="$(realpath -m "${1:?Output directory required}")"
mkdir -p "$output"
apk=$(find benchmarks/native-map/build/outputs/apk/debug -maxdepth 1 -name '*.apk' -print -quit)
adb install -r "$apk"
adb shell settings put system accelerometer_rotation 0
restore_network() {
    adb shell svc wifi enable >/dev/null 2>&1 || true
    adb shell svc data enable >/dev/null 2>&1 || true
}
trap restore_network EXIT

capture() {
    local state=$1 rotation=$2 night=$3 offline=$4
    echo "Running $state"
    adb logcat -c
    adb shell settings put system user_rotation "$rotation"
    adb shell am start -W -S -n "$activity" --ez night "$night" --ez offline "$offline" > "$output/$state-start.txt"
    local found=false
    for _ in {1..25}; do
        adb logcat -d -s TablohNativeMapBench:I '*:S' > "$output/$state-render.txt"
        if grep -q 'style_ready_ms=' "$output/$state-render.txt"; then found=true; break; fi
        if grep -q 'style_failed=' "$output/$state-render.txt"; then break; fi
        sleep 1
    done
    adb exec-out screencap -p > "$output/$state.png"
    cat "$output/$state-render.txt"
    if [[ "$found" != true ]]; then return 1; fi
    adb shell dumpsys gfxinfo "$app" reset >/dev/null
    adb shell input swipe 280 450 470 320 450
    adb shell input swipe 460 320 280 450 450
    adb shell dumpsys meminfo "$app" > "$output/$state-memory.txt"
    adb shell dumpsys gfxinfo "$app" framestats > "$output/$state-frames.txt"
    adb shell input keyevent KEYCODE_HOME
    adb logcat -d -s TablohNativeMapBench:I '*:S' > "$output/$state-render.txt"
}

# The offline pair isolates renderer behavior from DNS, tile and glyph availability.
adb shell svc wifi disable
adb shell svc data disable
capture cairo-local-portrait-day 0 false true
capture cairo-local-landscape-night 1 true true
restore_network
# svc returns before Android reconnects and validates its default network.
# Record a connectivity failure separately rather than mislabeling it as a render failure.
online_ready=false
for _ in {1..30}; do
    adb shell dumpsys connectivity | tr -d '\r' > "$output/emulator-network.txt"
    default_net=$(sed -nE 's/^[[:space:]]*Active default network: ([0-9]+)[[:space:]]*$/\1/p' "$output/emulator-network.txt" | head -n 1)
    if [[ -n "$default_net" ]] && awk -v id="$default_net" '
        index($0, "network{" id "}") && /(^|[^[:alnum:]_])VALIDATED([^[:alnum:]_]|$)/ { ready=1 }
        END { exit !ready }
    ' "$output/emulator-network.txt"; then
        online_ready=true
        echo "Emulator default network $default_net is validated"
        break
    fi
    sleep 2
done
if [[ "$online_ready" != true ]]; then
    echo "Online benchmark blocked: emulator did not restore a validated default network in 60s" >&2
    grep -m 8 -E 'Active default network|NetworkAgentInfo' "$output/emulator-network.txt" || true
    exit 1
fi
# Keep the bounded status snapshot as evidence without storing the full system dump.
grep -m 8 -E 'Active default network|NetworkAgentInfo' "$output/emulator-network.txt" > "$output/connectivity-summary.txt" || true
rm -f -- "$output/emulator-network.txt"
failure=0
capture cairo-online-portrait-day 0 false false || failure=1
capture cairo-online-landscape-night 1 true false || failure=1
exit "$failure"
