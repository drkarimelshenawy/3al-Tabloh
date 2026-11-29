# 1.0.4.5 review batch
Baseline b4f2295841908209c436518dfd17b1718885fa19. Six user review requirements: standalone appearance, one-line smart maintenance, tool relocation, notification branding, compact garage cards, dark-mode harmony.
- No DB schema changes, no release key changes, no main merge.
- View is read-only navigation, activation is an explicit separate action. OBD remains accessible from tools.
- Local notifications: white car/gauge motif adapted for Android status bar; colored official splash logo as large icon; four categories; existing WorkManager summary channel preserved; scoped tap routes. Firebase defaults do not guarantee a rich large icon on every OS.
- AppCore web foreground notifications use existing app icon. Background FCM notification payload rendering and OS channel choices are not fully controllable by the client.
- Native compile, full Node suite, signed APK and actual-device visual QA remain Termux/device verification.
