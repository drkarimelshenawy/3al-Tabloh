#!/usr/bin/env bash
# Read-only capture for a test device via the official Android debug bridge.
# Run in one scenario window; no device data, storage, or measurement resets.
set -euo pipefail
output=${1:?usage: navigation-device-snapshot.sh OUTPUT_DIRECTORY}
package=com.altabloh.app
command -v adb >/dev/null
test "$(adb get-state)" = device
umask 077
mkdir -p "$output"
adb shell dumpsys package "$package" | grep -E '^[[:space:]]+version(Code|Name)=' > "$output/version.txt"
adb shell dumpsys meminfo "$package" > "$output/meminfo.txt"
adb shell dumpsys gfxinfo "$package" framestats > "$output/window-frames.txt"
adb shell dumpsys cpuinfo | grep -F "$package" > "$output/process-cpu.txt" || :
printf 'Saved version, memory, app-window frame timings and process CPU. MapLibre GPU FPS requires a native trace.\n'
