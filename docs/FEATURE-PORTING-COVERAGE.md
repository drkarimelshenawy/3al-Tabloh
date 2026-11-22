# «ع التابلوه» — سجل تغطية نقل مزايا «تابلوه» (مراجعة v0.9.10.0 التجريبية)

**آخر مراجعة:** 21 نوفمبر 2026. **المشروعات منفصلة:** «تابلوه» مصدر الأرشيف Android؛ «ع التابلوه» مشروع Web/PWA المستهدف. الاستنتاجات من أسماء ومحتويات ملفات الأرشيف لا تثبت أن ميزة Android كانت مكتملة أو عملت على الهاتف في النسخة القديمة. لا تُنسب مزايا غير منفذة إلى المنتج.

## الدليل المصدر

- `app-extraction.zip`: 357 ملف Java مفكك، منها `app-extraction/java/data/Trip.java` و`TripDistance.java` و`TripCostEstimate.java` و`TripReport.java`، و`trips/phone/PhoneCarTrips.java` و`CarPresenceService.java` و`BluetoothTripReceiver.java`، و`trips/motion/MotionTrips.java`، و`obd/Elm327.java`، و`link/DeviceTransfer.java`.
- `tabloh-rebuild-resources.zip`: الكتالوجات والشعارات وجداول أكواد الأعطال وأسماء الأوناش. الحزم أصول مستخرجة، **وليست تصريحًا باستنساخ كافة الشيفرات أو الصور**.
- `tabloh-rebuild-reports.zip` و`tabloh-deep-report.zip`: مؤشرات الملفات والمكونات لا شهادة جودة أو حقوق استخدام.
- الأرقام من مراجعة أرشيف 2026-11-21 المحفوظة في `docs/ARCHIVE-AUDIT-COUNTS.json`.

## مصفوفة المزايا والاعتماد

| المجال | شاهد من «تابلوه» القديم | وضع «ع التابلوه» عند 0.9.9.9 | ما يلزم للإتمام |
|---|---|---|---|
| كتالوج السيارات | `cars.json` (88 ماركة، 1713 سجل موديل) | **متاح مبدئيًا** مع إدخال يدوي | تدقيق كل موديل/جيل/سنة، وإزالة التكرار/الالتباس وفق أدلة موثقة |
| شعارات الماركات | 79 صورة شعار مستخرجة | **معروضة تجريبيًا** داخل الواجهات | حقوق العلامات/الصور وسلامة البدائل لتسع ماركات |
| بيانات السيارة وسجل العداد | `db/Car.java`, `db/Odometer_reading.java` | **موجودة** في IDB v6 والتقارير | اختبارات جهاز حقيقي ومهاجرات/نسخ احتياطي |
| الصيانات الدورية والفحص | `db/Dealer_service.java`, `data/MaintenanceReport.java` | **جزئي**: ذكي اختياريا، مصادر محددة، معايرة قبل تنبيه | توسعة الأدلة لكل سوق/محرك، الفرق بين الفحص والتبديل، تدقيق الشركات |
| الوقود والاستهلاك | `db/Fuel_entry.java`, `data/FuelReport.java` | **موجود** مع مقاييس موثوقيتها | اختبار الغيارات والتفويل الكامل وعدم تخمين أرقام |
| المصروفات والوثائق والتجديد | `db/Part.java`, `db/App_setting.java` ومكونات UI | **موجودة** بدرجات مختلفة | تغطية شاملة ومهاجرات نسخة Android القديمة باشتراك المستخدم |
| PDF وتقارير السيارة | `data/CarSummary.java`, `data/MaintenanceReport.java` | **موجودة جزئيًا** عبر الطباعة/التقارير | اختبارات PDF/RTL على أجهزة فعلية، وتحسين تقارير السيارات |
| أكواد OBD العامة | `obdex-codes.tsv`، 9533 وصفًا | **مرجعي تجريبي فقط** مع بحث وتصنيف | تدقيق العينات الفنية والترخيص وعدم تقديم التشخيص كيقين |
| أكواد المصنّعين | `manufacturer-dtc.tsv`، 4142 سجلًا | **محجوبة** لعدم كفاية التطابق والمعلومات | رخصة ومصنع/طراز/ECU وسنة وكود موثق وملف مصدر لكل تفسير |
| قراءة ECU / ELM327 | `obd/Elm327.java`, `ObdTransport.java` | **غير مفعلة** | إثبات بروتوكول المحول ودعم BT Classic/BLE وتجارب جهاز فعلية وحدود الأوامر |
| دليل سلامة الطريق | `ui/EmergencyScreen*` | **تجريبي**، بلا اتصال أو حفظ تلقائي | تحقق محلي من إرشادات وشروط الاستخدام والتنبيهات |
| الأوناش | `towing.json` (62 سجلًا بلا تحقق مؤرخ) | **محجوبة** | تحقق ملكية الرقم وتوافر الخدمة وموافقة العرض وتاريخ مراجعة |
| تسجيل رحلة يدوي | `data/Trip.java`, `TripSaved.java`, `TripDistance.java` | **أُضيف في 0.9.9.8**؛ كل سيارة مستقلة، عداد أو تقديري أو غير معروف، تعديل/حذف، رسوم الطرق/المواقف، CSV | اختبار IndexedDB على Android ونسخ JSON/Drive حقيقية قبل اعتماد الإطلاق |
| رحلات آلية من Bluetooth / ربط السيارة | `trips/phone/CarPresenceService.java`, `BluetoothTripReceiver.java` | **غير مفعلة** في PWA | خدمة أصلية Android أو حل مدعوم بتجارب الخلفية والصلاحيات |
| رحلات الحركة/المستشعرات | `trips/motion/MotionTrips.java`, `device/JoltMeter.java` | **غير مفعلة** | إذن صريح، فحص battery/false positives، قدرة النظام بالخلفية وخصوصية |
| نقل البيانات بين الأجهزة | `link/DeviceTransfer.java`, `TransferCipher_androidKt.java` | **استيراد ملف مشفر عبر شاشة النسخ الاحتياطي بموافقة صريحة؛ يحتاج اختبار هاتفين** | واجهة اختيار الملف/معاينة/موافقة صريحة، تحقق schema/مهاجرة آمنة، اختبار هاتف حقيقي |
| النسخ المحلي/Google Drive | `cloud/CloudBackup.java` | **متاح في الويب**؛ v6 settings مشمولة | اختبارات حقيقية على Android بحساب اختبار ومهاجرة backups قديمة |

## حدود التنفيذ والخصوصية

- لا GPS أو Bluetooth أو قراءة/مسح ECU في سجل الرحلات الجديد. متطلبات Geolocation عمومًا: إذن المستخدم وسياق HTTPS، ولا يجوز ادعاء دعم جمع موثوق بالخلفية في متصفح PWA: https://developer.mozilla.org/en-US/docs/Web/API/Geolocation_API.
- **الرحلات اليدوية لا تضيف سجلات عداد إلى `odometerReadings` ولا تكرر مصاريفها في `expenseEntries`**؛ قراءات الرحلة لا تغيّر عداد السيارة الرئيسي. في خطوة مستقبلية يمكن تقديم نقل اختياري بموافقة صريحة وفحص سلامة الخط الزمني.
- تبقى `3alTablohDB` نسخة **6**؛ تُحفظ الرحلات داخل `settings` تحت المفتاح `tripJournal:<vehicleId>`، بحد أقصى 1000 رحلة لكل سيارة؛ كل كتابة في معاملة IDB ذرية تشمل تحقق وجود السيارة، وفحص revision للتغييرات المتزامنة. `settings` تُصدَّر ضمن النسخة الاحتياطية الحالية، وتُحذف الرحلات مع حذف السيارة. الصفوف المستعادة الفاسدة تُحجب عن الكتابة حتى إصلاح آمن بدل إسقاطها صامتًا.
- هذه المصفوفة **ليست شهادة تكافؤ نهائي**. يُحدَّث كل بند عند تحقق كود/اختبار/جهاز فعلي، ولا يُنشر رقم خدمة غير موثق.
## مراجعة سلامة سجل الرحلات — 2026-11-21 (فرع إصلاح مستقل)

- فُحصت بيانات `tripJournal:<vehicleId>` عند الاستعادة والكتابة: أي غياب أو فساد في `version:1` أو `revision` الصحيح غير السالب أو `entries` يمنع الكتابة بدل إعادة تعيين `revision` إلى صفر ومسح السجل عرضًا.
- أُضيفت اختبارات Node مستقلة للبيانات غير المهيأة، والبيانات الصحيحة، وسبعة أشكال فساد في metadata. لم تتغير قاعدة IndexedDB v6 ولا البيانات الموجودة؛ المفقود تمامًا يظل سجلًا جديدًا فارغًا.
- يظل التحقق الفعلي على Chrome/Android وعمليات النسخ/الاستعادة مطلوبًا. هذه المعالجة لا تصلح السجلات الفاسدة تلقائيًا، بل تحافظ عليها للمراجعة الآمنة.

## إصلاح إدخال العداد — 21 نوفمبر 2026

- في وضع «مسافة من العداد»، أصبح إدخال قراءتي البداية والنهاية إلزاميًا قبل حفظ الرحلة. سابقًا كان تركهما فارغتين يُنتج رحلة بلا مسافة رغم اختيار هذا الوضع؛ يظل وضع «المسافة غير معروفة» متاحًا صراحةً.
- اختبار Node يفحص وجود حارس الإدخال وصحة بناء JavaScript. لا يُعد هذا بديلًا لاختبار المتصفح الفعلي، ولا يُغيّر IndexedDB v6 أو بيانات المستخدم أو الإنتاج.

## حماية عداد مراجعات الرحلات — 21 نوفمبر 2026

- تم رصد حالة حدّية: عند وصول `revision` إلى `Number.MAX_SAFE_INTEGER` كانت الزيادة التالية ستنتج عددًا غير آمن، ويُرفض السجل في القراءة اللاحقة باعتباره فاسدًا. الإصلاح يمنع الكتابة قبل الزيادة، ويُبقي السجل وبياناته كما هي.
- أُضيفت ثلاثة اختبارات Node للحالة القصوى، وآخر زيادة صحيحة، والقيمة غير الآمنة المستعادة. لا تعديل لـ IndexedDB v6 أو الإنتاج أو الرحلات الموجودة.
- لا يعالج هذا التغيير حالات تلف سابقة؛ يجب عدم إصلاحها تلقائيًا أو تصفير revision. تحقق CI مطلوب قبل اعتماد الفرع.

## منع تحويل مدخلات المسافة غير الرقمية — 21 نوفمبر 2026

- تُقبل الأرقام الحقيقية والنصوص العشرية المعتادة من نموذج الرحلات، وتُرفض قيم boolean والمصفوفات والكائنات والنصوص الفارغة/الست عشرية/الأسية عند استعادة سجلات المسافة والعداد. سابقًا كان `Number(true)` أو `Number('0x10')` قد يتحول إلى قراءة عداد تبدو صالحة.
- السجلات المستعادة ذات القيم غير الموثوقة تُحجر عبر `invalidCount` وتُمنع الكتابة فوقها؛ لا إصلاح أو حذف تلقائي. أُضيفت اختبارات Node لحالات التحويل والاحتفاظ بمدخلات النموذج العادية.
- لم تتغير بنية IndexedDB v6 أو الإنتاج؛ اختبارات Chrome/Android والاستعادة الحقيقية ما زالت مطلوبة.

## سياسة مراجعة النقل

- لا تُنفذ أي وظيفة آليًا لمجرد وجود اسم ملف أو كلاس في الأرشيف: يلزم غرض مفيد للمستخدم وملاءمة Web/PWA ومعيار قبول واختبارات حقيقية.
- إزالة واجهة أو خدمة من المنتج تشمل روابطها وموارد Service Worker واختباراتها وملفاتها، وتستبعد بياناتها السابقة من النسخ الجديدة والاستعادة، دون التأثير على سيارات المستخدم أو سجلاته الأخرى.

## نواة نقل الملفات المشفرة — 21 نوفمبر 2026

- أضيف `assets/encrypted-transfer.js` كوظيفة مستقلة لا تُحمّل تلقائيًا في واجهة الإنتاج: AES-256-GCM، اشتقاق PBKDF2-SHA256 بـ310000 دورة، salt عشوائي 16 بايت وIV عشوائي 12 بايت لكل ملف، وتوثيق سلامة التشفير عبر GCM. حد حجم البيانات 8 MiB، ورفض الإصدارات غير المعروفة، والتشفير يفشل عند عدم توافر WebCrypto.
- `tests/encrypted-transfer.test.cjs` يغطي roundtrip بالعربية، اختلاف salt/IV، كلمة مرور خاطئة، التلاعب بالملف، الإصدارات والمدخلات غير الصالحة. نجاح CI غير مثبت عند كتابة هذه الملاحظة.
- **ليس نقلًا جاهزًا للمستخدم**: المركز متاح عبر شاشة النسخ الاحتياطي؛ الاستيراد المباشر لملف النقل المشفر يمر بالتحقق والتأكيد المعتادين، ولا يحدث دون تأكيد المستخدم. لا رفع للشبكة ولا توصيل مباشر. يجب أولًا بناء معاينة تفصيلية وموافقة صريحة، وفحص schema وتعارض السجلات، ونسخة احتياطية قبل أي كتابة، وتجارب متصفح/هاتف حقيقي. فقدان كلمة المرور يعني تعذر الاسترجاع؛ لا تُخزّن كلمة المرور.
- أُلغيت ملاحظات الحفر والمطبات اليدوية نهائيًا ولا تُعاد ضمن النطاق أو الواجهة؛ أي تنظيف لبياناتها القديمة لا يمس السيارات أو الصيانة أو الرحلات.
- إصلاح `fix/3al-trip-decimal-parser-20261121` فرع أقدم بخمس commits من قاعدة حذف ملاحظات الطريق؛ لا يُدمج تلقائيًا دون فحص الفرق ونجاح CI، لتجنب إعادة إدخال الميزة الملغاة.

## الخطة الموحدة المفتوحة

- راجع `docs/MASTER-PORTING-EXECUTION-PLAN.md` لجميع البنود المتبقية ومعايير القبول. صفحة `/transfer/` في `0.9.10.0` تنفذ النقل عبر ملفات مشفّرة محليًا ومعاينة قبل تنزيل نسخة JSON صريحة. لا تكتب في بيانات المستخدم تلقائيًا، وتبقى اختبارات هاتفين والاستعادة الفعلية مطلوبة.

## بوابة توثيق أكواد المصنّعين — 21 نوفمبر 2026

- أضيف `diagnostics/manufacturer-evidence.js` مع `tests/manufacturer-evidence.test.cjs`: نموذج عرض **غير متصل بواجهة المستخدم** لا يمرر إلا السجلات التي تحمل مصنعًا وطرازًا وECU وسنوات انطباق ومصدر HTTPS وترخيصًا محددًا وتاريخ تحقق وعلامة تحقق صريحة. السجلات المستخرجة البالغ عددها 4142 **لا تُعرض تلقائيًا**، ولا يعد وجود رابط أو ترخيص وحده إثباتًا لصحة التفسير أو ملكية الحقوق.
- نموذج التحقق قابل للاختبار بـNode؛ لم تُنقل بيانات طرف ثالث ولم يُفعّل تشخيص أو اتصال ECU. يلزم تدقيق مصدر أولي، تحقق الترخيص والحق في إعادة النشر، ومراجعة نطاق المركبة قبل إظهار أي سجل فعلي للمستخدم.
- أُبقيت وحدة ملاحظات الحفر والمطبات اليدوية ملغاة؛ لا إعادة إنشاء لمساراتها أو بياناتها. قاعدة هذا الفرع هي `feat/3al-unified-roadmap-transfer-ui-20261121` التي تتضمن إزالة الوحدة.
- اختبارات CI على هذا الفرع تُراجع بعد الدفع؛ لا تدعي هذه المصفوفة اعتماد هاتف فعلي أو إتمام النقل المشفر.

## استكمال U03 وU07 — v0.9.10.1

- استقبال ملف النقل المشفر مباشرة في استيراد التطبيق دون تنزيل نسخته الصريحة إلى التخزين؛ فك التشفير في الذاكرة ثم تحقق شامل وعرض عدد السجلات وتأكيد الاستبدال وإقرار صريح بوجود نسخة احتياطية من البيانات السابقة.
- اختبار كلمة مرور خاطئة أو إلغاء الاستيراد بلا أي كتابة. إقرار وجود نسخة سابقة لا يثبت حفظها: يظل اختبار جهازين ونسخ فعلي واستعادة قائمة قبل الاعتماد.
- تصحيح مطابقة تاريخ التحقق في بوابة أكواد مصنّعين تجريبية منعزلة عن واجهة المستخدم؛ قواعد الأرشيف لا تعد موثقة تلقائيًا.
- **سجل الحفر والمطبات اليدوي ملغى**، وممنوع إعادة إدخاله في أي خطوة مستقبلية.

## تدقيق كتالوج U04 — 21 نوفمبر 2026

- أضيفت أداة `scripts/catalog-provenance-audit.cjs` مع اختبارات `tests/catalog-provenance-audit.test.cjs` لإحصاء جميع الماركات والموديلات آليًا ورصد غياب الجيل والسنة النهائية وتضارب السنوات والتكرارات ونقص أدلة المصدر/السوق/المحرك/ناقل الحركة، دون تغيير بيانات الكتالوج أو بيانات المستخدم.
- لا تعني تغطية 88/1713 اعتماد مواصفات السيارات أو جداول الصيانة؛ تظل نتيجة fitment المعتمد صفرًا في هذه الأداة حتى يثبت دليل محدد. تظل حالة U04 IN_PROGRESS وU05 IN_PROGRESS وU06 NOT_STARTED.
- تمت قراءة فهرس أبحاث الصيانة الرسمي من فرع `data/maintenance-research-20261121` على نحو منفصل، ولم يُدمج الفرع كاملًا؛ بعض المصادر روابط إقليمية أو ناقصة تطابق السنة والمحرك والسوق، ولذلك لا تستخدم في التذكيرات تلقائيًا.
- حالات U00/U01 IN_PROGRESS؛ U02/U03/U08/U11 CODE_COMPLETE_NEEDS_DEVICE_QA؛ U07 BLOCKED_BY_EVIDENCE؛ U09/U10/U15 NOT_STARTED؛ U12/U13/U14 IN_PROGRESS. سجل الحفر والمطبات ملغى نهائيًا.

## U06 — بوابة روابط كتالوجات المالك الرسمية (21 نوفمبر 2026)
- **IN_PROGRESS:** فهرس `data/official-manual-candidates.json` يحتوي 5 روابط مرشحة من وثيقة أبحاث Chery مصر (الفرع `data/maintenance-research-20261121`، المصدر `data/maintenance-research/egypt-chery-official-document-linkage-v1.json`). لم يُنسخ PDF ولم يُدمج فرع الأبحاث أو ملفاته الملغاة.
- بوابة `scripts/official-manual-link-gate.cjs` ترفض أي ربط تلقائي دون إثبات سنة الموديل والمطابقة الدقيقة والحقوق. **0/5 معتمدة**؛ اختبارات Node تفحص رفض HTTP والنطاقات الأخرى وغياب الأدلة. فحص النطاق وحده لا يثبت حقوق إعادة النشر ولا ملاءمة الكتيب.
- الحالة: U00/U01/U04/U05/U06 قيد العمل؛ U03 يحتاج اختبار هاتفين؛ U07 محجوب؛ U09/U10 لا يعملان دون أجهزة وموافقات. لا تنبيهات صيانة من هذا الفهرس، ولا أي إعادة لسجل الحفر الملغى.

## تحديث U06 — 21 نوفمبر 2026

- تم تشديد بوابة كتالوجات المالك بفحص التاريخ الفعلي وسنة الموديل والجيل والمحرك والناقل وروابط أدلة المطابقة والحقوق. تظل 5 روابط مرشحة و0 معتمدة؛ لا تعني اختبارات Node التحقق من رابط خارجي أو حق إعادة النشر.
- حالات الخطة: U00/U01 IN_PROGRESS؛ U02/U03 CODE_COMPLETE_NEEDS_DEVICE_QA؛ U04/U05/U06 IN_PROGRESS؛ U07 BLOCKED_BY_EVIDENCE؛ U08 CODE_COMPLETE_NEEDS_DEVICE_QA؛ U09/U10 NOT_STARTED؛ U11 CODE_COMPLETE_NEEDS_DEVICE_QA؛ U12/U13/U14 IN_PROGRESS؛ U15 حسب الخطة الأصلية. لا تغيير في IndexedDB v6 ولا إعادة للوحدة الملغاة.

## U13 — تقرير رحلات قابل للطباعة (21 نوفمبر 2026)
- أضيف زر «طباعة / حفظ PDF» لاستخدام طباعة المتصفح على بيانات الرحلات المحلية والفلتر والسيارة الحاليين؛ لا مكتبة PDF خارجية ولا تعديل للسجلات.
- إحصاءات العداد والتقدير والمجهول منفصلة، ولا تُكرر الرسوم كمصروف مالي. يُبنى النص بـ textContent لمنع حقن HTML من الملاحظات. لا يُعتبر التقرير معتمدًا حتى تجربة A4/RTL على Android.

## U09 — معاينة الاتصال المباشر عبر الويب (21 نوفمبر 2026)
- إضافة صفحة `/obd/` للقراءات التشخيصية عند اختيار المستخدم، باستخدام Web Serial وBLE Profiles المعروفة، مع منع أوامر المسح والتعديل. قارئ المتصفح مفصول عن دليل الأكواد المرجعي.
- هذا تنفيذ أولي تجريبي قابل للاختبار بالعتاد، وليس شهادة اتصال فعلي ناجح. تحتاج Wi-Fi TCP وUSB/BT عبر Android الأصلي إلى Plugin مستقل؛ أجهزة الشركات المغلقة تحتاج SDK وتراخيص. لم يتم تعديل IndexedDB v6 أو بيانات أي سيارة.

## U09 — ملفات طبقة Android الأصلية (21 نوفمبر 2026)
- تمت إضافة مصدر Capacitor Plugin قابل للتركيب مستقبلاً لمسارات Classic/BLE/Wi-Fi/USB عبر وسائل Android المحلية. يظل غير مُجمَّع داخل APK، ولم يُتحقق من تشغيله على Android حقيقي، ولذلك لا يُوصف بأنه مدعوم/جاهز للعميل.
- الواجهة تحجب الاختيارات الأصلية عن الويب المعتاد؛ لا تعرض Wi-Fi/USB كأزرار قابلة للتشغيل إلا إذا أعلن غلاف Android وجود الجسر. مرجع التركيب والقيود في `native-android/README.md`.

## تدقيق U06 المستقل — 21 نوفمبر 2026 (دفعة جديدة)

- منع اعتماد كتالوج باعتبار رابط ملفه نفسه دليلًا مستقلًا على **مطابقة السيارة** أو **حقوق إعادة النشر**. لا يكفي تغيير أعلام boolean أو تكرار رابط PDF في حقول الأدلة. تُرفض أيضًا تواريخ المراجعة المستحيلة والمستقبلية. اختبار جديد يستخدم بيانات اصطناعية فقط.
- **الاعتماد الحقيقي لا يزال يحتاج مراجعة بشرية موثقة لمحتوى مصدر المصنع وشروط حقوقه**؛ اختلاف الرابطين شرط أولي وليس دليلًا كافيًا. 5 مرشحين، صفر كتالوجات معتمدة. لا تنزيل PDF ولا تذكيرات صيانة ناتجة من المرشحين.
- حالة U00/U01/U04/U05/U06/U09/U12/U13/U14: IN_PROGRESS؛ U02/U03/U08/U11: CODE_COMPLETE_NEEDS_DEVICE_QA؛ U07: BLOCKED_BY_EVIDENCE؛ U10/U15: NOT_STARTED. تم مراجعة فروع OBD الجديدة مع بقاء اختبار العتاد غير منفذ. U03 لا يزال بحاجة إلى هاتفين واستعادة حقيقية. وحدة ملاحظات الحفر والمطبات CANCELLED خارج خطة النقل ولا تُعاد.
- تمت مراجعة أحدث فرع بيانات `data/maintenance-research-20261121` عند `af6b353e` منفصلًا؛ لا دمج شامل، ولا اعتماد قواعد بحثية في التذكيرات دون سنة/جيل/محرك/ناقل/سوق ومصدر مصنعي واضح.

## U05 — حارس إثبات جداول الصيانة (21 نوفمبر 2026)

- **IN_PROGRESS**: إضافة حارس صيانة مستقل واختبارات Node اصطناعية؛ لا تذكيرات ولا تعديل بيانات أو IndexedDB v6. الحارس يتطلب مطابقة دقيقة سنة/جيل/محرك/ناقل/سوق، نسخة وصفحة مصدر، نوع العملية والفترة، وسجل تحقق الحقوق.
- وثيقة بحث Chery في فرع البيانات تذكر 9 روابط صيانة مصرية مرشحة و0 مطابقة معتمدة لموديلات 2025/2026؛ لا تُنقل إلى قواعد تذكير. لا دمج شامل لفرع البيانات ولا إحياء الوحدة الملغاة.
- حالات U00/U01/U04/U05/U06/U09/U12/U13/U14: IN_PROGRESS؛ U02/U03/U08/U11: CODE_COMPLETE_NEEDS_DEVICE_QA؛ U07: BLOCKED_BY_EVIDENCE؛ U10/U15: NOT_STARTED. CI واختبار الجهاز الحقيقي لم يثبتا لهذه الدفعة عند كتابة التقرير.

## U05 — Research candidate coverage audit (2026-11-21)

- Added `data/maintenance-link-candidates.json` with **9 Chery Egypt model-level schedule URLs** selectively extracted from `data/maintenance-research/egypt-chery-official-document-linkage-v1.json` (research blob `09e4a5db47f82b3f922821c2e48c2de4b018662f`). This is link metadata, not a copy of manufacturer PDFs or a merger of the research branch.
- `scripts/maintenance-candidate-coverage.cjs` and `tests/maintenance-candidate-coverage.test.cjs` generate a machine-readable rejection report. Expected: **9 candidates, 0 approved** because model year, exact engine/generation/transmission fitment, schedule page/interval, and rights have not been independently established. The tool intentionally never calculates due dates or changes user data.
- U00/U01/U04/U05/U06/U09/U12/U13/U14 = `IN_PROGRESS`; U02/U03/U08/U11 = `CODE_COMPLETE_NEEDS_DEVICE_QA`; U07 = `BLOCKED_BY_EVIDENCE`; U10/U15 = `NOT_STARTED`. U03 still needs two real phones and rollback verification. No retired road/pothole journal, no changes to IndexedDB v6, main, production, or reminder activation.
- CI/Node tests must be verified on this exact HEAD; link indexing is not proof of live URL availability, document rights, or vehicle applicability.

## U05 — فحص تكرار مرشحي الصيانة ونطاق روابطهم (21 نوفمبر 2026)

- تحديث أداة `scripts/maintenance-candidate-coverage.cjs` لتمييز تكرار هوية (السوق/الماركة/الموديل) وتكرار رابط المصدر، والتحقق من HTTPS والنطاق والمسار الرسمي `/media/maintenance_schedules/*.pdf` ورفض query/fragment وبيانات اعتماد URL؛ إضافة اختبارات Node اصطناعية. هذه شروط سلامة للفهرس وليست إثباتًا لملكية الرابط أو صلاحية الملف أو صحة جدول الصيانة.
- U05 = `IN_PROGRESS`؛ 9 روابط بحثية، صفر جداول معتمدة، ولا تذكيرات. U00/U01/U04/U06/U09/U12/U13/U14 = `IN_PROGRESS`؛ U02/U03/U08/U11 = `CODE_COMPLETE_NEEDS_DEVICE_QA`؛ U07 = `BLOCKED_BY_EVIDENCE`؛ U10/U15 = `NOT_STARTED`. اختبار U03 على هاتفين ما زال مطلوبًا.
- لا تغيير لـ IndexedDB v6 أو الإنتاج أو `main`؛ لا دمج لفرع أبحاث الصيانة، ولا إعادة لوحدة الحفر والمطبات الملغاة. قبول الحزمة مشروط بنجاح CI على SHA الأخير؛ الاختبارات لا تثبت صحة المصادر أو تجربة Android.


## U04 — مراجعة تداخل سنوات الموديلات (21 نوفمبر 2026)

- الفرع `feat/3al-catalog-fitment-evidence-v4-20261121`: إضافة `overlappingModelRanges` وسبب `overlapping-model-years` في `scripts/catalog-provenance-audit.cjs`، لرصد تداخل نطاقات السنوات داخل نفس الماركة/الموديل/الجيل، دون دمج السجلات أو تعديل بيانات المستخدم. النطاقات المفتوحة أو المقلوبة لا تُستخدم لإثبات تداخل، وتظل حالات نقص الدليل محجوبة.
- أضيف اختباران Node لتداخل سنة الحدّ، واختلاف الجيل، والنطاقات المفتوحة والمقلوبة، وثبات بيانات الإدخال. U04 = `IN_PROGRESS`؛ لا اعتماد مصنع أو تنبيه صيانة بمجرد تطابق اسم موديل أو نطاق سنوات.
- الحالات الحالية: U00/U01/U04/U05/U06/U09/U12/U13/U14 = `IN_PROGRESS`؛ U02/U03/U08/U11 = `CODE_COMPLETE_NEEDS_DEVICE_QA`؛ U07 = `BLOCKED_BY_EVIDENCE`؛ U10/U15 = `NOT_STARTED`. U03 يحتاج اختبار هاتفين واستعادة حقيقية؛ أبحاث U05 لا تمنح جداول صيانة معتمدة.
- CI يجب التحقق منه على SHA الأخير، ولا يثبت Node مطابقة سيارة حقيقية أو ترخيص البيانات. لا تغيير لـ `main` أو الإنتاج أو IndexedDB v6، ولا إعادة للوحدة الملغاة أو دمج شامل لفرع البيانات.


## U04 — بوابة ثقة أدلة الكتالوج (21 نوفمبر 2026)

- أضيف `scripts/catalog-source-trust.cjs` و`tests/catalog-source-trust.test.cjs`: فحص مستقل للحقول الأساسية والسنة وروابط المصدر وأدلة المطابقة والحقوق، مع رفض استخدام رابط PDF نفسه كدليل مستقل. الاختبارات اصطناعية ولا تثبت المصدر أو الترخيص.
- جميع السجلات تظل `BLOCKED_BY_EVIDENCE` حتى لو اكتملت الحقول؛ لا اعتماد تلقائي أو تذكيرات. U04/U05/U06 = `IN_PROGRESS`؛ U00/U01/U09/U12/U13/U14 = `IN_PROGRESS`؛ U02/U03/U08/U11 = `CODE_COMPLETE_NEEDS_DEVICE_QA`؛ U07 = `BLOCKED_BY_EVIDENCE`؛ U10/U15 = `NOT_STARTED`.
- U03 لا يزال يتطلب اختبار هاتفين واستعادة حقيقية؛ 9 مصادر صيانة مرشحة و0 معتمدة، و5 كتالوجات مرشحة و0 معتمدة. لا دمج لفرع البيانات ولا تغيير `main`/الإنتاج/IndexedDB v6، ولا عودة للوحدة الملغاة. قبول هذه الحزمة مشروط بنتيجة CI على HEAD واختبار الجهاز مستقل.

## U04 — تدقيق استقلال روابط الأدلة (2026-11-21)

- إصلاح بوابة `scripts/catalog-source-trust.cjs` بحيث لا يكفي اختلاف النص بين روابط المصدر والمطابقة والحقوق: تُقارن روابط HTTPS بعد التطبيع، وتُرفض روابط الأدلة المستقلة غير الآمنة (HTTP، بيانات الدخول، معاملات الاستعلام، fragment أو رابط غير صالح).
- أُضيف اختباران انحداريان في `tests/catalog-source-trust.test.cjs`. **الحالة U04: IN_PROGRESS**، وليست اعتمادًا لأي سيارة؛ تظل الأدلة والمراجعة البشرية وحقوق الاستخدام شرطًا قبل أي نشر أو تذكير.
- حالات U00/U01/U04/U05/U06: IN_PROGRESS؛ U02/U03/U08/U11: CODE_COMPLETE_NEEDS_DEVICE_QA؛ U07: BLOCKED_BY_EVIDENCE؛ U09: IN_PROGRESS ويحتاج أجهزة؛ U10/U15: NOT_STARTED؛ U12/U13/U14: IN_PROGRESS. CI على SHA النهائي مطلوب؛ لا تعديل لـ IndexedDB v6 أو الإنتاج ولا إعادة وحدة الحفر الملغاة.

## U04 — منع روابط الأدلة الداخلية والمحجوزة (2026-11-21)

- بوابة `catalog-source-trust.cjs` ترفض الآن عناوين IP الرقمية ونطاقات `.local` و`.localhost` و`.internal` و`.test` و`.invalid` و`.example` في روابط المصدر وأدلة المطابقة والحقوق. اختبارات انحدار اصطناعية؛ لا يُعد فحص العنوان إثباتًا لصحة مصدر خارجي أو ترخيصه.
- U00/U01/U04/U05/U06/U09/U12/U13/U14 = `IN_PROGRESS`؛ U02/U03/U08/U11 = `CODE_COMPLETE_NEEDS_DEVICE_QA`؛ U07 = `BLOCKED_BY_EVIDENCE`؛ U10/U15 = `NOT_STARTED`. U03 يحتاج هاتفين؛ U05 وU06 لا اعتماد لمصادرهما البحثية. لا تعديل لـ IndexedDB v6 أو `main` أو الإنتاج ولا إعادة للوظيفة الملغاة.

## U04 — ضبط تطبيع روابط الأدلة (22 نوفمبر 2026)

- رفض مسافات وأحرف التحكم في عناوين المصدر ودليل المطابقة والحقوق **قبل** تحليل URL؛ لأن محلل URL قد يزيل TAB أو CR/LF ويحوّل الإدخال غير الموثوق إلى رابط يبدو صالحًا.
- اختبار انحداري يغطي الحقول الثلاثة، مع إبقاء جميع سجلات المطابقة محجوبة حتى مراجعة بشرية مستقلة للمصدر والترخيص.
- U00/U01/U04/U05/U06 لا تزال IN_PROGRESS، U03 CODE_COMPLETE_NEEDS_DEVICE_QA، U07 BLOCKED_BY_EVIDENCE؛ لا تغيير لـ IndexedDB v6 أو الإنتاج أو سجل الحفر الملغى. نجاح CI لا يثبت مراجعة كتالوج حقيقي أو اختبار هاتف.

## U04 — URL evidence hardening (2026-11-22)

- Reject bidi formatting controls, URL backslashes and non-default HTTPS ports in catalog source, independent fitment and rights evidence. Regression tests cover all three fields. The gate remains research-only and never approves fitment or schedules reminders.
- Exact-head GitHub Actions and device QA must be checked separately. U03 remains `CODE_COMPLETE_NEEDS_DEVICE_QA`; U04/U05/U06 remain `IN_PROGRESS`; no change to U00–U15 acceptance statuses, IndexedDB v6, production or retired road-notes functionality.

## U04 — Unicode URL hardening (2026-11-22)

- Evidence URL validation now rejects invisible Unicode whitespace/formatting characters (including NBSP, zero-width space, directional marks, narrow NBSP, BOM) in source, fitment and rights URLs. Regression coverage added for all three fields. This is input validation only, **not** manufacturer verification or rights clearance.
- U00/U01/U04/U05/U06 remain IN_PROGRESS; U03 remains CODE_COMPLETE_NEEDS_DEVICE_QA pending two real devices and verified restore. No manufacturer-approved model-specific maintenance intervals have been established by this change; do not enable reminders.
- No IndexedDB v6 migration, production/main changes, or restoration of the cancelled manual pothole/road journal. CI on the exact latest commit and real device QA must be verified separately.

## U04 — CI regression repair (22 November 2026)

- GitHub Actions run `44966825198` on `e1f55338` failed 1/131 Node tests: a nonbreaking space (`U+00A0`) in a catalog evidence URL was not rejected. The old negated-character-class regex accidentally allowed Unicode whitespace.
- `scripts/catalog-source-trust.cjs` now rejects Unicode `White_Space` and `Default_Ignorable_Code_Point` in all three evidence URLs, before URL normalization. Existing `tests/catalog-source-trust.test.cjs` covers U+00A0/U+200B/U+200E/U+202F/U+FEFF. No source or fitment is approved by this structural check.
- Status checkpoint: U00/U01 IN_PROGRESS; U02/U03 CODE_COMPLETE_NEEDS_DEVICE_QA; U04/U05/U06 IN_PROGRESS; U07 BLOCKED_BY_EVIDENCE; U08 CODE_COMPLETE_NEEDS_DEVICE_QA; U09 IN_PROGRESS; U10 NOT_STARTED; U11 CODE_COMPLETE_NEEDS_DEVICE_QA; U12/U13/U14 IN_PROGRESS; U15 NOT_STARTED (Android packaging PRs are proposals, not device acceptance). U03 still requires two-device restore and rollback QA. All model-specific maintenance reminders remain blocked without year/generation/engine/transmission/market and primary-source evidence.
- CI for the repair commit must be checked separately; Node success does not establish Chrome/Android, real-car, backup/restore, or production acceptance. No IndexedDB v6, main, production, OBD ECU commands, or cancelled manual pothole/road-log functionality changed.
