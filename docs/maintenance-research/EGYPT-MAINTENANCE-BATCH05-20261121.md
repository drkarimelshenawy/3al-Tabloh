# الدفعة 05 — 8 جداول Hyundai مصر + تضارب موديل Chevrolet Optra
**تاريخ البحث:** 21 نوفمبر 2026 • **المشروع:** «ع التابلوه» Web/PWA • **الفرع:** data/maintenance-research-20261121.

## ما تم بالفعل
1. ربط 8 موديلات Hyundai موجودة أصلًا في [فهرس السيارات الموحد](../../data/maintenance-research/egypt-market-maintenance-coverage-v1.json) بملفات جداول صيانة منشورة من Hyundai Egypt، بلا تكرار في أسماء الموديلات.
2. المعاينة البصرية للجداول عبر صور PDF: **Venue، i30 PDE، IONIQ 5 N، IONIQ 6، Santa Fe، IONIQ 5 FL**. رابط IONIQ 9 لم يفتح في هذه المراجعة، وAccent RB رابط مرجعي قديم غير مفتوح في هذه الجولة.
3. استخراج **18 قاعدة صيانة بحثية جديدة**: 8 Venue و4 IONIQ 6 و6 IONIQ 5 N. عملياتها **14 تغيير R، 2 فحص I، 1 تنظيف C، 1 تدوير إطارات**. لا يتم تحويلها لتنبيهات قبل تطابق سنة موديل السيارة والمحرك والفتيس والسوق ومراجعة أية تعارضات.
4. توثيق Chevrolet Optra 2026 [بروشور بيع أصلي](https://www.chevroletarabia.com/content/dam/chevrolet/middle-east/egypt/english/index/download-brochure/2026/optra-brochure-2026.pdf) تم فحص غلافه و[صفحة مواصفات 2026](https://www.chevroletarabia.com/eg-ar/cars/optra/specs) (1485cc CVT) مقابل [صفحة المنتج الحالية 2027](https://www.chevroletarabia.com/eg-en/cars/optra)؛ عام 2026 مثبت تاريخيًا، لكن عرضه الآن كسيارة جديدة غير مؤكد.
5. تصدير [JSON](../../data/maintenance-research/egypt-hyundai-official-batch05.json) و[CSV](../../data/maintenance-research/egypt-hyundai-official-batch05-rules.csv) بالإضافة إلى [ملف تعارض أوبترا](../../data/maintenance-research/egypt-chevrolet-optra-official-2026-2027-conflict.json).
6. تحديث الاختبارات الآلية واحتفاظ `main` وبيانات العملاء وIndexedDB والنسخ الاحتياطية دون أي تعديل.

## ملخص 8 مصادر هيونداي

| الاسم | ملف الوكيل المصري | حالة ربط السنة/الفئة |
|---|---|---|
| Venue | [PDF](https://hyundai-egypt.net/wp-content/uploads/2026/09/Periodic-Venue-.pdf) | ملف مفحوص؛ سنة الموديل والمحرك مجهولان |
| i30 Station Wagon | [PDE PDF](https://hyundai-egypt.net/wp-content/uploads/2026/04/I30-PDE.pdf) | PDE معروف؛ شكل الـWagon غير مثبت |
| IONIQ 9 | [PDF](https://hyundai-egypt.net/wp-content/uploads/2026/02/IONIQ-9-Periodic-maintenance.pdf) | الرابط مفهرس لكن تعذر فتح الملف |
| IONIQ 5 N | [PDF](https://hyundai-egypt.net/wp-content/uploads/2025/02/IONIQ5-N-2.pdf) | ملف مفحوص؛ سنة الموديل غير مثبتة |
| IONIQ 6 | [PDF](https://hyundai-egypt.net/wp-content/uploads/2024/12/IONIQ6-1.pdf) | ملف مفحوص؛ سنة الموديل غير مثبتة |
| Santa Fe | [PDF](https://hyundai-egypt.net/wp-content/uploads/2024/08/Santa-FE.pdf) | ملف مفحوص؛ منظومات/محركات مختلفة تحتاج مطابقة |
| IONIQ 5 FL | [PDF](https://hyundai-egypt.net/wp-content/uploads/2024/03/IONIQ5-FL.pdf) | ملف مفحوص؛ سنة الموديل غير مثبتة |
| Accent RB | [PDF](https://hyundai-egypt.net/services/assets/files/AccentRB-new.pdf) | رابط سابق مفهرس؛ لم نعد فتحه في هذه الجولة |

**فروق مهمة في الصيانة:** Venue زيت الفتيس كل 90,000 كم في الورقة، لكن نوع الفتيس/النسخة يحتاج مطابقة؛ Venue فلتر التكييف 20,000 كم أو 12 شهرًا في النص المكتوب، بينما خانة 20,000 في الشبكة تقابل 24 شهرًا؛ نفس الخلاف في سير الملحقات 80,000 كم/72 شهرًا. تُحفظ النصوص مع وسم `conflict`، لا تذكير تلقائي. IONIQ 5 N لها سائل تبريد منخفض التوصيل كل 60,000 كم أو 36 شهرًا، والسائل العادي أول مرة 120,000 كم أو 60 شهرًا ثم 30,000 كم أو 24 شهرًا. لا تُعمم هذه الفترات على IONIQ 6.

## النتيجة الإجمالية
- 68 اسم موديل مرصود؛ 10 مؤكد موديل 2026، و1 مؤكد 2025، و57 ما زالت بحاجة إلى توثيق سنة الموديل وعرضها الجديد.
- 8 روابط صيانة إضافية: أصبح 18 موديلًا له **رابط جدول صيانة بالمستوى الاسمي** ضمن الفهرس (ليس تطابقًا نهائيًا).
- 18 قاعدة بحثية إضافية، **صفر جداول صالحة للتذكيرات الآلية** من هذه الدفعة؛ كتالوجات المالك المطابقة لم تُؤكد.
- لا تعديل على main أو الموقع المنشور أو البيانات المحلية، ولا توزيع PDF دون إذن.

## ما تبقى قبل اعتماد هذه السيارات
إثبات سنة موديل 2025 أو 2026 من موقع الوكيل المصري، وتحديد الجيل/المحرك/الفتيس وكتالوج مالك مطابق لكل حالة، ثم حل تعارضات النص مع الشبكة واختبارات القبول الفنية.
