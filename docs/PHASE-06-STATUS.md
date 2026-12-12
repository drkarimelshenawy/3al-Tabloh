# Phase 06 — Media Center status

Status of the 58 sections of the phase 06 specification on this branch
(`feat/altabloh-pro-phase-06`), counted the same way as the phase 05 status:
**done** means working code with a test on this branch, **partial** means part of
the section is real and the rest is missing or only described, **missing** means
nothing was built, **n/a** means the section is an instruction rather than a
deliverable.

Summary: **27 done, 16 partial, 13 missing, 2 n/a (58 total).**

Every section that needs Android code (Media3 engine, MediaSessionService,
foreground service, media notification, USB, Bluetooth, FM radio, audio output
routing, hardware keys, device profiling, real-device tests) is missing here on
purpose: there is no Android build environment in this work, so those are written
as the contract in `docs/MEDIA-NATIVE-CONTRACT.md` and nothing is claimed to run.

| # | Section | Status | What is real on this branch |
| --- | --- | --- | --- |
| 01 | المهمة التنفيذية | n/a | Instruction section. |
| 02 | المصدر البرمجي المعتمد | done | The repo is the source of truth; the contract doc names the files. |
| 03 | إعادة دراسة MyCar Pro | missing | That codebase is not available here. |
| 04 | تدقيق منظومة الوسائط الحالية | done | Audit done and reported (about 15-20% covered before phase 06). |
| 05 | إنشاء البنية البرمجية الموحدة | done | One controller (`smart-media.js`) plus modules beside it, no second controller. |
| 06 | دراسة محركات تشغيل الوسائط | partial | Engine comparison in `docs/MEDIA-NATIVE-CONTRACT.md`, no engine shipped. |
| 07 | إنشاء مركز الوسائط | done | `cockpit/media-center.js` with sources, now playing, transport, queue, empty states. |
| 08 | إدارة مصادر الصوت | partial | Local source, app sessions and the default player; no USB, Bluetooth or radio. |
| 09 | اختيار المشغل الافتراضي | done | `defaultApp` in media settings, checked against the hidden apps list. |
| 10 | دعم تطبيقات الوسائط الخارجية | partial | Their session is read and reported; it is not controlled. |
| 11 | إدارة جلسات الوسائط | partial | Session read plus the plain statement that we only read it. |
| 12 | إدارة تعدد مصادر الصوت | partial | Priority and ducking for our own audio; no real mixing of other apps. |
| 13 | تطوير مشغل الموسيقى الداخلي | partial | The existing local player, no Media3. |
| 14 | تطوير مكتبة الملفات المحلية | done | `cockpit/media-library.js`. |
| 15 | تطوير مكتبة USB | missing | No USB access from the web layer. |
| 16 | تطوير Bluetooth Audio | missing | No A2DP surface from the web layer. |
| 17 | تطوير الراديو عبر الإنترنت | missing | No stream catalogue or licences. |
| 18 | دراسة دعم راديو FM | missing | Hardware tuner, not reachable here. |
| 19 | تطوير قوائم التشغيل | done | Playlists in the media library. |
| 20 | تطوير المفضلة وسجل التشغيل | done | Favourites and history in the media library. |
| 21 | تطوير واجهة Now Playing | done | Now playing panel in the Media Center. |
| 22 | تصميم كروت الوسائط | done | One card shape used by the center, Drive Mode, AutoHome and standby. |
| 23 | تحسين أزرار التحكم | done | Transport buttons with the driving lock deciding what is offered. |
| 24 | تطوير إدارة مستوى الصوت | done | `cockpit/media-levels.js`: four independent levels, wired to the local player, the navigation voice, the adhan player and the alert tone, all tested. |
| 25 | إنشاء Audio Focus Manager | done | `assets/media-focus-manager.js`. |
| 26 | تطوير Audio Ducking | done | Transient ducking with a configurable depth, our player only. |
| 27 | تطوير تكامل صوت الملاحة | partial | Guidance has its own level and priority slot; no navigation audio source. |
| 28 | تطوير تكامل الأذان | partial | `cockpit/media-streams.js` gives adhan its own player, level and music ducking. It plays a file the user chooses; nothing triggers it automatically at prayer time yet. |
| 29 | تطوير تنبيهات المركبة والصيانة | partial | The alert tone plays at the alerts level from the existing OBD alert flow (`smart-obd-alerts.js`). Other alert sources are not wired to it. |
| 30 | إنشاء نظام ترتيب الأولوية الصوتية | done | music < guidance < adhan < alerts, with the simulator. |
| 31 | تطوير استعادة جلسات التشغيل | done | `cockpit/media-session-restore.js`, fed by the session the controller publishes on change and on a 5s position step, tested. |
| 32 | تطوير التشغيل التلقائي | done | Autoplay only when it was playing and the session is fresh. |
| 33 | التعامل مع فقد الاتصال | done | `cockpit/media-fallback.js` says it and offers the next source from the list the controller publishes, tested including the empty case. |
| 34 | تطوير إدارة مخارج الصوت | missing | Output routing is native. |
| 35 | دراسة تطوير جودة الصوت | missing | Needs the native engine. |
| 36 | دعم أزرار التحكم الخارجية | missing | Hardware keys are native. |
| 37 | تطوير إشعارات الوسائط | missing | MediaSession notification is native; contract only. |
| 38 | دعم التشغيل في الخلفية | missing | Foreground service is native; contract only. |
| 39 | تطوير التكامل مع Drive Mode | done | `cockpit/media-drive.js` plus the existing dock; the driving lock reads the driving safety flag and the live speed feed, tested on both sides of the threshold. |
| 40 | تطوير التكامل مع AutoHome | done | The same card mounts into `.auto-stage` as `#media-transport-autohome`, in its own container, without moving the user's cards. |
| 41 | تطوير التكامل مع شاشة الانتظار | done | The same card mounts into `dialog.tabloh-standby .standby-widgets` as `#media-transport-standby`. |
| 42 | تحسين واجهات الوسائط البصرية | partial | Panels are styled and checked as screenshots; no album artwork. |
| 43 | إدارة صور الألبومات والأصول | partial | Track names and ids only, no artwork store. |
| 44 | تطوير إعدادات الوسائط | done | `cockpit/media-settings.js`. |
| 45 | تطوير إدارة الصلاحيات | partial | Settings explain what is read; no runtime permission flow. |
| 46 | الخصوصية وإدارة البيانات | done | `cockpit/media-privacy.js`: what is stored, export as a real downloaded JSON file, delete, statements. |
| 47 | إنشاء مركز تشخيص الوسائط | done | Media diagnostics panel. |
| 48 | تحسين الأداء واستهلاك الموارد | done | `cockpit/media-visibility.js` plus the test that proves the poll stops. |
| 49 | تقليل التشتيت أثناء القيادة | done | The driving lock keeps the transport to play/pause/next while moving. |
| 50 | ترحيل الإعدادات السابقة | done | Migration keeps reading `3al-tabloh:smart-media:v1`. |
| 51 | إنشاء بيئة اختبار الصوت والوسائط | partial | The priority simulator; no real audio harness. |
| 52 | الاختبارات الإلزامية | partial | Unit tests for every media module; no device tests. |
| 53 | الاختبارات على أجهزة حقيقية | missing | No device in this work. |
| 54 | المعاينات البصرية المطلوبة | partial | Headless screenshots of the panels at 2x, not every state. |
| 55 | قياسات الأداء | missing | Needs a device profile. |
| 56 | معايير قبول المرحلة | missing | Cannot be met without the native engine. |
| 57 | ضوابط التنفيذ | n/a | Instruction section. |
| 58 | المخرجات النهائية المطلوبة | partial | Code and the contract doc; no APK. |

## What is wired and tested, as of this branch

| Gap | State | Proof |
| --- | --- | --- |
| Session event from the controller | wired | `sessionEvent`/`sourcesEvent` exported and tested with synthetic sessions; the page publishes from the refresh path. |
| Fallback offer list | wired | The panel fills from `tabloh-media-sources`; tests cover a real list, a single candidate and an empty one. |
| Levels reaching our audio | wired | Music, guidance, adhan and alerts each reach their own path: `bindPlayers` for the media element, `voiceVolume` for the navigation utterance, `media-streams.js` for the adhan player and the alert tone. All tested. |
| Cards on AutoHome and standby layouts | wired | `media-drive.js` mounts the same card into `.auto-stage` and the standby widgets, each in its own container, and the driving lock applies on all three. Tested, and checked as a screenshot. |
| Real file export | wired | The export button builds a Blob and downloads a dated JSON file, with a fallback message where download is unsupported. Tested. |
