# دفعة 17 — إثبات بيجو 2025/2026 وجداول هافال المصرية
**التاريخ:** 2026-11-21 • **الفرع:** data/maintenance-research-20261121 • المشروع Web/PWA «ع التابلوه».

## ترقية سنة الموديل بأدلة مصرية أصلية — 4 سيارات موجودة أصلًا
| السيارة | السنة المثبتة | المصدر الرسمي | مطابقة الصيانة |
|---|---:|---|---|
| Peugeot 2008 | 2026 | [بروشور الشركة المصرية](https://www.peugeot-eg.com/content/dam/peugeot/egypt/brochures/2025/2008-Brochure.pdf) | غير معتمدة |
| Peugeot 3008 | 2026 | [بروشور الشركة المصرية](https://www.peugeot-eg.com/content/dam/peugeot/egypt/brochures/2025/All-New-3008-Brochure.pdf) | غير معتمدة |
| Peugeot 5008 | 2025 | [بروشور الشركة المصرية](https://www.peugeot-eg.com/content/dam/peugeot/egypt/brochures/2025/All-New-5008-Brochure.pdf) | غير معتمدة |
| Peugeot 408 | 2026 | [بروشور الشركة المصرية](https://www.peugeot-eg.com/content/dam/peugeot/egypt/brochures/2025/40-Brochure.pdf) | غير معتمدة |
**408:** بروشور 2026 موجود؛ لكن [بروشور أحدث 408 FL يذكر MY2027](https://www.peugeot-eg.com/content/dam/peugeot/egypt/new-408/_NEW408FLBrochure.pdf)، لذا لا نعُد 408 MY2026 مخزونًا جديدًا حاليًا إلا بتأكيد رسمي. Peugeot 2008 2026: 1.2L و6AT وفق بروشور البيع؛ Peugeot 3008 2026: 1.6THP 180hp. هذه **مواصفات بيع وليست دليل مالك أو جدول صيانة**.

## جداول صيانة منشورة من هافال مصر — 5 جداول مفحوصة بصريًا
| السيارة | اسم المستند | PDF مصر | ملاحظات المطابقة |
|---|---|---|---|
| Haval V7 | V7-B26 HEV 4B15M+DHT+2WD/4WD | [PDF](https://greatwall.eg/media/maintenance_schedules/Haval_V7_HEV.pdf) | HEV_only_not_PHEV |
| Haval H7 HEV | H7 HEV | [PDF](https://greatwall.eg/media/maintenance_schedules/H7-HEV...pdf) | HEV_only |
| Haval H6 HEV | H6 HEV | [PDF](https://greatwall.eg/media/maintenance_schedules/H6-HEV30.pdf) | HEV_only |
| Haval Jolion Facelift | JOLION CKD | [PDF](https://www.greatwall.eg/media/maintenance_schedules/HAVAL-JOLION-CKD-update_1.pdf) | CKD_facelift_MY_unconfirmed_AT_vs_7DCT_label_conflict |
| Haval New H6 | New H6 | [PDF](https://greatwall.eg/media/maintenance_schedules/HAVAL_NEW_H6.pdf) | 7DCT_site_vs_AT_PDF_wording_unresolved |
4 روابط جديدة مرتبطة بالأسماء الموجودة، وJolion Facelift رابطها موجود من قبل. لا إثبات لسنة موديل 2025/2026 للخمسة. **Jolion Pro MY2025 اسم منفصل ولم ننسخ إليه جدول Facelift.**

## 24 بندًا جديدًا مستقاة من النصوص الأصلية داخل PDF
- H6 HEV: DHT fluid **60,000 كم أو 36 شهرًا**، تبريد محرك **40,000 كم أو 24 شهرًا**، وتبريد منظومة البطارية/الموتور **80,000 كم أو 48 شهرًا**.
- H7 HEV: DHT fluid **80,000 كم أو 48 شهرًا**، تبريد المحرك **أول مرة 80,000/48 ثم كل 40,000/24**؛ تبريد منظومة الكهرباء **100,000/60** بعد متابعة الفحص.
- V7: المستند **HEV 4B15M + DHT** فقط؛ HEV ≠ PHEV. زيت مخفض الدفع الخلفي عند **50,000 كم** مشروط بوجود AWD، وليس لكل V7.
- New H6: النص يذكر **AT fluid 80,000/48** بينما صفحة البيع تذكر **7DCT**: هذه قاعدة *محظورة التطبيق* حتى حسم الشركة نوع الزيت وجدول الفتيس.

**لا قواعد تمت الموافقة عليها لتذكيرات المستخدم**؛ جميعها بحثية وفيها قيد مطابقة MY/المحرك/الفتيس ونظام الاستخدام، مع رابط المصدر والصفحة. حفظنا `first_then_subsequent` منفصلًا عن التكرار، و`inspect` عن `replace`، ومواعيد منظومات التبريد الكهربائية منفصلة عن المحرك.

## الإحصاءات بعد الدفعة
- 296 اسم موديل من 55 ماركة (بدون تكرار أو تضخيم عدد الأسماء).
- **9 موديلات MY2025، و32 MY2026**، و255 بحالة model_year=null، ومنها BYD L3 المثبت خارج النطاق MY2023؛ لذلك 254 تحتاج إثبات سنة النطاق فعلًا.
- **189 قاعدة بحثية موحدة** (165 موجودة + 24 جديدة)، **0 تذكيرات معتمدة**.

## ما تبقى
اختيار دليل المالك من Peugeot Servicebox وإثبات نسخة مصر وسنة/المحرك، ومراجعة نسخة جدول الصيانة مع الوكيل؛ توثيق MY لهـافال الـ5 وتأكيد نسخة HEV/PHEV/7DCT ثم مراجعة الاستبدال/الفحص/التنظيف تحت التشغيل العادي والشاق. مصادر الشركة روابط فقط؛ PDF الأصلي لا يُعاد نشره، ولا تعديل على main أو التطبيق المنشور أو IndexedDB.
