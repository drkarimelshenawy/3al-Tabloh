# الدفعة 13 — استكمال موديلات السوق المصري من 8 ماركات إضافية
**التاريخ: 21 نوفمبر 2026 • «ع التابلوه» Web/PWA • فرع البيانات البحثي فقط**

## النتيجة
أُضيف 32 اسم موديل جديدًا من مواقع رسمية مصرية لـ **SOUEAST، Genesis، Kaiyi، IM Motors، Li Auto، DS، DFSK، Porsche**. ثلاث حالات فقط تؤيد سنة موديل 2025 أو 2026 لنسخة محددة، وباقي 29 اسمًا ما زالت سنة موديلها بحاجة إثبات.

| الشركة | الأسماء المرصودة | مصدر الشركة |
|---|---|---|
| SOUEAST | S09، S07، S06، S05، S08 DM | https://www.soueast-egypt.com/ |
| Genesis | GV60، Electrified GV70، Electrified G80، G70 Shooting Brake، G70، G80، G90، GV70، GV80، GV80 Coupe | https://www.genesis.com/eg/en/main.html |
| Kaiyi | X3 Pro، X7، E5، E-Qute 04 | https://kaiyimotorsegypt.com/ |
| IM Motors | IM5، IM6، IM LS7، IM LS9 | https://www.immotorsegypt.com/ |
| Li Auto | L6، L7، L9 | https://liauto-eg.com/ |
| DS | DS 4، DS 7 | https://www.dsautomobiles-eg.com/ |
| DFSK | 600 | https://www.dfskegypt.com/ |
| Porsche | 718، Macan، 911 | https://www.porsche.com/middle-east/_egypt_/models/ |

## سنة الموديل: الفئة لا اسم السيارة كله
- Porsche 718: موديل **2025** لدى فئات بنزين محددة.
- Porsche 911: موديل **2025 لنسخة GT3 RS فقط**، ولا يجوز افتراض أنه سنة جميع سيارات 911؛ بعض فئات 911 المعروضة موديل 2027.
- Porsche Macan: موديل **2026 لنسخة البنزين فقط**، وليس Macan Electric موديل 2027.
- DFSK E5 وE5 Plus في الموقع المصري سنة **2027**؛ استُبعدتا من نطاق 2025–2026.
- Li Auto REEV وKaiyi X7 I-DM وSOUEAST DM لا تشترك تلقائيًا في صيانة موديلات البنزين.
- Genesis تفرّق في موقعها بين متاح الآن وحجز مسبق؛ ظهور السيارة في الكتالوج لا يعني توفر سنة موديل 2025 أو 2026 للبيع حاليًا.

## إجمالي حالة الرصد عند حفظ الدفعة
- **288 اسم موديل في 53 علامة**؛ 6 أسماء مؤيدة MY2025، و29 MY2026، و253 أسماء سنة موديلها غير مؤكدة.
- **صفر كتالوج مالك وجدول صيانة مصري مطابقين بالكامل** لسنة الموديل والمحرك والفتيس، وصفر تذكيرات مفعلة.
- لم ننسخ PDF تابعًا للمصنع أو ننشر بحثًا غير معتمد في التطبيق.
- العمل على `data/maintenance-research-20261121`، دون تعديل `main` أو Firebase/Cloudflare أو IndexedDB.

### ملفات المصدر
- [بحث الماركات الجديدة](../../data/maintenance-research/egypt-rest-brands-batch13.json)
- [قاعدة السوق المجمعة](../../data/maintenance-research/egypt-official-showroom-master-v2.csv)
- [مصفوفة اعتماد وثائق سنة الموديل](../../data/maintenance-research/egypt-eligible-approval-gates-v1.csv)
- [مراجعة مطابقة خمس سيارات ومشكلة دليل Volvo الإقليمي](EGYPT-EXACT-FITMENT-CANDIDATE-BATCH13-20261121.md)
