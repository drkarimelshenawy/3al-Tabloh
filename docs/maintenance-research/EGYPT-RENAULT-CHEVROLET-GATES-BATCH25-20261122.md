# دفعة 25 — حواجز مطابقة رينو وشيفروليه مصر 2026

**تاريخ الوصول: 22 نوفمبر 2026.** المشروع: «ع التابلوه» Web/PWA؛ فرع البيانات فقط. HEAD عند بدء القراءة: `c0ef9001201ff9e1851c86ca9e039d7806267151`. تمت قراءة README ونطاق السنوات وفهرس المصادر والدفعتين 23 و24.

تمت إعادة مراجعة **5 موديلات موجودة سابقًا** دون إضافتها ثانيةً إلى فهرس السوق. صفحات الشركات تؤكد MY2026 لكل منها؛ روابطها والحواجز التفصيلية محفوظة في [JSON الدفعة](../../data/maintenance-research/egypt-official-document-gates-batch25.json).

| السيارة | إثبات سنة الموديل | النقص الحاسم |
|---|---|---|
| Renault Duster | [الشركة الرسمية](https://www.renault.com.eg/brochures/brochures.html) | Official current 2026 brochure listing vs separate official 1.6L 4X2 older-generation-style vehicle page; do not attach that engine to MY2026. |
| Renault Kardian | [الشركة الرسمية](https://www.renault.com.eg/brochures/brochures.html) | MY2026 listed; direct Egypt-specific owner manual and maintenance schedule not established. |
| Renault Austral | [الشركة الرسمية](https://www.renault.com.eg/brochures/brochures.html) | MY2026 listed; no Egypt exact powertrain/gearbox service document established. |
| Chevrolet Captiva petrol | [الشركة الرسمية](https://www.chevroletarabia.com/eg-ar/cars/captiva) | MY2026 explicitly advertised; manual page is a selector, not a resolved PDF. No component service table. |
| Chevrolet Captiva EV | [الشركة الرسمية](https://www.chevroletarabia.com/eg-ar/electric/2026-captiva-ev) | EV is distinct from petrol Captiva; 5-year/150,000km warranty is not a component service interval. |

## تعارض حقيقي ينبغي منعه
صفحة [Renault Duster المصرية القديمة/غير محددة السنة](https://www.renault.com.eg/ar/cars/duster/index.html) تصف محرك **1.6L 4X2**؛ بينما [قائمة رينو الحالية](https://www.renault.com.eg/brochures/brochures.html) تعرض Duster MY2026. لا يوجد دليل في الصفحتين يسمح بترحيل مواصفات 1.6L أو جدول صيانتها إلى نسخة 2026. هذا **تعارض في ربط صفحات الأجيال، وليس إثباتًا بأن محرك 2026 يساوي أو يخالف 1.6L**.

## الفصل بين الوثائق
[محدد أدلة شيفروليه مصر](https://www.chevroletarabia.com/eg-ar/owners-manual) ليس PDF محددًا؛ [كابتيفا البنزين 2026](https://www.chevroletarabia.com/eg-ar/cars/captiva) و[كابتيفا EV 2026](https://www.chevroletarabia.com/eg-ar/electric/2026-captiva-ev) طرازان مختلفان. ضمان EV **5 سنوات/150,000 كم** ليس فترة تغيير أي قطعة. صفحات المبيعات وكتيبات التسويق ليست دليل مالك أو جدول صيانة.

لم يُعثر في هذه المراجعة على رابط مباشر جديد موثّق لدليل مالك مصري مطابق أو جدول صيانة تفصيلي لهذه النسخ، ولذلك لم تُفحص صفحات PDF ولم تُستخرج فترات I/R/C أو أول 1000 كم أو عادي/شاق أو أشهر/كم. قيم المحرك والفتيس والجيل غير المؤكدة محفوظة null، لا افتراضات. **صفر أدلة مطابقة جديدة، صفر جداول مطابقة جديدة، صفر تذكيرات معتمدة.**

آخر إجمالي فهرس مقروء: **299 اسم موديل؛ 9 MY2025، 32 MY2026، 258 سنة غير محسومة** (تشمل سجلًا خارج النطاق MY2023). عدد روابط دليل/بوابة مالك بالفهرس **25**، وروابط وثائق الصيانة على مستوى الاسم **31**، وليست أعدادًا معتمدة للمطابقة. لا تغيير للبيانات التاريخية أو main أو الإنتاج أو IndexedDB، ولا نسخ PDF معاد نشرها.
