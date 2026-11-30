# 3al-Tabloh Drive Mode — Theme Bible v1.0
_Original Design System • 29 November 2026 • Product 1.0.5.0 branch feat/3al-tabloh-drive-launcher-20261129_

## Principle
3al-Tabloh Drive Mode is the in-app dashboard and 3al-Tabloh AutoHome is the optional Android HOME launcher inside the **same** `com.altabloh.app` app. Keep Garage/maintenance/trips/OBD source of truth unchanged. The premium visual system layers onto the **existing** `cockpit/` UI and 6 legacy themes/layouts. Do not migrate or erase old preferences. New palettes and scenes remain opt-in.

All 8 styles below are *original CSS tokens and compositions*, not copied MoCar screens, copyrighted artwork, fonts, or code. Dark/light palettes use accessible text contrast and semantic danger hues independent of decorative accents. Never render fictitious speed, RPM, GPS or OBD values as readings.

## Eight original visual identities
| ID | Arabic / English name | Accent | Canvas | Tile | Design signature |
| --- | --- | --- | --- | --- | --- |
| sovereign | السيادة / Sovereign Navy | `#D9AC64` | `#06172B` | `#122C44` | Navy and restrained brass; restrained dashboard borders; executive luxury |
| carbon | كاربون RS / Carbon RS | `#FF675A` | `#0C1118` | `#1A222D` | Motorsports scarlet, acute corners, carbon-like lined accents |
| pearl | لؤلؤ / Pearl Day | `#126FA0` | `#F4F7FB` | `#FFFFFF` | Airy, sun-readable, soft blue shadows, dark ink |
| aurora | أورورا / Aurora EV | `#79D8FF` | `#09142E` | `#172A50` | Violet-cyan layered aurora, soft glass gradients |
| heritage | التراث / Heritage Analog | `#E6BA7A` | `#201914` | `#352A24` | Analog gauges, warm leather/champagne, typography restraint |
| rally | رالي / Desert Rally | `#FFA753` | `#211D17` | `#363128` | Warm dusk, clear stripes, rugged practical cards |
| oled | أُوليد / Pure OLED | `#60D8AF` | `#000000` | `#090C0E` | True black, minimal bloom, efficient night operation |
| nebula | نيبولا / Nebula Glass | `#BB9BFF` | `#0D1029` | `#242349` | Iridescent glass, electric lavender, translucent light edges |

## Eight spatial scenes
| ID | AR / EN | Primary geometry | Driver priority |
| --- | --- | --- | --- |
| horizon | الأفق / Horizon | Three-column center dial | Equally weighted driving dashboard |
| navigator | الملاح / Navigator | Wide shortcuts and navigation priority | Navigation and external Maps handoff |
| pilot | الطيّار / Pilot | Giant instrument focus, secondary clock + links | RPM/OBD when genuinely available |
| city | المدينة / City | Compact dense dashboard and easy access tiles | Quick local trips |
| heritage | الكلاسيكي / Heritage | Twin panel, vintage bezel, link strip | Simplified analog appearance |
| minimal | الهادئ / Minimal | Massive essentials, low visual noise | Reduce distraction |
| portrait | العمودي / Portrait | Centered vertical stack | Narrow portrait head units |
| ultrawide | العريض / Ultra-wide | 21:9 spatial spread and flatter dock | Wide head units |

The scene changes actual CSS geometry for `.cockpit-grid`, `.hero-tile`, `.links-tile` and `.drive-hub-actions`, not only text or accent. Screens below ~850 CSS pixels adapt to 2 columns; below ~600 px to one. Scene selection is safe and available when parked.

## Drive Studio interaction contract
1. Available within existing Cockpit (Web preview + native APK); never forces Android HOME.
2. Show a miniature **CSS-only, nontelemetric** visual preview for each palette and scene; all interaction is keyboard/touch accessible and bilingual.
3. Save ONLY `3al-tabloh:drive:design:v1` in localStorage. This is device-local UI preference and contains no vehicle identifiers or trip history. If storage fails, the selected style still applies in memory and the UI explicitly reports persistence failure.
4. Missing/invalid saved design means `original` — preserve the existing 6+6 Cockpit choices. Reset drops only new Drive Studio preferences, **not** Garage, existing cockpit settings, OBD or other user data.
5. Use `document.body.dataset.driveSkin` and `document.body.dataset.driveScene` to apply CSS. Do not run arbitrary CSS from storage.
6. Respect `prefers-reduced-motion`; no flashing gradients, forced orientation, perpetual animations or audio. Focus rings and control size at least 44–48px. All effects decorative only.
7. The browser Web version can preview styling; native HOME and the real device apps drawer are Android-only.

## Functional boundaries
- The existing GPS/OBD widgets show a dash or real values only; CSS themes must not invent data.
- App drawer uses Android-visible launchable apps only, user-triggered launch. Avoid privileged grants or `QUERY_ALL_PACKAGES`.
- Navigation is a user-initiated handoff, not a locally rendered embedded real-time map.
- Parked/Driving determination is not proven by absence of GPS movement. Do not automatically unblock distracting controls based solely on GPS.
- Do not copy or bundle font files from MoCar.
- No production release or direct upgrade until both Web+Android regression and head-unit HOME selection/recovery pass.

## Termux staging
Run the accompanying `scripts/drive-termux-qa.sh` for QA-only (clean branch, Node tests, Android assembly where installed). Never sign/release on the design branch using a replaced certificate. Keep PR #52 draft until tests are green; no store upload or production Hosting deploy from this design phase.

## Acceptance checklist
- [ ] 8 palette previews, 8 spatial previews and reset option displayed in AR/EN.
- [ ] Selection affects CSS, persists across reload, recovers from invalid storage.
- [ ] Legacy six layout + six palette preferences survive untouched.
- [ ] Display works in landscape 1024×600 / 1280×720, portrait 480×800 and very wide screens.
- [ ] Offline assets included in SW and Android bundle; cache revision incremented.
- [ ] HOME picker selection/recovery tested on a compatible Android device.
- [ ] No reading is invented, no personal data synced or removed.
- [ ] CI + real device gates passed before any signed APK release.
