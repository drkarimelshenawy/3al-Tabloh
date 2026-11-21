# الدفعة 03 — حصر موديلات جديدة في السوق المصري وإحالات كتالوجات الشركة

**التاريخ:** 21 نوفمبر 2026  
**المشروع:** «ع التابلوه» Web/PWA؛ فرع البيانات `data/maintenance-research-20261121` فقط، لا نشر للإنتاج ولا تغيير لبيانات المستخدم.

## نتيجة العمل
- أُضيفت **8 أسماء موديلات لم تُرصد في الدفعات السابقة** من صفحات الشركات الرسمية المصرية: **5 Kia + 2 Peugeot + 1 Jetour**.
- لا يوجد دليل مستقل من الصفحات التي راجعناها يثبت أنها موديلات **سنة 2025 أو 2026 تحديدًا** في مصر؛ جميعها مسجلة `pending_official_MY2025_MY2026_confirmation`، ولا تضاف إلى **مقام نسب تغطية MY2025/2026 المؤكد**.
- هناك **دليلان رقميان مباشرَان حسب الموديل من Kia** (K4 MY2026 للولايات المتحدة؛ Sportage NQ5 MY2026 إقليمي)، بالإضافة إلى **5 روابط بوابات/محددات أدلة** لسيارات Kia/Peugeot تحتاج اختيار وتأكيد النسخة. Jetour T2 ما زال دليل مالكه غير مثبت في هذه المراجعة.
- **6 بنود صيانة بحثية جديدة** من جدول Kia Sportage NQ5 الرقمي، تخص Smartstream G1.6 T-GDi أو البنود المشتركة، لكنها **غير معتمدة لسيارة مصرية** دون مطابقة سنة الموديل/المحرك والفتيس/المواصفات؛ **0 تنبيهات معتمدة**، **0 كتالوجات أُرفقت داخل التطبيق**.
- 8 ملفات سيارات موجودة في [JSON](../../data/maintenance-research/egypt-official-current-my-batch03.json) و[CSV](../../data/maintenance-research/egypt-official-current-my-batch03.csv)، مع اختبار `tests/maintenance-egypt-current-my-batch03.test.cjs`. لا يوجد حذف أو تعديل للدفعات السابقة.
- إذا جُمعت دفعات الحصر المستقلة حتى الآن بدون تداخل حسب الماركة/الموديل: **8 موديلات MY2026 مؤكدة سابقًا + 52 أسماء موديلات معروضة في مصر لكن السنة لم تثبت** (39 دفعة أولى + 5 دفعة ثانية + 8 هذه الدفعة). **هذه ليست قائمة كاملة بكل سيارات مصر**.

## ما توصلنا إليه من المصادر الرسمية

| الشركة | الموديل | دليل السوق المصري | كتالوج المالك | الصيانة التفصيلية |
|---|---|---|---|---|
| Kia | K4 | [Kia Egypt](https://www.kia.com.eg/models/The_K4) — 1.6 MPI/6AT أو 1.6T/8AT | [دليل Kia K4 2026 الأمريكي](https://ownersmanual.kia.com/full_webhelp/CL4/2026/en_US/index.html) **مرجع غير مطابق لمصر** | [جدول K4 الأمريكي](https://ownersmanual.kia.com/full_webhelp/CL4/2026/en_US/topics/t00729.html) — لا يُستخدم كتذكير مصري |
| Kia | Seltos | [Kia Egypt](https://www.kia.com.eg/models/The_Seltos) — 1.5 IVT و1.4T DCT | [بوابة Kia الرقمية](https://ownersmanual.kia.com/)؛ لم نثبت نسخة مصر | لا يوجد جدول مطابق معتمد |
| Kia | Sportage | [Kia Egypt](https://www.kia.com.eg/models/The_Sportage) — 1.6 Turbo GDI 7DCT | [دليل NQ5 MY2026 الإقليمي](https://ownersmanual.kia.com/full_webhelp/NQ5/2026/en_GB/topics/chapter8_4.html) | موجود إقليميًا؛ **فئة مصر والسنة غير متطابقتين بدليل مستقل بعد** |
| Kia | Sorento | [Kia Egypt](https://www.kia.com.eg/models/The_Sorento) | [بوابة Kia](https://ownersmanual.kia.com/)؛ المطابقة معلقة | غير معتمد |
| Kia | Carnival | [Kia Egypt](https://www.kia.com.eg/models/The_Carnival) | [بوابة Kia](https://ownersmanual.kia.com/)؛ المطابقة معلقة | غير معتمد |
| Peugeot | 3008 الجديدة | [Peugeot Egypt](https://www.peugeot-eg.com/ar/our-models/new-peugeot-3008/hybrid.html) — 1.6 THP 180 hp | [محدد دليل Peugeot الرسمي](https://public.servicebox.peugeot.com/APddb/index.html?lang=en)؛ اختيار دليل النسخة المصرية لم يكتمل | غير معتمد |
| Peugeot | 5008 الجديدة | [Peugeot Egypt](https://www.peugeot-eg.com/ar/our-models/new-peugeot-5008/hybrid.html) — 1.6 THP 180 hp / 6AT | [محدد دليل Peugeot الرسمي](https://public.servicebox.peugeot.com/APddb/index.html?lang=en)؛ لم تتأكد النسخة المصرية | غير معتمد |
| Jetour | T2 | [Jetour Egypt](https://jetouregypt.com/models/T2/) — 1.5 Turbo أو 2.0 Turbo | لم نجد دليل مالك مطابق | [صفحة ما بعد البيع](https://jetouregypt.com/after-sales-services/) عامة وليست جدول صيانة قطع مفصل |

## 6 قواعد مصنعية مستخرجة للبحث فقط — Kia Sportage NQ5 MY2026
**المصدر:** [دليل Kia الرقمي — فصل Scheduled maintenance](https://ownersmanual.kia.com/full_webhelp/NQ5/2026/en_GB/topics/chapter8_4.html). ليست «جدول الصيانة المعتمد لكيا Sportage مصر» دون مطابقة دقيقة.

| البند | العملية | الاستخدام | المرجع البحثي | القيد |
|---|---|---|---|---|
| زيت المحرك والفلتر Smartstream G1.6 T-GDi | R (تغيير) | عادي | 10,000 كم أو 12 شهرًا | أيهما أسبق |
| زيت المحرك والفلتر Smartstream G1.6 T-GDi | R (تغيير) | شاق | 5,000 كم أو 6 أشهر | أيهما أسبق |
| شمعات الاحتراق للمحرك نفسه | R | عادي | 70,000 كم | **لم يرد زمن محدد في هذه الخانة** |
| سائل التبريد | R | عادي | أول تغيير عند 180,000 كم أو 120 شهرًا؛ لاحقًا 30,000 كم أو 24 شهرًا | لا تخلط الأول بالتالي |
| فلتر هواء المحرك (Middle East) | R | عادي | 15,000 كم أو 12 شهرًا | جدول إقليمي؛ المطابقة معلقة |
| حالة بطارية 12V (Middle East) | I (فحص) | عادي | 10,000 كم أو 6 أشهر | لا تعتبر فحص البطارية تغييرًا لها |

لم نستخرج **C** (تنظيف) كقاعدة دورية محددة لعدم توفر بند مرتبط بمسافة مؤكدة، ولا نخترع واحدة. جميع القواعد مسجلة `approved_for_reminders:false`.

## فجوات ومتطلبات الدفعة التالية
1. توثيق سنة MY2025/MY2026 لكل موديل من الوكيل المصري بصيغة صريحة؛ وجوده في معرض 2026 وحده لا يثبت **MY2026**.
2. البحث عن دليل مالك مصر/K4 1.6 MPI و1.6 Turbo بانتقاء النسخة؛ **دليل الولايات المتحدة ليس البديل**.
3. مطابقة Sportage NQ5 MY2026 + 1.6 T-GDI 7DCT المصرية مع رقم المحرك ورقم الإصدار وتاريخ الإنتاج، ثم اعتماد أو استبعاد كل قاعدة.
4. الوصول لخطط الصيانة المفصلة من Peugeot Egypt للمحرك 1.6 THP (وليس فقط بروشور البيع أو بوابة المستندات).
5. Jetour T2: تحديد 1.5T مقابل 2.0T وسنة الموديل والكتالوج، ومصدر جدول الصيانة التفصيلي.
6. ملفات PDF تظل **روابط إلى الناشر فقط**؛ لا PDF محفوظ أو موزع دون ترخيص.

**الحواجز محفوظة:** لا تغيير في `main`، لا نشر Firebase/Cloudflare، لا تغيير في IndexedDB أو النسخ الاحتياطية، لا تفعيل تذكيرات.
