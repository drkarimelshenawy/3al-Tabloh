# الدفعة 29 — التمييز بين إصدارات كتالوجات رينو ووثائق صيانة سيارات مصر MY2026

**22 نوفمبر 2026 — «ع التابلوه» Web/PWA — بيانات بحث فقط، لا دمج إنتاجي.**

## النتيجة الجديدة

فحصنا خمسة موديلات موجودة مسبقًا في سجل رينو مصر والتي [تظهر رسميًا على أنها موديلات 2026](https://renault.com.eg/brochures/brochures.html): Duster وKardian وAustral وMegane وTaliant. الماركة والموديلات **محسوبة أصلًا** ضمن الـ299 اسمًا؛ هذه الدفعة لا تضيف موديلًا أو سنة جديدة.

المهم هنا هو أن **تواريخ إصدارات دليل المستخدم ليست سنة موديل العربية**، وليست إثباتًا أن دليلًا عالميًا يشمل كود محرك/فتيس سيارة مصر. كذلك شروح شاشة عداد الصيانة ليست جدول تغيير قطع.

| السيارة المصرية MY2026 | الدليل الرسمي/الإصدار الذي وجدناه | سبب عدم اعتماد جدول صيانة |
|---|---|---|
| Duster | [الدليل 1 أبريل–25 أكتوبر 2026](https://www.user-manual.renault.com/en/notice/24320/explore)، ثم [دليل من 26 أكتوبر 2026](https://www.user-manual.renault.com/en/notice/34057/index) | يلزم ربط إصدار الدليل برقم المحرك وناقل الحركة المصريين، والحصول على دفتر صيانة القطع المطابق. [مواصفات مصر الحالية](https://renault.com.eg/cars/duster-p1311-ph1-en/overview.html) تقول 1.3 Turbo، 150hp، 7-speed automatic، بينما [صفحة مصرية أقدم](https://renault.com.eg/ar/cars/duster/index.html) تخص نسخة قديمة؛ لا تخلط بينهما |
| Kardian | [دليل رسمي من 21 يوليو 2026](https://www.user-manual.renault.com/en/content/renault-kardian-2/welcome-aboard-your-vehicle) | [باب التليين](https://www.user-manual.renault.com/en/content/renault-kardian-2/driving-0/running) يحيل فترات الصيانة إلى **دفتر صيانة مستقل**؛ مثال شاشة [30,000 كم/12 شهرًا](https://www.user-manual.renault.com/en/content/renault-kardian-2/getting-know-your-vehicle-0/trip-computer/journey-settings) ليس قاعدة تغيير زيت معتمدة |
| Austral | سجل البحث السابق يربط [دليل 15 يوليو 2025–11 يناير 2026](https://www.user-manual.renault.com/en/content/renault-austral). وُجد [إصدار عربي أحدث من 13 يوليو 2026](https://www.user-manual.renault.com/ar/content/renault-austral-2/alsyant) | **تعارض حداثة الرابط مسجَّل**: لا نعتبر الدليل القديم أحدث نسخة تلقائيًا، ولا نفترض أن إصدار يوليو 2026 مصري المحرك أو جدول صيانة مخصص |
| Megane | [دليل Megane Sedan من 4 نوفمبر 2026](https://www.user-manual.renault.com/en/notice/34424/index) | إصدار الدليل لا يثبت مطابقة فئة Megane المصرية MY2026 أو جدول صيانة قطع الغيار |
| Taliant | [الدليل من 26 مايو 2026](https://www.user-manual.renault.com/en/content/renault-taliant-2/welcome-aboard-your-vehicle) | دليل مستخدم رقمي، لكن جدول الصيانة المصري المطابق للمحرك/الفتيس لم يتحقق |

## الملفات المنتجة

- [سجل الأدلة JSON](../../data/maintenance-research/egypt-renault-manual-edition-gates-batch29.json): كل نسخة من الدليل بتاريخ بدايتها ونهايتها، مصدر سنة الموديل المصرية، وموانع الاعتماد
- [CSV للمراجعة](../../data/maintenance-research/egypt-renault-manual-edition-gates-batch29.csv): الصفوف الخمسة قابلة للفرز والمطابقة
- `tests/maintenance-egypt-renault-edition-gates-batch29.test.cjs`: اختبارات مصدرية تمنع ربط إصدار دليل بالموديل أو فترات صيانة بلا إثبات
- `tests/maintenance-egypt-renault-edition-csv-batch29.test.cjs`: يراجع التوافق بين JSON/CSV

## شروط القبول الفني — ما زالت ناقصة

1. وثيقة مصرية من الشركة أو الوكيل تُثبت **الجيل والمحرك وكوده والفتيس وكوده لكل فئة** حقيقية تباع MY2026
2. إصدار كتالوج المالك المناسب لـVIN أو النسخة المصرية وليس مجرد تاريخ نشر في موقع عالمي
3. دفتر أو جدول مصنع رسمي خاص بالسوق والمحرك والفتيس والسنة، ويحدد الفحص/الاستبدال/التنظيف والمواعيد بالكيلومترات والأشهر والاستعمال الشاق والعادي
4. مراجعة حقوق الاستخدام؛ الربط بالموقع الرسمي لا يمنح حق إعادة توزيع PDF
5. عدم استيراد أي موعد إلى التطبيق أو تفعيل تنبيه قبل اجتياز الفحص والاختبارات وتجربة ميدانية

**نتيجة هذه الدفعة:** خمسة سجلات موديلات بحثية مُراجعة، **صفر قواعد صيانة معتمدة جديدة، وصفر تذكيرات**. لم نعدّل فهرس الـ299/189 أو كود الإنتاج أو IndexedDB v6. ممنوع دمج فرع الأبحاث التاريخي كاملًا؛ ما زالت فيه ملفات `road-reports` الملغاة.
