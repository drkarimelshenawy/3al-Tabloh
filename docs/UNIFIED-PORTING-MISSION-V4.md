# ع التابلوه — مهمة الدمج الكاملة (تابلوه + MoCar) | V4
تاريخ أول توحيد: 22 نوفمبر 2026. هذا سجل عمل حي، **ليس شهادة اكتمال**.

## الهدف
نقل ودمج المزايا المفيدة والمسموح بنقلها من «تابلوه» Android القديم وMoCar V40.43 داخل «ع التابلوه» Android-first، مع الحفاظ على مصدر Web/PWA مشترك، وتجميع كل أداة في واجهة مفهومة وقابلة للوصول بالعربية والإنجليزية. لا تُحسب المعاينة البصرية وظيفة منقولة. كل ميزة لها مصدر، مكان واجهة، كود قابل للتشغيل، اختبارات آلية، وحالة اختبار جهاز عند الحاجة.

## قواعد لازمة
- العمل في فروع التطوير فقط؛ لا دمج في main أو نشر إنتاجي قبل مراجعة وQA، ولا تدمير بيانات IndexedDB v6 أو صيانة المستخدم.
- سجل الحفر/المطبات اليدوي و«دفتر الطريق» القديم **ملغيان نهائيًا**؛ لا تُعاد واجهة أو مخازن أو بيانات لهما.
- بيانات الصيانة من المصدر المعتمد فقط وفق سيارة/سنة/جيل/محرك/فتيس/سوق/نسخة الدليل؛ غير الموثق «تقديري/مرشح» لا «مصنعي معتمد».
- لا يُعاد استخدام أسرار MoCar أو كود DEX/الأصول غير المرخصة، ولا إرسال بيانات عن بُعد أو أوامر كتابة/مسح ECU دون مراجعة أمنية وموافقة مستقلة.
- التفريق الصريح بين Android head-unit Launcher وAndroid Auto/CarPlay وPWA.
- اختبار Node/Chromium/APK build لا يساوي اختبار داخل سيارة/وحدة Android فعلية.

## قاعدة التكامل V4
- قاعدة التكامل: `feat/v4-mocar-obd-wifi-native-20261122` عند `e5e8c16d6fa849e67cd3b0f4db453744f8483b3c`، بعد دمج PR #31.
- كود النقل الإضافي: `feat/v4-mocar-obd-all-transport-20261122` عند `54c2f674df5fdc19c825462523bb17ad218c5459` (PR #32).
- دمج النسخ يتجنب استبدال `package.json` و`sw.js` نسخًا عمياء: تم الإبقاء على فحص وتخزين `assets/egypt-vehicle-bridge.js` وإضافة `cockpit/obd-transports.js/css`، وتحديث الكاش إلى r8.
- تشمل الحزمة التجريبية Wi-Fi TCP وBluetooth Classic SPP وBLE UART وUSB OTG؛ الكود **للقراءة فقط** وللاختبار، لا يوجد إثبات جهاز حقيقي أو قراءة DTC.
- اختبارات إضافية: `tests/v4-unified-integration.test.cjs`. تحقق من CI قبل اعتماد الدمج.

## سجل التغطية التنفيذي الأولي
الحالات: `ACCEPTED` بعد واجهة/وظيفة/اختبارات مناسبة؛ `CODE_COMPLETE_NEEDS_DEVICE_QA` عند غياب اختبار ميداني؛ `PARTIAL` عند تغطية ناقصة؛ `BLOCKED_BY_EVIDENCE` عند غياب رخصة/مصدر؛ `NOT_STARTED` عند عدم وجود وظيفة. هذه القائمة **على مستوى الوحدات**؛ لا تدعي فحصًا فرديًا لكل خيار من MoCar، ويجب فتح جرد فرعي لكل خيار عند توفر أرشيفاته كاملة.

| ID | المصدر | الوحدة | حالة بداية المهمة | مكان الواجهة / ما تبقى |
|---|---|---|---|---|
| T01 | تابلوه | مرآب السيارات، العداد، التفاصيل | PARTIAL | الرئيسية > سياراتي؛ QA حقول وسنوات/أجيال وفئات |
| T02 | تابلوه | 88 ماركة/1713 سجل موديل | PARTIAL | إضافة سيارة؛ تدقيق الجيل/السنة/المحرك |
| T03 | تابلوه/المشروع | 300 موديل مصر، 55 ماركة | PARTIAL | اختيار السيارة/ملفها/دليل مصر؛ لا اعتماد لكل الفئات |
| T04 | تابلوه | الصيانة التقديرية الاختيارية | PARTIAL | سيارة > الصيانة؛ تفعيل/تعطيل وحالة واضحة؛ QA |
| T05 | تابلوه | الصيانة الرسمية والكتالوجات | BLOCKED_BY_EVIDENCE | مصدر OEM مطابق؛ 0 جدول معتمد من مجموعة الـ300 |
| T06 | تابلوه | الوقود والاستهلاك | CODE_COMPLETE_NEEDS_DEVICE_QA | سيارة > الوقود، تاريخ ومقاييس |
| T07 | تابلوه | النفقات والوثائق والتجديد | CODE_COMPLETE_NEEDS_DEVICE_QA | سيارة > المصاريف/الملفات |
| T08 | تابلوه | 9533 كود OBD عام | PARTIAL | التشخيص > دليل الأكواد؛ مرجعي لا تشخيص تلقائي |
| T09 | تابلوه | 4142 كود خاص بالشركات | BLOCKED_BY_EVIDENCE | مخفية حتى مصدر/ECU/جيل/سنة/ترخيص مطابق |
| T10 | تابلوه | رحلات يدوية | CODE_COMPLETE_NEEDS_DEVICE_QA | رحلات؛ تحفظ كل سيارة مستقلة |
| T11 | تابلوه | رحلات تلقائية/CarPresence/Bluetooth/Motion | NOT_STARTED | رحلة ذكية اختيارية مع صلاحيات/بطارية/منع التكرار |
| T12 | تابلوه | انتقال مشفر بين جهازين | PARTIAL | النسخ/النقل؛ ملف مشفر متاح، اختبار هاتفين ضروري |
| T13 | تابلوه | نسخة محلية وGoogle Drive | PARTIAL | إعدادات > نسخ احتياطي؛ استيراد/مهاجرة وتجربة جهاز |
| T14 | تابلوه | الطوارئ و62 جهة قطر | BLOCKED_BY_EVIDENCE | الطوارئ، إظهار رقم موثق فقط |
| T15 | تابلوه | تقارير CSV/PDF/RTL | PARTIAL | التقارير؛ اختبار نظام الملفات والطباعة على Android |
| M01 | MoCar | 6 تخطيطات لوحة قيادة + الألوان | PARTIAL | لوحة القيادة؛ أنماط حقيقية لكن ليس Launcher |
| M02 | MoCar | 6 معاينات ثيمات مرجعية | PARTIAL | لوحة القيادة > تخصيص؛ ليست 6 واجهات كاملة |
| M03 | MoCar | الساعة والاختصارات الداخلية | CODE_COMPLETE_NEEDS_DEVICE_QA | لوحة القيادة > اختصارات |
| M04 | MoCar | Wi-Fi ELM327 Read-only | CODE_COMPLETE_NEEDS_DEVICE_QA | لوحة القيادة > OBD؛ لا تجربة محول |
| M05 | MoCar | Classic/BLE/USB Read-only | CODE_COMPLETE_NEEDS_DEVICE_QA | لوحة القيادة > OBD؛ PR #32 ومراجعة وصلاحيات |
| M06 | MoCar | عدادات متصلة + GPS فعلي | PARTIAL | لوحة القيادة؛ لا عرض قراءة ملفقة |
| M07 | MoCar | Launcher لشاشة Android | NOT_STARTED | وحدة Home اختيارية، اختبار OEM head-unit |
| M08 | MoCar | الموسيقى والوسائط والصوت | NOT_STARTED | لوحة القيادة > وسائط، MediaSession وصلاحيات |
| M09 | MoCar | الاتصال/المكالمات | NOT_STARTED | لوحة القيادة > هاتف، صلاحيات ملائمة |
| M10 | MoCar | ملاحة وخرائط وطقس | NOT_STARTED | لوحة القيادة > رحلة وملاحة، مصادر وموافقات |
| M11 | MoCar | راديو وخدمات مساندة | NOT_STARTED | لوحة القيادة > خدمات؛ بيانات وأجهزة داعمة |
| M12 | MoCar | نظام/تحديثات/سيرفر | PARTIAL | الإعدادات؛ لا استيراد لسيرفر أو بيانات سرية |
| V01 | ع التابلوه Android | إشعارات النظام والدخول والملفات | PARTIAL | الإعدادات؛ Native notifications/login/file picker |
| V02 | ع التابلوه Android | APK توقيع ثابت وتحديث دون فقد | CODE_COMPLETE_NEEDS_DEVICE_QA | اختبار release signing وmigration فعلي |
| V03 | جميع المصادر | RTL/LTR، 320/390 وشاشة السيارة | PARTIAL | UI واختبارات أفقية، ملاءمة الاستخدام أثناء الوقوف |

## توجيه تنظيم الواجهة
- الرئيسية: سيارتي/آخر حالة/الصيانة القادمة/الرحلات/التشخيص/الطوارئ، بدون تكرار زر غير نشط.
- ملف السيارة: الهوية والعداد، الصيانة، الوقود، المصروفات، الوثائق، التقارير؛ مصدر الصيانة وحالة الثقة واضحان.
- شاشة السيارة (Cockpit): عدادات + اتصال OBD + الملاحة + الوسائط + اختيار الثيمات؛ لا تخلط معاينة ثيم مع بيانات قيادة حقيقية.
- الأدوات: دليل الأكواد، دليل مصر، الطوارئ والمراجع الرسمية؛ إظهار مصدر/سنة/حالة موثوقية.
- الإعدادات: الحساب والنسخ والنقل والمظهر والإشعارات وسلوك الواجهة؛ خيارات غير المدعوم مخفية أو موصوفة كتجريبية.

## إغلاق العمل
في كل دفعة سجّل: الدليل من المصدر، أسماء المسارات والـUI، الاختبارات الفعلية، branch/commit/PR/CI، بند مكتمل أو محجوب وسبب واضح. راجع كل فروع التطوير ولا تدمج دفعة بحثية بها «سجل الحفر» القديم. لا يمكن إعلان «كل شيء منقول» حتى المطابقة الفردية لأرشيفي المصدرين، التنفيذ الحقيقي لكل خيار مناسب، والتجارب المطلوبة للعتاد. تابع تنفيذ البنود المتاحة بدل الانتظار غير الضروري.

## دفعة M10 — فتح الملاحة الخارجية من لوحة القيادة (22 نوفمبر 2026)
- **فرع التنفيذ:** `feat/v4-cockpit-navigation-20261122` قائم على دمج V4 الموحد، دون لمس `main`.
- أُضيفت لوحة «الملاحة والاتجاهات» مرئية داخل `cockpit/index.html`: إدخال وجهة، اختيار قيادة/مشاة/مواصلات، ثم رابط اتجاهات فعلي إلى Google Maps بعد فعل المستخدم فقط.
- مُنشئ الروابط في `cockpit/navigation.js` يرفض الوجهة الفارغة والطويلة ورموز التحكم، ويشفّرها بوساطة `URLSearchParams`، ولا يقرأ GPS ولا يخزن تاريخ الوجهات ولا يرسل طلبًا عند الكتابة. تم تضمينه في PWA offline وAndroid WebView packaging مع اختبارات Node.
- **الحالة:** `PARTIAL` لوحدة MoCar M10؛ يوجد تكامل اتجاهات خارجي حقيقي، لا خرائط مدمجة أو بيانات حركة/طقس مباشرة أو ملاحة خلفية. استخدام الخرائط يحتاج إنترنت وصلاحيات يمنحها المستخدم لتطبيق الخرائط حسب اختياره؛ فتح الرابط من Android WebView يحتاج اختبار جهاز فعلي.
- لا توجد بيانات سرعة زائفة، ولا صلاحيات موقع جديدة، ولا تغييرات لقاعدة IndexedDB أو سجل الرحلات أو الصيانة.

## دورة تدقيق الملاحة والتكامل — 22 نوفمبر 2026
- إصلاح M10: إعادة التحقق من الوجهة عند النقر حتى لا يُفتح رابط قديم بعد autofill أو تعديل برمجي لا يطلق input. الملفات: cockpit/navigation.js وtests/cockpit-navigation.test.cjs.
- اختبار الانحدار مضاف، لكن CI لآخر HEAD غير مؤكد؛ اختبار Android WebView وهاتف فعلي غير منفذ. M10 يظل PARTIAL.
- مقارنة PR #33 بقاعدة V4 الموحدة: diverged، 11 commits ahead و3 behind. تتداخل assets/app.js وsrc/app/*.part وpackage.json وsw.js؛ يجب نقل إصلاحات /tools من ملفات المصدر فقط والتحقق من Egypt bridge، دون دمج أعمى.
- لم تتغير IndexedDB v6 أو بيانات المستخدمين أو الصيانة أو أوامر ECU.

## فحص CI وإصلاح M10 — 22 نوفمبر 2026
- GitHub Actions Web run `44980446088` على SHA `4aba4755` فشل في الاختبار 16/147؛ 135 نجح و11 متجاوزًا. `verify:bundle` و`check` نجحا، وفشل `npm test` لأن رابط الوجهة الصالحة المتغيرة لم يُحدّث قبل النقر.
- عُدّل `cockpit/navigation.js` ليعيد إنشاء الرابط من قيمة الإدخال الحالية عند كل نقرة، ويمنع النقر غير الصالح، ويضبط `href` للوجهة الجديدة. Commit الإصلاح `c9574cdea6d8db974a2228a763935762d050d405`؛ نتيجة CI على هذا الإصلاح غير مؤكدة وقت التوثيق.
- PR #33 ما زال منفصلًا؛ مقارنة أحدث فرع M10 معه أظهرت تفرعًا (11 ahead/11 behind). لا دمج تلقائي قبل فحص التعارضات والحفاظ على Egypt bridge وOBD الأربعة.
- M10 `PARTIAL` إلى حين CI جديد واختبار فتح التطبيق الخارجي على Android حقيقي؛ لا تغييرات في IndexedDB v6 أو الإنتاج.

## مراجعة 22 نوفمبر 2026 — ملاحة M10 وتكامل PR #33
- GitHub Web CI على `d696b43` ناجح: run `44985021496`، لكنه لا يثبت تشغيل Android أو فتح خرائط من WebView.
- إصلاح إضافي في `cockpit/navigation.js` واختبار `tests/cockpit-navigation.test.cjs`: رفض Unicode U+2028/U+2029 داخل وجهة الاتجاهات الخارجية، بجانب علامات الاتجاه غير المرئية. آخر commit للاختبار `d58aacfa84862df71334924b23fa6df9ec5f85c7`، ويحتاج CI مستقلًا.
- مقارنة `feat/v4-cockpit-navigation-20261122` مع `fix/v4-mocar-feature-discovery-mobile-ux-20261122`: diverged، فرع PR #33 متقدم 11 ومتأخر 13 commit قبل هذه الدفعة؛ لا تنسخ `assets/app.js` ولا `sw.js` ولا `package.json` بصورة عمياء. النقل التالي: ملفات `src/app/*.part` وCSS لإظهار `#/tools` ثم `npm run verify:bundle` و`npm run check` و`npm test` و`npm run build:pages` و`npm run build:android:web` وبناء Android.
- M10 = PARTIAL، M04/M05 = CODE_COMPLETE_NEEDS_DEVICE_QA؛ لا اعتماد فعلي لمحولات OBD أو ملاحة WebView، ولا تغيير IndexedDB v6 أو main أو الإنتاج أو استعادة وحدة الحفر الملغاة.

## دفعة M10 — نسخ رابط الاتجاهات عند الطلب (22 نوفمبر 2026)
- تأكد نجاح Web CI على SHA `7f6d3bef94cd5160002725508f2b096119ad732b` في run `44989329652`؛ لا يعني ذلك اختبار Android حقيقي.
- أضيف زر نسخ اتجاهات داخل `cockpit/index.html` وربط فعلي في `cockpit/navigation.js`: لا يتاح إلا بعد وجهة صالحة، ويعيد التحقق وقت النقر، ويستخدم Clipboard API بفعل المستخدم فقط مع رسائل نجاح/تعذر بالعربية والإنجليزية؛ لا نقل شبكي تلقائي ولا حفظ للوجهة.
- اختبار انحداري في `tests/cockpit-navigation.test.cjs`. يلزم تأكيد CI على HEAD الناتج وتجربة Clipboard/فتح الخرائط داخل Android WebView، وتبقى M10 `PARTIAL`.
- PR #33 ما زال منفصلًا عند المقارنة (11 ahead / 16 behind من فرع الملاحة قبل هذه الدفعة)؛ لا دمج أعمى أو استبدال ملفات Egypt bridge/OBD. لم تتغير IndexedDB v6 أو `main`.

## دفعة أمان M10 — 22 نوفمبر 2026
- نجاح Web CI على `a7723e2ee28ebdd8a871b969d7fcd2b0f2c0b190`: run `44993209908`؛ هذا لا يغطي الـHEAD الأحدث أو Android.
- إصلاح `cockpit/navigation.js`: بعد انتهاء نسخ الرابط غير المتزامن، يُعاد التحقق من الوجهة الحالية قبل عرض رسالة نجاح أو فشل؛ يمنع ظهور تأكيد لوجهة قديمة بعد تغيير الإدخال. اختبار انحداري إضافي في `tests/cockpit-navigation.test.cjs`، commits `fdea5ff` و`fee8b1d`.
- فحص PR #33: تعديل `src/app/03-access-and-vehicles.part` يتضمن رابطًا ظاهرًا لـ `#/tools`، لكن نقله يحتاج توليد bundle مطابق ومراجعة باقي تغييرات UI؛ لم يُدمج ولم يُعلن اكتماله.
- M10 تبقى PARTIAL حتى نجاح CI للـHEAD الحالي واختبار WebView على جهاز؛ لم يتغير IndexedDB v6 أو الإنتاج أو أوامر ECU.


## مراجعة M10 — 22 نوفمبر 2026 (منع النسخ المتكرر)
- Web CI للـHEAD السابق `ab117941a6965d59dab2aca79a808bb44786829b` نجح: run `44997736907`. لا يُثبت ذلك تشغيل Android فعليًا.
- إصلاح وظيفي في `cockpit/navigation.js`: يمنع بدء عمليات Clipboard متزامنة عند الضغط المتكرر، ويعطّل زر النسخ أثناء العملية ثم يعيد حالته بحسب صلاحية الوجهة، مع الحفاظ على رسالة النتيجة. اختبار انحداري في `tests/cockpit-navigation.test.cjs`؛ آخر commit برمجي/اختباري `537c40efae7769748e0fb45daefedf4387079bce`. CI الجديد غير مؤكد بعد.
- مقارنة PR #33 مع فرع M10: diverged، 11 commits ahead و23 behind قبل الإصلاح؛ لا دمج تلقائي للملفات المتداخلة. ما زال استيعاب تحسينات `#/tools` و320/390px وبناء Android واختبار جهاز فعلي مطلوبًا.
- M10 = PARTIAL، لا تغييرات في IndexedDB v6 أو main أو الإنتاج أو وحدات الطريق الملغاة.

## دورة دمج واجهة الأدوات — 22 نوفمبر 2026
- تحقق GitHub Actions للـHEAD السابق `c74b5f700a60440d5a30be708814a5aaa659f812`: Web data safety checks run `45002660477` ناجح. لا يثبت Android أو QA ميداني.
- استيعاب انتقائي من PR #33: إضافة رابط `#/tools` ظاهر داخل شبكة أدوات السيارة في لوحة الرئيسية بالعربية والإنجليزية في `src/app/03-access-and-vehicles.part`، ومزامنته حرفيًا في `assets/app.js`، واختبار انحداري في `tests/v4-unified-integration.test.cjs`. لم تُستبدل ملفات PR #33 الأخرى أو حزمة Egypt bridge/OBD.
- فرع PR #33 ما زال diverged (11 ahead / 27 behind عند المقارنة). بقية تحسينات UI والنماذج وCSS لم تُنقل بعد؛ يلزم فحصها بندًا بندًا.
- الاختبارات والبناء وAndroid CI للـHEAD الناتج **بانتظار التحقق**؛ لا تُعد هذه الدفعة ACCEPTED حتى نجاح `verify:bundle`, `check`, `test`, `build:pages`, `build:android:web` وAndroid build. تجربة 320/390px والجهاز الحقيقي غير منفذة.
- M10 `PARTIAL`، M04/M05 `CODE_COMPLETE_NEEDS_DEVICE_QA`؛ IndexedDB v6 والإنتاج وECU والوحدات الملغاة لم تُمس.

## دورة تكامل واجهة الصيانة والأدوات — 22 نوفمبر 2026
- تأكد نجاح Web CI للـHEAD السابق `108e747c971fdc5863712340be8c3f3ec484fac5` في run `45007036800`؛ لا يُعد اختبار جهاز.
- إضافة رابط ثنائي اللغة من شاشة الصيانة مباشرة إلى `#/tools` في `src/app/04-maintenance-ui.part` و`assets/app.js`، دون حذف روابط التشخيص والطوارئ والرحلات القائمة أو استبدال Egypt bridge أو OBD.
- اختبار انحداري جديد في `tests/v4-unified-integration.test.cjs`. حالة الاعتماد: PARTIAL إلى حين تحقق CI على HEAD الحالي وبناء Android وقياسات 320/390px.
- PR #33 ما زال منفصلًا، ولا تزال تحسينات النماذج وCSS بحاجة لمقارنة وانتقاء. لا تعديل IndexedDB v6 أو main أو الإنتاج أو وظائف ECU؛ لا استعادة للوحدات الملغاة.

## متابعة 22 نوفمبر 2026 — تحسين الوصول على الشاشات الضيقة
- تم التحقق من PR #35 عند `34727f1f8848d292a1e52625566632b6048c54ea`، ونجاح Web CI #45012323030 للـSHA نفسه؛ لا ينطبق ذلك على التغييرات الأحدث.
- تحسين رابط `#/tools` داخل شاشة الصيانة: حد أدنى لمساحة اللمس 44px، مؤشر تركيز للوحة المفاتيح، والتفاف النص مع ضبط عرض 320/390px في `assets/smart-maintenance.css`، وإضافة اختبار انحداري في `tests/v4-unified-integration.test.cjs`.
- هذا تحسين وصول حقيقي للواجهة الموجودة، **وليس** نقلًا كاملًا لـPR #33 أو إثبات اختبار شاشة فعلية. يلزم CI على HEAD الجديد وفحص بصري RTL/LTR وبناء Android.
- PR #33 ما زال منفصلًا؛ يجب نقل تحسينات النماذج وCSS انتقائيًا دون المساس بمصر/OBD أو استبدال الحزمة، ثم إكمال الجرد التفصيلي من الأرشيفات المتاحة.

## دورة نقل انتقائي من PR #33 — 22 نوفمبر 2026
- تحقق من HEAD السابق `63738490cffe092c2e2b3a6599b88467064e7609`: Web CI run [45017617730](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45017617730) ناجح؛ هذا لا يثبت Android.
- مقارنة الفرعين عند الفحص: PR #33 متقدم 11 commit عن PR #35، وPR #35 متقدم 38 commit عن PR #33؛ لم يتم الدمج الشامل.
- نُقلت قواعد CSS الخاصة باختصار نموذج السيارة، مساحة الصورة، التمرير الآمن، والحقول الاختيارية من `assets/app.css` في PR #33 إلى الفرع الأحدث، دون استبدال ملف CSS بالكامل. Commit `59d6fd2167cf5059e48e5d146d23486ef49c95f9`.
- أضيف اختبار `tests/v4-pr33-compact-form-css.test.cjs` لضمان بقاء قواعد الاختصار، Commit `b790251785494037f30e996bedbb4518f5623043`.
- الحالة PARTIAL: القواعد المنقولة لا تعني أن كل عناصر الحقول الاختيارية موجودة في HTML؛ يجب نقل البنية والربط من PR #33 بعد مراجعة source parts وتوليد bundle، ثم تشغيل `verify:bundle`, `check`, `test`, `build:pages`, `build:android:web` وAndroid assembleDebug/lint، مع فحص بصري 320/390px RTL/LTR.
- لم تُغيَّر IndexedDB v6 أو main أو الإنتاج أو أوامر ECU؛ لا اعتماد ميداني لوسائط OBD أو ملاحة WebView.

## دفعة استيعاب PR #33 — نموذج السيارة الاختياري (22 نوفمبر 2026)
- تأكد نجاح Web CI على commit `f9d7fdc87a31351c40cf17ce65bf1f7af567974e`، تشغيل `45022464746`. لا يثبت ذلك التعديلات الأحدث.
- نُقلت بنية `<details>` الفعلية إلى نموذج إضافة/تعديل السيارة في `src/app/04-maintenance-ui.part` مع ملخصين بالعربية والإنجليزية للبيانات الفنية والشراء/الملكية. تبقى الحقول داخل `FormData` عند الإغلاق، وتفتح الأقسام تلقائيًا عند التحرير (`edit`). قراءة العداد الإلزامية وزر الحفظ خارج الأقسام.
- حُفظ `TablohEgyptBridge.bindForm` دون استبدال مصدر PR #33 القديم، وزامنت نفس التغيير في `assets/app.js`، وأضيف اختبار `tests/v4-pr33-optional-vehicle-form.test.cjs`. Commits: `0e573e3`، `535f7db`، `6e184e6`.
- الحالة `PARTIAL` حتى نجاح `verify:bundle` و`check` و`test` و`build:pages` و`build:android:web` وAndroid CI للـHEAD الجديد، ثم فحص بصري RTL/LTR على 320/390px. لم تُختبر أجهزة OBD أو WebView ميدانيًا.
- ما زال يلزم تدقيق بقية تغييرات PR #33 والتغطية المصدرية التفصيلية؛ لا تغيير في IndexedDB v6 أو `main` أو الإنتاج، ولا إعادة سجل الحفر الملغى.

## دورة 22 نوفمبر 2026 — ربط الصيانة بلوحة MoCar
- فُحص فرع PR #35 مقارنة بـ PR #33: التفرع 45 commit متقدمًا و11 متأخرًا وقت الفحص. لا يُفترض أن جميع تحسينات PR #33 مستوعبة.
- GitHub Actions Web CI للـHEAD السابق `0fd9100e6bb2602a8d474ed7afa02b4e8655b675` ناجح (run 45027427722). هذه النتيجة لا تثبت نجاح الـHEAD الجديد.
- تنفيذ رابط حقيقي ثنائي اللغة من شاشة الصيانة إلى `cockpit/` (لوحة القيادة وقراءة OBD)، مع الحفاظ على رابط `#/tools` والدليل المرجعي والطوارئ والرحلات. المصدر `src/app/04-maintenance-ui.part` وحزمة `assets/app.js` متطابقان في النص المضاف.
- اختبار جديد `tests/v4-maintenance-cockpit-entry.test.cjs` للتحقق من الرابط والترجمتين وتطابق المصدر والحزمة؛ نتائج CI الجديدة لم تُتحقق بعد.
- الحالة `PARTIAL`: مطلوب `verify:bundle` و`check` و`test` و`build:pages` و`build:android:web` وAndroid assembleDebug/lint، وتجربة Android WebView و320/390px. لا دليل عتادي على عمل OBD.
- لم يُمس IndexedDB v6 أو main أو الإنتاج، ولا إعادة لوظائف سجل الحفر/المطبات ودفتر الطريق الملغاة.

## دورة 22 نوفمبر 2026 — ضغط أدوات الصيانة الذكية (PR #35)
- نقطة البدء المتحققة: HEAD `5b9e4217a4218244d36069c3a716cb49be367366`، وWeb CI ناجح للـSHA نفسه في [run 45032608362](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45032608362).
- مقارنة PR #33: `11 ahead / 49 behind` بالنسبة لفرع PR #35؛ لا يجوز نسخ ملفات PR #33 بالجملة أو إسقاط دليل مصر/OBD.
- نقل سلوك ملموس من واجهة PR #33: إظهار عدد الاقتراحات دائمًا، وجمع شروط الاستخدام وضبط البنود وتحذير المعايرة داخل `<details>` ثنائي اللغة في `assets/smart-maintenance-ui.js`؛ مع إبقاء `smartToggle` و`smartConditions` و`smartConfigure` وعقود الحفظ دون تغيير. CSS متجاوب مع 320/390px، حد لمس 44px، وتركيز لوحة مفاتيح مرئي. اختبار انحداري `tests/v4-smart-maintenance-disclosure.test.cjs`.
- Commits: `ecedac0f` (UI)، `c185e38f` (CSS)، `03df5455` (test). الحالة `PARTIAL` حتى CI للـHEAD النهائي، `verify:bundle`، فحص بصري Android/RTL؛ لم يُنفذ QA على جهاز حقيقي.
- لا تغيير في IndexedDB v6، `main`، الإنتاج، OBD ECU أو الوظائف الملغاة. ملفات أرشيف MoCar والحقوق تحتاج تحققًا مستقلًا قبل اعتبار الجرد مكتملًا.


## دورة 22 نوفمبر 2026 — اختيار تجنب الطرق برسوم في الملاحة M10
- تحقق نجاح Web CI على HEAD السابق `4087a7c7f85f2f856e6339bc58aaaa505e6b0c35`: run [45038459824](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45038459824)، job `JavaScript syntax and backup regressions` ناجح؛ لا يمثل Android QA.
- أضيف خيار ثنائي اللغة `navAvoidTolls` داخل لوحة الملاحة. عند اختيار القيادة فقط، يضاف `avoid=tolls` إلى Google Maps Directions URL؛ لا ينطبق على المشي أو المواصلات، ولا يحفظ الاختيار أو يقرأ GPS. عند تغيير الخيار يُعاد توليد الرابط، ويُستخدم نفس الخيار عند نسخ الرابط أو فتحه.
- ملفات التغيير: `cockpit/index.html`، `cockpit/navigation.js`، `tests/cockpit-navigation.test.cjs`. يجب التحقق من Web CI على HEAD الجديد ومن اختبار فتح Google Maps على Android WebView وقياسات 320/390px؛ M10 تظل `PARTIAL` حتى ذلك.
- مقارنة PR #33 مع PR #35 قبل الدفعة: 11 commits متأخرة و53 متقدمة؛ استيعاب بقية الفروقات ليس مثبتًا. لا تغيير في IndexedDB v6 أو main أو الإنتاج، ولا وظائف الطريق الملغاة.


## دفعة 22 نوفمبر 2026 — تجنب الطرق السريعة عند فتح Google Maps
- على فرع `feat/v4-cockpit-navigation-20261122` أضيف خيار مستقل «تجنب الطرق السريعة / Avoid highways» داخل لوحة الملاحة. يستخدم Google Maps Directions URL `avoid=highways` أو `avoid=tolls,highways` عند اختيار القيادة، ولا يضيف `avoid` للمشي/المواصلات. الإجراء يبدأ من المستخدم ولا يقرأ الموقع أو يحفظ الوجهة.
- الملفات: `cockpit/navigation.js`، `cockpit/index.html`، `tests/cockpit-navigation.test.cjs`، `sw.js` (cache r11، JS v3). اختبار Node يغطي خيارات القيادة، التداخل مع رسوم الطرق، وغياب الخيار لوسائل التنقل الأخرى.
- الحالة M10 = `PARTIAL`؛ انتظار CI على HEAD النهائي واختبار Android WebView/فتح تطبيق الخرائط الحقيقي. لا GPS داخلي ولا خرائط داخلية ولا ادعاء دعم Android Auto.
- يظل PR #33 بحاجة إلى مطابقة الفروقات الوظيفية؛ لا تُعد أي وظيفة `ACCEPTED` بناءً على وجود زر فقط. لا تغيير IndexedDB v6 أو main أو الإنتاج أو سجل الحفر الملغى.

## دورة 22 نوفمبر 2026 — M08 مشغل صوت محلي اختياري
- أضيفت وحدة تشغيل صوت محلي **وظيفية** في `cockpit/local-media.js` وواجهة ظاهرة داخل `cockpit/index.html`: اختيار ملف صوتي بفعل المستخدم، مشغل HTML5 بوسائل التحكم الأصلية، إيقاف وإزالة الملف، ورسائل عربية/إنجليزية. لا مسح تلقائي لمكتبة الجهاز ولا رفع أو تخزين للملف.
- حد أقصى 100 MB وفحص نوع `audio/*` وحجم موجب، مع إلغاء `blob:` URL عند الاستبدال والإزالة ومغادرة الصفحة. سماح CSP محصور في `media-src 'self' blob:`، ولا وصول إلى ميكروفون أو مكالمات أو MediaSession. تشغيل الصيغ مرهون بدعم WebView/المتصفح.
- `sw.js` cache r12 يتضمن `cockpit/local-media.js?v=1`، و`package.json` يفحص syntax، و`tests/cockpit-local-media.test.cjs` يغطي صلاحية الملفات وعقد واجهة/PWA. **M08 = PARTIAL**: لا تحكم في وسائط التطبيقات الأخرى أو MediaSession/الهاتف، ولا اختبار تشغيل فعلي على Android head unit بعد. لا ادعاء دعم Android Auto/CarPlay.
- جرى تنفيذ التغيير في PR #35 فقط؛ لا تعديل `main` أو IndexedDB v6 أو البيانات أو أي أوامر ECU. نتائج CI للـHEAD الناتج يجب التحقق منها قبل رفع الحالة إلى ACCEPTED.


## 2026-11-22 — M08 optional OS media controls (pending CI/device QA)
- `cockpit/local-media.js`: integrate browser-supported `navigator.mediaSession` play/pause handlers, playback state and file-name metadata for user-selected local audio; degrade gracefully when unavailable. No file scanning, uploads, storage or new Android permission.
- `cockpit/index.html` uses local-media.js?v=2; `sw.js` caches v2 under r13; `tests/cockpit-local-media.test.cjs` adds static regression guard.
- Status **PARTIAL** pending same-HEAD Web/Android CI and real Android WebView/head-unit media notification and lifecycle QA. Does not implement other apps' playback, phone calls, Android Auto, or system launcher.
- Preserve IndexedDB v6, Egyptian vehicle bridge, four read-only OBD transports; no main/production merge.


## 2026-11-22 — M08 MediaSession seeking (device QA pending)
- Verified branch HEAD before editing: `daec885581dc9bbcd1399005f36fe709db5f2653`; same-SHA Web workflow [45066156592](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45066156592) completed successfully.
- Added optional OS media seek-backward, seek-forward and seek-to handlers for the **user-selected local file only**, clamped to known duration and bounded offset (1–60 seconds). Unsupported WebViews silently omit handlers. No background scan, external-player control, location, permissions, persistence or ECU writes.
- Updated `tests/cockpit-local-media.test.cjs` with a source-level regression guard. **Not a runtime WebView/Android test**. Same-HEAD CI for this change must be checked before marking code verified; Android notification/head-unit controls still require device QA. M08 remains `PARTIAL`.
- Existing `cockpit/local-media.js?v=2` and PWA cache `r13` remain valid because the asset path/version did not change; offline cache version should be incremented before deployment to guarantee update propagation. No main, production or IndexedDB v6 changes.

## دفعة 23 نوفمبر 2026 — أدوات تشغيل الصوت المحلي
- PR #35، الفرع feat/v4-cockpit-navigation-20261122؛ قبل التنفيذ HEAD `673ba64aa26daaa8af802578b265b0e001e4263a`، Web CI #45072318417 ناجح لهذا الـHEAD السابق فقط.
- أضيف اختيار سرعة تشغيل فعلية (0.75×، 1×، 1.25×، 1.5×، 2×) وتكرار الملف عبر `HTMLMediaElement.playbackRate` و`loop` في `cockpit/local-media.js` مع حقول RTL/EN ظاهرة في `cockpit/index.html`، دون أي قراءة مكتبة أو صلاحيات جديدة.
- اختبار انحداري في `tests/cockpit-local-media.test.cjs`؛ تحديث رابط الوسائط إلى v4 وكاش PWA إلى r15. الحالة M08 = PARTIAL، إذ لم تُثبت بعد CI للـHEAD الجديد ولا QA على Android WebView/شاشة سيارة.
- لا تغيير IndexedDB v6 أو main أو الإنتاج أو أوامر ECU. تبقى مراجعة PR #33 والجرد التفصيلي للأرشيفات، Android build وQA الأجهزة من الأعمال المفتوحة.


## فحص 23 نوفمبر 2026 — سلامة MediaSession
- تم التحقق من PR #33/#34/#35 على GitHub؛ HEAD قبل التعديل PR #35 = `4539d0137f2f642ddeadaaf4a3471a20214165b8`، وWeb CI run `45083243925` ناجح على هذا SHA فقط.
- إصلاح فعلي في `cockpit/local-media.js`: منع أوامر MediaSession القديمة من تشغيل/تحريك ملف بعد إزالته، وإلغاء تسجيل معالجات MediaSession عند مغادرة صفحة cockpit؛ اختبار انحداري في `tests/cockpit-local-media.test.cjs`.
- حالة M08 = PARTIAL إلى أن ينجح CI على HEAD الجديد وتُختبر أوامر النظام على Android WebView حقيقي. لا توجد صلاحيات جديدة، ولا تعديل لقاعدة IndexedDB v6 أو الإنتاج.
- مقارنة PR #33: متقدم 11 ومتأخر 94 commit قبل الإصلاح، مع تداخل ملفات المصدر والبناء؛ يجب استيعاب تحسينات /tools انتقائيًا مع الحفاظ على Egypt bridge وOBD الأربعة.
- الجرد الفردي لأرشيفي تابلوه وMoCar لا يزال غير معتمد، لذا لا يجوز احتساب تغطية شاملة أو أرقام ACCEPTED نهائية.

## 23 نوفمبر 2026 — MediaSession seek-offset hardening
- Branch: `feat/v4-cockpit-navigation-20261122` (PR #35). Previous HEAD `92617226d2da16b92addf924424f76483feb2f17` had a successful PR workflow run [45088702878](https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45088702878).
- Functional change: `cockpit/local-media.js` now normalizes malformed, negative, zero, non-finite and oversized seek offsets to a finite bounded value (default 10 seconds, valid range 1–60). Prevents a malformed MediaSession seek request from assigning NaN to the HTMLAudioElement currentTime. This is local playback only.
- Regression test: `tests/cockpit-local-media.test.cjs` exercises non-finite, malformed and valid offsets; existing static assertion updated. GitHub Actions for this exact new HEAD must still pass; Android WebView/real head-unit QA remains unverified. M08 remains `PARTIAL`.
- No IndexedDB v6 migration, production deployment, main merge, ECU commands, or reintroduction of removed road journals.
- Next: inspect exact-HEAD CI, reconcile PR #33 UI changes against the unified branch, and verify 320/390px + Android APK/device behavior. Archive-level item-by-item coverage remains incomplete; do not report a definitive ACCEPTED count until source evidence is checked.

### 2026-11-23 — MediaSession stale event hardening
- Fixed a race: a delayed `pause` event after clearing audio must not change `MediaSession.playbackState` from `none` back to `paused`. `syncPlayback` now checks the selected object URL before setting state.
- Added regression assertion in `tests/cockpit-local-media.test.cjs`, aligned cockpit asset to `local-media.js?v=5` and PWA cache to `r17`.
- **Status: PARTIAL / CODE_COMPLETE_NEEDS_QA** until CI on the new HEAD and Android WebView/device behavior are verified. No external media control, ECU writes, data migration, or production change.
- Outstanding: reconcile PR #33's remaining UI differences, verify 320/390px and Android build, audit source archives and individual feature evidence before marking ACCEPTED.


## دفعة M06 — Android GPS foreground speed — 23 نوفمبر 2026
- **الفرع**: `feat/v4-cockpit-gps-speed-20261123`، قاعدته إصلاحات PR #36 `46f3658efab264333c21feb367592c341b13c583`، ولا مساس بالإنتاج/`main`.
- شاشة السيارة: إضافة قسم GPS منفصل يُظهر سرعة الهاتف الفعلية فقط بعد ضغط بدء وطلب صلاحية `location` الدقيقة؛ تظهر السرعة في دائرة العداد فقط إن كان `coords.speed` رقمًا سليمًا من قراءة حديثة ودقة أفقية لا تتجاوز 50 مترًا. تعاد الشرطة — عند غياب القراءة، ولا تُستخدم قيم تخمينية أو آخر سرعة محفوظة.
- يعتمد Android Capacitor 8 Geolocation plugin `@capacitor/geolocation@8.2.5`، مع `checkPermissions`/`requestPermissions`/`watchPosition`/`clearWatch`، ورفض الدقة التقريبية. لا خدمة خلفية أو طلب إذن `ACCESS_BACKGROUND_LOCATION`، والقراءة تتوقف عند إخفاء الصفحة أو `pagehide` أو زر إيقاف، مع حماية سباق صلاحيات/بدء/إيقاف.
- لا يحفظ الموقع ولا السرعة في `IndexedDB` أو `localStorage`، ولا ينشئ ملف رحلات أو اتصال شبكي. PWA يعرض أن الميزة تحتاج نسخة Android متوافقة ولا يطلب الموقع صامتًا.
- الاختبارات: `tests/cockpit-gps-speed.test.cjs` تغطي صلاحية البيانات والوقت والدقة والرفض، انقطاع الجلسة أثناء طلب الصلاحية والاتصال، تضمين الواجهة في PWA وAndroid. يلزم تشغيل Web CI وAndroid APK/Lint وتجربة GPS حقيقية بإذن المستخدم قبل ادعاء عملها ميدانيًا.
- **الحالة: CODE_COMPLETE_NEEDS_DEVICE_QA** إن نجح البناء؛ شاشة سيارة Android Auto أو عداد OBD مستقل غير معتمدين بهذه الدفعة.

- **صلاحيات Android:** راجعنا حقن الـManifest؛ تمت إضافة `ACCESS_COARSE_LOCATION` و`ACCESS_FINE_LOCATION` دون حد Android 11، مع `android.hardware.location.gps required=false` حتى لا يُحجب التطبيق عن شاشات سيارات بلا GPS. الصلاحيات لا تبدأ تتبعًا إلا بتفاعل المستخدم والضغط على زر بدء، ولا يوجد صلاحية خلفية.


## إصلاح V4 — حزمة Android للصفحات المستقلة — 23 نوفمبر 2026
- أزلنا تحميل `assets/pwa.js` من الصفحات الفرعية القانونية داخل حزمة Android فقط: ذلك الملف يُحذف عمدًا من APK، لكن `privacy` و`terms` كانتا تشيران إليه مما ينتج طلب 404 ويخالف شرط سلامة أصول الحزمة. نسخة الويب الأصلية لا تتغير.
- أصبحت روابط العودة من الصفحات المستقلة بصيغة `../#/route` تُوجّه إلى `/index.html#/route` داخل Android لتجنب مسار جذر فارغ، مع حفظ الاستثناءات للروابط الخارجية.
- أضفنا اختبارًا على جميع الصفحات التسع يتأكد من وجود JavaScript/CSS المحلي وNative Back، لا مجرد سلامة ملف الرئيسية؛ يلزم اختبار WebView حقيقي قبل اعتماد نهائي.
