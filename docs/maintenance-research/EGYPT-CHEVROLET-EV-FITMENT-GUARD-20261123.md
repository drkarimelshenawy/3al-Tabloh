# تدقيق 23 نوفمبر 2026 — فصل صيانة Chevrolet Captiva البنزين عن Captiva EV وSpark EUV في مصر

**النطاق:** مشروع «ع التابلوه» Web/PWA، فرع بحث فقط؛ لا إنتاج ولا موافقات تنبيهات.

## تحقق من هوية السيارة المصرية

- **Chevrolet Captiva EV MY2026**: تعرضها صفحة شفروليه مصر الرسمية `https://www.chevroletarabia.com/eg-ar/electric/2026-captiva-ev` وتصفها بأنها كهربائية بالكامل، ببطارية سعة 60 kWh ومحرك كهربائي واحد. هذا إثبات لسوق مصر/سنة العرض، **وليس جدول صيانة**.
- **Chevrolet Spark EUV**: `https://www.chevroletarabia.com/eg-ar/electric/spark-euv` تؤكد أنها كهربائية ببطارية 42 kWh. بروشور مصر المنسوب إلى MY2026 موجود بالفعل في سجلات البحث، وهو بروشور تسويقي لا يكفي كدليل مالك أو جدول صيانة.
- **Chevrolet Captiva** البنزين منتج مختلف، ولا يجوز دمج سجله أو فتراته مع **Captiva EV** لمجرد اشتراك الاسم.

## مصيدة مصدر رسمي غير مطابق

محرك البحث قد يعيد جدول شفروليه الإمارات بعنوان `Chevrolet Captiva Maintenance Schedule`:
`https://www.chevroletarabia.com/content/chevrolet/middleeast/ae/en/index/crossovers-and-suvs/captiva/cost-of-service/maintenance-schedule.html`

هذا المصدر الرسمي يذكر **Engine Oil & Oil Filter** و**Spark Plugs**، كما أن سوقه **الإمارات** ونطاقه **Captiva** لا **Captiva EV المصرية**؛ لذا لا يُستخدم على الإطلاق لملء جدول EV أو إنشاء إشعاراتها. لا يثبت هذا الرابط ملاءمته لأي Captiva مصرية موديل 2026، حتى النسخة البنزين، دون مطابقة الجيل والمحرك والناقل والإصدار.

## نتيجة بوابات الاعتماد

- في `egypt-eligible-approval-gates-v1.json`: Captiva EV وSpark EUV مرصودتان في مصر MY2026، لكن `service_schedule_reference_url=null` و`schedule_exact_egypt_MY_variant_matched=false` و`production_reminder_enabled=false`.
- بوابة اختيار دليل المالك العامة `/eg-ar/owners-manual` ليست دليلًا محددًا للنسخة أو سنة الموديل.
- **انتقالات الاعتماد الجديدة: صفر.** تظل الصفوف `pending_schedule` / `pending_fitment`، ولا نستنتج أي فاصلة صيانة للبطارية أو نظام التبريد أو سوائل الفرامل.
- تمت إضافة اختبار انحدار يمنع تلوث EV بجداول Captiva البنزين الواردة من الإمارات؛ لا تغيير في فهرس المصدر أو القوائم المشتقة JSON/CSV، ولذلك لا يلزم تشغيل مولد طابور العمل لهذه الدفعة.

**المراجعة:** 2026-11-23. **تكرار البيانات:** لا موديلات أو أرقام إضافية؛ حماية بحثية فقط.
