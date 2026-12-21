# Drive Native crash repair / independent QA
Base: 7017af2f801c3b6862dbfa471e74971b4b469630.
Stable 1.2.4: 968fb1e757708453709c29c9305fb57b3875cbdb.
Diagnostic branch: 4ff31247eaf378e54dfb4290c909d741a9a7f286.
Both the base and diagnostic branch have a cyclic offline catalog reply: allState attaches
packages to its first row, and packages already contains that same row. The stable
version built its top-level row separately. Drive calls info during navigation startup;
Capacitor's reflective plugin invocation wraps StackOverflowError during Android JSON
serialization in InvocationTargetException. The regression Java test reproduces the old
cycle with Android JSON and checks the fixed non-cyclic JSON and field compatibility.
The device's actual full underlying cause still needs confirmation; no Android emulator
or physical device was used to establish it.

Normal generation restores the local-only crash recorder from the diagnostic branch.
For separate debug QA, after all ordinary generation and checks:
  node scripts/configure-drive-native-qa.cjs
  cd android && gradle :app:assembleDebug
Application ID com.altabloh.app.driveqa, original Java namespace, separate app storage,
provider authority, QA launcher title and shortcut package. Do not use QA for production
Firebase authentication, cloud/push or updater. Native launcher alias opens foundation
without the old Drive WebView; Widgets opens the actual Native dashboard read-only
without live parked telemetry. Editing remains guarded; live integration uses original
Drive settings > appearance > Native preview. Diagnostics copies the local cause chain.
No new services; no map/theme migration; no AutoHome or AutoSmart source changes.
