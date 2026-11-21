# دفعة 06 — فحص أربعة موديلات مصرية مؤكدة MY2026 (21 نوفمبر 2026)

**المشروع:** «ع التابلوه» Web/PWA، الفرع البحثي فقط.

هذه الدفعة **لا تزيد عدد السيارات**؛ راجعت أربع سيارات موجودة بالفعل وتأكدت من الإعلان الرسمي المصري لسنة الموديل. الأهم العثور على **إصدار جديد من دليل Renault Kardian**، مع منع تحويل أمثلة لوحة العدادات إلى فترات صيانة.

| السيارة | دليل العرض المصري MY2026 | دليل المالك | جدول صيانة مطابق | اعتماد التذكير |
|---|---|---|---|---|
| Renault Kardian | [Renault Egypt](https://renault.com.eg/brochures/brochures.html) | [Kardian 2 إصدار 21/07/2026](https://www.user-manual.renault.com/en/content/renault-kardian-2) + [PDF مباشر](https://www.user-manual.renault.com/sites/renault/files/GUI_NU_REN_HJF_1563_5_0_LHD_PRNT-en-GB.pdf) | مفقود | لا |
| Renault Duster | [Renault Egypt](https://renault.com.eg/brochures/brochures.html) | [دليل الشركة السابق](https://www.user-manual.renault.com/en/notice/34057/explore) | مفقود | لا |
| Chevrolet Captiva | [Chevrolet Egypt](https://www.chevroletarabia.com/eg-en/cars/captiva) | [بوابة اختيار دليل المالك فقط](https://www.chevroletarabia.com/eg-en/owners-manual) | مفقود | لا |
| Chevrolet Captiva EV | [Chevrolet Egypt](https://www.chevroletarabia.com/eg-ar/electric/2026-captiva-ev) | [بوابة اختيار دليل المالك فقط](https://www.chevroletarabia.com/eg-ar/owners-manual) | مفقود | لا |

## فحص المصدر والنسخة
- Kardian: [صفحة PDF الرسمية](https://www.user-manual.renault.com/en/notice/30917/pdf) كشفت رابط PDF مباشر إنجليزي حجمه ~14.4MB؛ تعذر فتح محتواه بصريًا في البحث، **فلا نستخرج منه فترات**. النسخة الإلكترونية توضح تاريخ صلاحية الإصدار 21/07/2026 إلى اليوم، وليس سنة موديل السيارة المصرية.
- [فصل لوحة العدادات](https://www.user-manual.renault.com/en/content/renault-kardian-2/getting-know-your-vehicle-0/trip-computer/journey-settings) يعرض أمثلة `Service in 30 000 Km/12 months` و`Oil change in 30 000 Km/12 months` ثم يصرح أن فترة الصيانة مستقلة عن برنامج الصيانة الحقيقي وأن المرجع **وثيقة صيانة السيارة المنفصلة**؛ لذلك **صفر قواعد جديدة**، لا استبدال ولا فحص ولا تنظيف.
- [بروشور Captiva 2026 المصري](https://www.chevroletarabia.com/content/dam/chevrolet/middle-east/egypt/english/index/cars/2026-captiva/Captiva-brochure-2026.pdf) يثبت محرك 1450cc تيربو أربع أسطوانات وCVT (148 حصان) لفئة Premier، لكنه **بروشور بيع** وليس كتالوج مالك أو جدول صيانة. المطابقة الدقيقة للسوق والفئة لم تكتمل.
- Captiva EV المصرية 2026: سيارة كهربائية 201 حصان؛ لا نستنتج غياب صيانة الفرامل/السوائل/الإطارات من غياب محرك احتراق.
- لم يتم فتح PDF كتالوج كابتيفا من محدد سنة/موديل شيفروليه؛ بوابة الاختيار وحدها ليست `official_manual_found`.

## الحالة
- 4 موديلات مصرية 2026 كانت مؤكدة بالفعل؛ **0 موديلات جديدة، 1 دليل إصدار 2026 إلكتروني جديد مع رابط PDF رسمي، 0 جداول صيانة مصرية مطابقة، 0 تنبيهات**.
- بقيت إحصاءات الفهرس: **68 اسمًا، 10 مؤكد 2026، 1 مؤكد 2025، 57 غير محسومة السنة**.
- الملفات: [JSON](../../data/maintenance-research/egypt-official-eligible-my2026-batch06.json)، [CSV](../../data/maintenance-research/egypt-official-eligible-my2026-batch06.csv)، واختبار رفض اعتماد أمثلة لوحة العدادات.
- بيانات المستخدمين والموقع و`main` وملفات PDF الأصلية لم تتغير؛ لا إعادة نشر ملفات.

## المتبقي
مستند الصيانة المحلي المنفصل لـKardian، التحقق من مطابقة جيل Kardian 2 المصري والمحرك والفتيس، اختيار ملف Captiva/EV الفعلي من بوابة شيفروليه، ومطابقة أرقام الفصول/صفحات PDF بعد إمكان فحصها.
