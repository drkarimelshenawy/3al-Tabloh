# 3al-Tabloh — Smart Auto Media V2 (Functional QA)

Branch: `feat/3al-tabloh-drive-launcher-20261129` • Draft PR #52 • November 30, 2026

## User-reported regression and actual fixes

- External HONOR "Music Player" metadata can be displayed while playback buttons do nothing. Metadata is **not** proof that a remote session accepts Play or has a resumable queue.
- Former default-app chooser used Android's generic `listApps()`, so unrelated apps appeared.
- `Files only` already played local audio reliably. It remains a separate, unchanged playback path.

### Implemented
1. `TablohDrivePlugin.listMediaApps()` now discovers **music candidates only** from exported `MediaBrowserService`, the `APP_MUSIC` category, Android media-search capabilities, active sessions (when authorized), and a conservative HONOR/Huawei/major music app fallback list. It does **not** filter by generic `ACTION_VIEW audio/*`, which includes document viewers.
2. `TablohDrivePlugin.resumeMedia()` is **invoked by the user's Play click only**. It attempts a paused active session, then an exported `MediaBrowser` connection if present, then opens the selected app without pretending that playback began. The native response distinguishes `already-playing`, `play-requested`, `opened`.
3. Remote Play/Pause supports either separate actions or `ACTION_PLAY_PAUSE` using `MediaController.dispatchMediaButtonEvent`.
4. The UI chooser uses `listMediaApps()`, labels media-library and launch-only candidates, explains optional notification access, persists the default and source policy, and allows native Play to resume/open a selected app when metadata exists but its session has no Play capability.
5. Three policies are preserved: Smart Auto picks the currently playing external session, then the saved default; Fixed picks only the saved default; Local uses the original in-app audio player. Both Drive and AutoHome use the same shared source controller.
6. Android 11+ package visibility is scoped to launcher, music-intent and media-browser queries. No `QUERY_ALL_PACKAGES`, `MEDIA_CONTENT_CONTROL` or automated notification-access grants.

## Limitations — do not overclaim

Android OEM Music Player may not expose a browser service or a resumable MediaSession. Even when the title is visible, starting its queue externally may be impossible. In that case, the explicit user gesture **opens the app**, where a track must be started manually; the user may then return to the cockpit for remote controls if the app advertises them. The native `play-requested` result is **not** verified playback.

The optional notification-listener permission is broad; it is granted in Android Settings by the user and the listener implementation intentionally does not receive/read notification payloads or upload metadata.

## QA on the actual HONOR phone

Build the side-by-side QA APK from the latest branch using `bash scripts/drive-termux-qa.sh` with `EXPECTED_COMMIT` set to the verified current head. Do not overwrite the production app or merge PR #52.

1. Confirm Local mode still plays, pauses and seeks a selected audio file.
2. Open the media source picker and verify **only music players** appear. The native app drawer still lists general apps independently.
3. Select Music Player and Fixed mode. With the player not running, tap Play: expect a supported resume, **or** that Music Player opens and the cockpit clearly explains manual start is needed.
4. Start a real track inside Music Player; return to Drive. Verify the actual title and controls; test Play/Pause, Next, Previous, and Seek **only where supported**.
5. Enable media access from Android Settings using the in-app opt-in button; test Smart Auto with Music Player and a second app if available. Test switching sessions, device lock/unlock, rotation, HOME/return.
6. Repeat in AutoHome; verify both modes share the selected default/source policy.
7. Revoke notification access and verify the UI degrades clearly, does not crash, and Local mode still works.
8. Confirm unrelated document/office viewers are not shown as music candidates.

### Evidence

Focused source-level test suite: `tests/smart-media-v2.test.cjs`. A developer-side in-memory Node-like test harness also checked the prior automotive contract tests. **No Android SDK build or HONOR device verification was available to the assistant**. Final acceptance requires running Termux QA and device playback tests.
