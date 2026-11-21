# «ع التابلوه» — صيانة السيارات: قاعدة البحث المستقلة
**بدأت:** 2026-11-21. **الفرع:** `data/maintenance-research-20261121`.
هذا الفرع للبحث وتوثيق الصيانة فقط؛ **لا ينشر شيئًا على Firebase/Cloudflare** ولا يعدّل IndexedDB أو سجل صيانة المستخدم.

## الدفعة الأولى
- 10 روابط PDF لجداول شيري مصر (الوكيل المحلي)، موثقة بصفحة المصدر الرسمية.
- 10 روابط رسمية لكتيبات MG Middle East؛ ملفات PDF كبيرة، ولذلك لم يكتمل فحص محتواها.
- 3 روابط رقمية لصيانة Hyundai Elantra CN7 2025، Kia Forte BDm 2024، Kia Niro SG2 2025.
- المصدر الرئيسي: [فهرس المستندات](../../data/maintenance-research/source-index-v1.json).
- قاعدة v0.2 البحثية تحتوي 24 ملف سيارة، و56 قاعدة لها مصادر، و27 مصدرًا (تتضمن فصولًا إضافية لهيونداي). أُودِع [فهرس المصادر](../../data/maintenance-research/source-index-v1.json) و[الـ56 قاعدة المختصرة](../../data/maintenance-research/rules-batch01.json) واختبار سلامتها في الفرع. يوجد أيضًا تصدير مستقل موسع بصيغة JSON/CSV؛ لا يوجد أي دمج إلى الإنتاج.
- **صفر فئات معتمدة نهائيًا للتذكيرات**؛ يجب فحص سنة الصنع، الجيل، المحرك، الفتيس، السوق، وظروف القيادة.

## قواعد استخراج البيانات
1. أولوية دليل المالك/جدول الوكيل المصري، ثم دليل الشركة لسوق الشرق الأوسط، ثم مصادر أخرى كمراجع فقط.
2. افصل فحص (I) عن تغيير (R) وعن تنظيف (C)، وافصل صيانة أول 1,000 كم عن الصيانة الدورية.
3. لا تستنتج زمنًا من الكيلومترات، ولا تنسب جداول محرك أو بلد إلى آخر.
4. لا تعتبر فترات زيارة الخدمة العامة مثل MG بديلًا لجدول تغيير كل قطعة.
5. احفظ رابط المصدر وتاريخ المراجعة ونطاق المركبة وأي تعارض؛ حال النص مبهم: `review_required`.
6. امنع الاستيراد إلى التطبيق أو تفعيل تنبيه تلقائي قبل المطابقة والاختبارات.
7. لا تُضمّن نسخ PDF محفوظة محليًا بدون ترخيص يسمح بإعادة النشر.

## خطة الدفعات التالية
- Chery: استكمال مطابقة الفئات والمحركات والسنوات وحالات CVT/DCT، خصوصًا eQ7.
- MG: استخراج جداول القطع من الكتالوجات المباشرة إذا أمكن فحصها وتحقيق نطاق كل نسخة.
- Hyundai/Kia: توسيع موديلات مصر عبر المصادر الرسمية.
- Toyota Corolla, Nissan Sunny/Sentra, Chevrolet Optra, Renault Logan/Duster: البحث عن جدول محلي رسمي قبل الاستدلال بأي فترة.
- استكمال الفهرس نحو جميع ماركات/طرازات التطبيق تدريجيًا، مع حالة `unavailable` حين لا يوجد جدول معتمد.

**مهم:** هذا المشروع «ع التابلوه» Web/PWA مختلف عن تطبيق Android القديم «تابلوه».

## فهرس موديلات مصر 2025–2026 (21 نوفمبر 2026)

- [دفعة حصر السوق الأولى: 8 موديلات موديل 2026 مؤكدة رسميًا + 39 موديلًا ظاهرًا في قوائم مصر لكن سنة الموديل غير مثبتة](EGYPT-MARKET-MODEL-ROSTER-BATCH01-20261121.md).
- [بيانات JSON قابلة للتحقق](../../data/maintenance-research/egypt-market-model-roster-2025-2026-batch01.json) و[CSV للفرز](../../data/maintenance-research/egypt-market-model-roster-2025-2026-batch01.csv).
- خمسة أدلة مالك من موقع Renault الرسمي، لكن لم تُثبت مطابقة المحركات/التجهيزات المصرية؛ **صفر جداول مطابقة نهائيًا وصفر تنبيهات معتمدة** لهذه الدفعة.
- وجود سيارة بقائمة البيع لا يثبت سنة موديل 2025/2026، وبروشور التسويق لا يساوي دليل المالك أو جدول الصيانة.

## دفعة بحث السوق المصري 02 — MG وسوزوكي
- [تقرير خمس سيارات جديدة في قوائم السوق المصري، مع تعليق إثبات سنة 2025/2026](EGYPT-CURRENT-MY-BATCH02-20261121.md) و[JSON](../../data/maintenance-research/egypt-official-current-my-batch02.json).
- ثلاثة روابط أدلة مالك MG إقليمية موجودة سابقًا، ولا تزال مطابقة مصر/السنة/المحرك/الفتيس معلقة؛ Suzuki Dzire وSwift بلا دليل مالك رسمي موثق في هذه الدفعة.
- **0 موديلات جديدة مؤكدة سنة 2025/2026؛ 0 جداول مصرية مطابقة؛ 0 تنبيهات.**

## دفعة بحث السوق المصري 03 — كيا، بيجو، جيتور
- [حصر 8 موديلات جديدة ضمن قوائم السوق المصري، مع تعليق إثبات موديل سنة 2025/2026](EGYPT-CURRENT-MY-BATCH03-20261121.md)؛ [JSON](../../data/maintenance-research/egypt-official-current-my-batch03.json) و[CSV](../../data/maintenance-research/egypt-official-current-my-batch03.csv).
- رابطان لدليلي Kia رقميين حسب الموديل و5 روابط بوابات/محددات للكتالوجات، كلها لم تُثبت بعد ملاءمتها النهائية لنسخ السوق المصري.
- 6 قواعد صيانة مرجعية من Kia Sportage NQ5 2026 (تغيير/فحص، عادي/شاق، وفرق التبريد الأولي والمتكرر)؛ جميعها غير معتمدة للتذكيرات.
- إجمالي ما رُصد بالدفعات الثلاث دون تداخل الأسماء: **8 موديلات سنة 2026 مؤكدة، و52 موديلًا معروضًا بمصر لكن سنة 2025/2026 لم تُثبت**. لا يجوز اعتبار هذا إجمالي كل السوق المصري.

## دفعة 04 — تجميع موحد قابل للفرز (21 نوفمبر 2026)
- [فهرس موحد للسيارات المرصودة: 68 اسم موديل (10 مثبتة MY2026 و58 بحاجة لسنة معتمدة)](../../data/maintenance-research/egypt-market-maintenance-coverage-v1.json)؛ [CSV](../../data/maintenance-research/egypt-market-maintenance-coverage-v1.csv).
- [دفعة 04](EGYPT-CURRENT-MY-BATCH04-20261121.md): Chevrolet Spark EUV MY2026 ببروشور رسمي شوهد غلافه، وCaptiva EV 2026 بصفحة الشركة المصرية؛ إضافة ستة موديلات MG مع سنة غير مثبتة، دون خلط EV بالبنزين.
- [تفصيل ميجان مصر 2026 إلى 3 فئات](../../data/maintenance-research/egypt-renault-megane-2026-trims.json) للمحرك/الفتيس بدون مضاعفة عدد أسماء الموديلات. لا توجد موافقة على التنبيهات الآلية لأي نسخة حتى الآن.

## تصحيح ربط المستندات الرسمية لشيري — 21 نوفمبر 2026
- [تقرير وصلة المستندات](CHERY-DOCUMENT-LINKAGE-20261121.md): تسعة جداول صيانة من موقع شيري مصر وخمسة كتالوجات مالك رسمية مرتبطة بأسماء موديلات الرصد، مع بقاء السنة والمحرك والفتيس قيد المطابقة.
- [فهرس الوصلات JSON](../../data/maintenance-research/egypt-chery-official-document-linkage-v1.json). لم تُعتمد أي قاعدة للتذكيرات.

## تقدم مؤكد: Hyundai Elantra AD FL موديل 2025
- [إثبات سنة الموديل وجدول الجيل](HYUNDAI-ELANTRA-AD-FL-2025-20261121.md)، و[JSON بالبراهين والتسعة بنود](../../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-evidence.json)، و[CSV للقواعد](../../data/maintenance-research/egypt-hyundai-elantra-ad-fl-2025-rules.csv).
- تم التحقق بصريًا من صفحتي جدول الصيانة المصري، لكن **دليل المالك 2025 وكود المحرك/فتيس النسخة وإصدار الجدول المطابق ما زالوا غير مثبتين**؛ الحزمة بحثية وليست تنبيهات معتمدة.
- فهرس 68 موديلًا أصبح: **10 موديلات 2026 + 1 موديل 2025 + 57 تنتظر إثبات سنة الموديل**.

## دفعة Hyundai Egypt 05 + تعارض Optra 2026/2027
- [تقرير معاينة PDF ومطابقة الموديلات](EGYPT-MAINTENANCE-BATCH05-20261121.md)، [بيانات 8 روابط و18 قاعدة](../../data/maintenance-research/egypt-hyundai-official-batch05.json)، [CSV](../../data/maintenance-research/egypt-hyundai-official-batch05-rules.csv).
- جداول الوكيل مرتبطة بأسماء الموديلات فقط. 6 مستندات فُحصت بصريًا، و2 غير مفتوحين في الجولة الحالية؛ ما زالت سنة 2025/2026 والمحركات/الفتايس غير مطابقة.
- [تعارض Chevrolet Optra 2026/2027](../../data/maintenance-research/egypt-chevrolet-optra-official-2026-2027-conflict.json) سجل مستقل، من غير احتسابها كموديل جديد معروض مؤكد.
- **68 اسمًا، 10 موديلات MY2026 و1 MY2025 و57 قيد التحقق، صفر قواعد صيانة معتمدة للتذكيرات.**

## دفعة 06 — أربعة موديلات مصرية MY2026، Kardian 2 وCaptiva
- [تقرير عربي](EGYPT-MAINTENANCE-BATCH06-20261121.md)، [JSON](../../data/maintenance-research/egypt-official-eligible-my2026-batch06.json)، [CSV](../../data/maintenance-research/egypt-official-eligible-my2026-batch06.csv).
- العثور على إصدار دليل Renault Kardian 2 الرسمي (21 يوليو 2026–الآن) ورابط PDF مباشر إنجليزي؛ تعذر فتح PDF الكبير بصريًا. **لا يثبت مطابقة نسخة مصر أو برنامج صيانتها**.
- Captiva 2026: بروشور بيع مصري رسمي يحدد محرك 1450cc turbo وCVT؛ لم يُعثر على دليل المالك المطابق عبر محدد شيفروليه. Captiva EV دليلها كذلك غير محدد.
- تحذير: 30,000كم/12شهرًا المعروضة في شاشة Renault مثال لعداد الصيانة وليست قاعدة صيانة معتمدة؛ الشركة تشير لوثيقة صيانة منفصلة. **صفر فترات جديدة، صفر تنبيهات معتمدة**.

## MY2026 مرسيدس — مصدر سيارات جاهزة للبيع
- [تقرير موثق لخمسة أسماء موديل 2026 وست نسخ محددة](EGYPT-MERCEDES-MY2026-STOCK-20261121.md)؛ [أدلة XML/JSON المنظمة](../../data/maintenance-research/egypt-mercedes-official-MY2026-stock.json).
- الفرق الحاسم: CLA 200 موديل 2026 لها C118 1332cc وC178 1499cc؛ ممنوع جدول صيانة واحد للجميع. موديلات MY2027 مستبعدة.
- سجل السوق الموحد v2 بعد الدفعة: **106 موديلات اسمية، 16 بسنة MY2025/2026 مؤكدة، 90 سنة معلقة**، وجميع التذكيرات غير مفعلة.

## المسح الشامل (21 نوفمبر 2026) — الفرق بين جرد المصادر والاعتماد
- [التقرير الشامل لجميع ملفات الكتالوج والسوق المصري](EGYPT-FULL-MARKET-CENSUS-20261121.md)؛ 88 ماركة و1,713 سجل جيل تم جردها، منها 879 جيل انتهى نطاقه قبل 2025 بحسب كتالوج المشروع.
- [فهرس السوق المصري 106 أسماء](../../data/maintenance-research/egypt-official-showroom-master-v2.json)، 16 سنة موديل 2025/2026 مثبتة، 90 قيد إثبات السنة. [ملخص التغطية المصنف](../../data/maintenance-research/egypt-market-coverage-scorecard-v1.json) و[تقرير ماركات CSV](../../data/maintenance-research/egypt-market-coverage-scorecard-v1.csv).
- [شانجان مصر: 6 مصادر جداول صيانة، 16 بند مراجعة](../../data/maintenance-research/egypt-changan-official-service-batch07.json)، و[مرسيدس MY26: 5 موديلات/6 نسخ مؤكدة من مخزون الشركة](../../data/maintenance-research/egypt-mercedes-official-MY2026-stock.json).
- **البيانات المفقودة لم تُخترع**؛ لا جداول كاملة معتمدة ولا تذكيرات مفعلة من أي مصادر غير متطابقة مع السنة/المحرك/الفتيس.

## دفعة 09 — MY2026 مرسيدس وتوثيق الفتيس والمحرك في مصر
- [تقرير ومصادر الدفعة 09](EGYPT-MANUFACTURER-VARIANTS-BATCH09-20261121.md): إضافة GLE وGLC وS-Class إلى موديلات مرسيدس 2026 المصرية المؤكدة. [JSON مرسيدس](../../data/maintenance-research/egypt-mercedes-additional-MY2026-stock.json)؛ [10 نسخ من 8 موديلات شائعة](../../data/maintenance-research/egypt-egyptian-variant-evidence-batch09.json).
- فهرس 109 أسماء: **18 MY2026 و1 MY2025 و90 معلّقة**. الفئات والمواصفات لا تثبت صلاحية جدول الصيانة ولا تتيح التذكير قبل دليل مطابق.

## قائمة موانع الاعتماد لكل موديل مؤهل MY2025/2026
- [19 سيارة مؤهلة سنة موديل رسميًا مع موانع الاعتماد مرتبة بالأولوية](EGYPT-ELIGIBLE-APPROVAL-GATES-20261121.md)؛ [JSON](../../data/maintenance-research/egypt-eligible-approval-gates-v1.json) و[CSV](../../data/maintenance-research/egypt-eligible-approval-gates-v1.csv).
- الفصل الإلزامي بين **دليل مالك رقمي** و**بوابة اختيار دليل** و**جدول صيانة للجيل**، ثم مطابقة MY/المحرك/الفتيس واختبار I/R/C. لا أي تذكيرات آلية.

## دفعة 10 — Chery Egypt: تدقيق بصري للمحركات والجداول
- [تقرير الست سيارات](EGYPT-CHERY-VISUAL-VARIANT-BATCH10-20261121.md)؛ [JSON](../../data/maintenance-research/egypt-chery-visual-matching-batch10.json)، [CSV لـ18 بندًا بحثيًا](../../data/maintenance-research/egypt-chery-visual-matching-batch10.csv).
- تمييز **Tiggo 9 T28 PHEV** و**Tiggo 7 Pro CVT** عن **Tiggo 7 Pro Max Wet DCT**. رُوجعت بصريًا ست صفحات جداول صيانة رسمية؛ سنة MY2025/2026 وأدلة المالك الخاصة بالنسخ لم تثبت بعد، والتذكيرات تظل غير مفعلة.

## فهرس قواعد الصيانة البحثية الموحد (21 نوفمبر 2026)
- [تقرير 144 بندًا في 7 مصادر](EGYPT-UNIFIED-RULE-INDEX-20261121.md)، [JSON](../../data/maintenance-research/egypt-maintenance-rule-index-v1.json)، [CSV](../../data/maintenance-research/egypt-maintenance-rule-index-v1.csv). فهرس منفصل عن الواجهة، كل قاعدة `approved_for_reminders:false`، وتبقى الوثيقة الأصلية المرجع لأي تغيير.

## دفعة 11 (21 نوفمبر 2026) — 33 اسمًا جديدًا من Mitsubishi/CUPRA/Volkswagen/SEAT/Opel/Honda/Suzuki
- [التقرير العربي](EGYPT-MULTIBRAND-BATCH11-20261121.md)، [JSON للمصادر والنسخ](../../data/maintenance-research/egypt-multibrand-models-MY2025-2026-batch11.json).
- 142 اسمًا مرصودًا و27 اسمًا موديل 2025/2026 مثبَتًا و115 معلقة. 8 أسماء تم إثبات سنة موديلها في هذه الدفعة؛ Swift القديمة لم تتكرر.
- [قائمة موانع اعتماد الصيانة لكل الـ27](../../data/maintenance-research/egypt-eligible-approval-gates-v1.json). Mitsubishi خدمة اختيار حسب الموديل **وليست جداول PDF مستخرجة**؛ التذكيرات صفر.
- توثيق خطر ربط Renault Duster MY2026 1.3 Turbo/7AT بصفحة مصرية قديمة 1.6L؛ ممنوع إسناد جداول الجيل القديم.

## دفعة 12 — بقية الشركات المصرية (21 نوفمبر 2026)
- [تقرير المصادر والموديلات](EGYPT-BRAND-EXPANSION-BATCH12-20261121.md)، [JSON للأدلة](../../data/maintenance-research/egypt-additional-official-brands-batch12.json).
- أُضيف **114 اسم موديل جديدًا عبر 23 مصدر شركة مصري**، فصار [فهرس السوق](../../data/maintenance-research/egypt-official-showroom-master-v2.csv) يحتوي 256 اسمًا و45 ماركة. سنة MY2025 مثبتة لـ4 وMY2026 لـ28، و224 اسمًا ما زالت السنة معلقة.
- بوابات أدلة Skoda وVolvo لا تعتبر ملفات مالك مطابقة حتى اختيار السنة والمحرك؛ 0 جداول معتمدة، 0 تذكيرات مفعلة.

## دفعة 13 — مراجعة 5 سيارات مؤهلة ومصدر Volvo XC60 2026
- [التقرير](EGYPT-EXACT-FITMENT-CANDIDATE-BATCH13-20261121.md) و[سجل JSON](../../data/maintenance-research/egypt-exact-fitment-candidate-review-batch13.json). دليل XC60 2026 الرسمي البريطاني مرشح فقط، لا يثبت صلاحية مصر؛ صفحة الدعم المصرية لا تحتوي جدولًا تفصيليًا. صفر اعتماد جديد.

## دفعة 13 — 8 ماركات إضافية و32 موديلًا (21 نوفمبر 2026)
- [تقرير أسماء ومصادر الماركات الجديدة](EGYPT-REST-BRANDS-BATCH13-20261121.md) و[بيانات المصدر](../../data/maintenance-research/egypt-rest-brands-batch13.json).
- إجمالي الرصد وقت الدفعة 288 اسمًا من 53 ماركة، منها 6 MY2025 و29 MY2026، و253 سنة معلّقة. Porsche 911 MY2025 تخص GT3 RS فقط، وMacan MY2026 بنزين فقط؛ DFSK E5/E5 Plus موديل 2027 مستبعدان.
- الاختبارات تتحقق من عدم تكرار السيارات وتعطيل كل تذكير غير مطابق؛ بيانات الكتالوج ليست دليل صيانة معتمدًا.

## دفعة 16 — BYD F3 2025 وHaval Jolion وماركات Mazda/AVATR (21 نوفمبر 2026)
- [التقرير العربي والمصادر](EGYPT-GAP-CLOSURES-BATCH16-20261121.md)، [بيانات الفحص و21 قاعدة بحثية](../../data/maintenance-research/egypt-gap-closures-batch16.json).
- **296** اسمًا من **55** ماركة؛ **8 MY2025** و**29 MY2026**؛ **258 موديلًا سنة مجهولة + BYD L3 MY2023 خارج النطاق**. [الفهرس CSV](../../data/maintenance-research/egypt-official-showroom-master-v2.csv).
- BYD مصر [F3 MY2025](https://bydegypt.com/en/byd-f3/) ولها [جدول F3/L3 مانيوال/أوتوماتيك](https://bydegypt.com/en/maintenance/) لكن تطابق نسخة 2025 لم يثبت؛ [Haval Jolion CKD PDF](https://www.greatwall.eg/media/maintenance_schedules/HAVAL-JOLION-CKD-update_1.pdf) مربوط بجيل Facelift لا Jolion Pro 2025.
- **165** عملية بحثية في [الفهرس الموحد](../../data/maintenance-research/egypt-maintenance-rule-index-v1.json)، **صفر معتمد للتذكيرات**.

## دفعة 17 — Peugeot MY25/26 و5 جداول Haval Egypt
- [تقرير الأدلة والمطابقة](EGYPT-PEUGEOT-HAVAL-BATCH17-20261121.md)؛ [بيانات الموديلات و24 قاعدة](../../data/maintenance-research/egypt-peugeot-haval-batch17.json).
- 4 أسماء Peugeot سنة موثقة دون زيادة العدد، 5 ملفات Haval فُحصت بصريًا منها 4 روابط جديدة في الفهرس؛ **V7 HEV ليست PHEV** و**H6 DHT != H7 DHT**.
- [فهرس الصيانة الموحد](../../data/maintenance-research/egypt-maintenance-rule-index-v1.json): **189 بندًا بحثيًا، صفر معتمد**.
- الرصد: 296 اسمًا، **9 MY2025 و32 MY2026 و255 null** (واحد منهم BYD L3 موديل 2023 خارج النطاق). لا تغيير على الموقع المنشور.

## دفعة 18 — 13 نسخة محرك ونظام دفع من Nissan وMG وCitroën مصر
- [التقرير الفني من مواقع الوكلاء](EGYPT-POWERTRAIN-DIFFERENCES-BATCH18-20261121.md)، [JSON](../../data/maintenance-research/egypt-powertrain-differences-batch18.json)، [CSV](../../data/maintenance-research/egypt-powertrain-differences-batch18.csv).
- أنظمة e-POWER موتور كهربائي بعجلات ومحرك بنزين كمولّد، وMG RX9 بنظام PHEV+DHT، وCyberster كهربائية بالكامل. لا تعميم للزيت والبوجيهات بين المحركات.
- سنة MY2025/2026 غير مثبتة لهذه الفئات الـ13؛ بيانات النسخ ليست جداول صيانة. مجموع الرصد والأعوام لم يتغير، والتذكيرات صفر.

## Batch 23 — Toyota 3 commercial vehicles + 9 transmission/engine grade records (2026-11-21)
- [Research & conflict report](EGYPT-TOYOTA-NISSAN-BATCH23-20261121.md), [provenance/variant JSON](../../data/maintenance-research/egypt-toyota-nissan-variants-batch23.json), [grade CSV](../../data/maintenance-research/egypt-toyota-nissan-variants-batch23.csv).
- Roster: **299 models, 55 makes**, 9 MY2025, 32 MY2026, 258 pending/out-of-scope null. Toyota **ACE / Hiace / Coaster** added from official Egypt new-car listing without guessing year. Nissan Sunny MT vs 4AT, Magnite CVT and Toyota diesel manual vs automatic separate. No new approved schedules or reminders.

## الدفعة 33 — Renault Boreal MY2026 ومراجعة تعارضات المصدر
- [التقرير العربي](EGYPT-RENAULT-BOREAL-BYD-LOCALE-BATCH33-20261122.md) و[البيانات البحثية JSON](../../data/maintenance-research/egypt-renault-boreal-locale-discrepancy-batch33.json).
- رصد Boreal 2026 جديد: **300 اسم من 55 ماركة، 9 MY2025 و33 MY2026 و258 بدون سنة مثبتة/خارج النطاق**. رصد صفحة رينو العربية القديمة وعنوان BYD F3 80k غير المنسجم؛ **0 موافقات للتذكيرات**.

## الدفعة 34 — محركات وفتايس رينو MY2026
- [تقرير 5 موديلات و6 نسخ](EGYPT-RENAULT-POWERTRAIN-BATCH34-20261122.md) و[بيانات رسمية بحثية](../../data/maintenance-research/egypt-renault-powertrain-evidence-batch34.json): فصل Boreal 1.3 6DCT عن Duster 1.3 7AT، وKardian/Taliant CVT، وMegane CVT مقابل Wet DCT، مع عزل دليل Boreal Latam عن مصر. المجموع 300 اسم، **صفر تذكيرات معتمدة**.
