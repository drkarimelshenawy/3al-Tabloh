# الدفعة 18 — فروق مهمة بين محركات وأنظمة دفع Nissan وMG وCitroën مصر

**المشروع:** «ع التابلوه» Web/PWA • **تاريخ البحث:** 21 نوفمبر 2026 • **فرع البيانات المستقل**.

## نتيجة البحث
تم التحقق من **13 نسخة فنية** تخص **11 أسماء موديل** مسجلة بالفعل في قاعدة السيارات المصرية، من صفحات الوكلاء الرسمية. **لم تزد أعداد أسماء الموديلات ولم نرفع سنة الموديل للموديلات غير الموثقة**.

| الشركة | الموديل | النسخة | منظومة الحركة | تفاصيل نقل الحركة |
|---|---|---|---|---|
| Nissan | X-Trail e-POWER | Acenta Premium | series_hybrid_e-POWER — petrol_generator_and_electric_drive | electric_motor_drive_no_conventional_drive_gearbox |
| Nissan | X-Trail e-POWER | Tekna e-4ORCE | series_hybrid_e-POWER — petrol_generator_and_electric_drive | electric_motor_drive_e-4ORCE |
| Nissan | Qashqai | petrol FWD variant | petrol — ICE_powertrain | gearbox_not_verified |
| Nissan | Qashqai | N-Design e-PWR | series_hybrid_e-POWER — petrol_generator_and_electric_drive | electric_motor_drive |
| MG | MG GT | manufacturer Egypt buying-guide 1.5T | petrol_turbo — 1.5L turbo | gearbox_unverified |
| MG | MG RX9 | PHEV | plug_in_hybrid_PHEV — 1.5T petrol + 24.7kWh battery | DHT |
| MG | New ZS | manufacturer Egypt 1.5L | petrol — 1.5L 118hp | gearbox_unverified |
| MG | MG ONE | manufacturer Egypt 1.5T | petrol_turbo — 1.5L turbo | gearbox_unverified |
| MG | Cyberster | Luxury Trophy RWD | battery_electric_BE V — 77kWh battery | single_speed_electric_drive_unspecified |
| MG | RX5 Plus | manufacturer Egypt 1.5T | petrol_turbo — 1.5L turbo | gearbox_unverified |
| MG | HS | manufacturer Egypt 1.5T | petrol_turbo — 1.5L turbo | gearbox_unverified |
| MG | G50 Plus | manufacturer Egypt 1.5T | petrol_turbo — 1.5L turbo | gearbox_unverified |
| Citroen | C4 | official Egypt 1.2 PureTech 8AT | petrol_turbo — 1.2L turbo PureTech | 8-speed automatic |

**الفصل الفني الحاسم:**
- [Nissan X-Trail e-POWER مصر](https://ar.nissan.com.eg/vehicles/new/x-trail/specifications.html): أسينتا بريميوم **204PS دفع أمامي** مقابل تكنا **213PS e-4ORCE دفع رباعي**. e-POWER تقود العجلات بالكهرباء لكن محرك البنزين **يعمل كمولّد**: لا يصح تجاهل صيانة محرك البنزين.
- [Nissan Qashqai مصر](https://ar.nissan.com.eg/vehicles/new/qashqai/specifications.html): بنزين **150PS** وN-Design e-POWER **190PS**. لا تُجمع صيانات المحرك والبوجيهات مع نظام النقل الكهربائي في قاعدة واحدة. صفحة الشرح العامة لنيسان قديمة وتذكر أن e-POWER غير متاح بعد رغم ظهور الفئات في قوائم البيع الحديثة؛ **توافر المخزون غير مؤكد**.
- [MG RX9 PHEV مصر](https://www.mgmotor.com.eg/model/mg-rx9/phev/): **1.5T + 24.7kWh، فتيس DHT**. لا تُعامل كسيارة كهربائية كاملة أو MG بنزين عادية.
- [MG Cyberster مصر](https://www.mgmotor.com.eg/model/mg-cyberster/): سيارة كهربائية، بطارية **77kWh**، **340hp**، RWD؛ لا زيت محرك احتراق أو بوجيهات.
- [Citroën C4 مصر](https://www.citroen-eg.com/en/vehicles/c4.html): **1.2L PureTech Turbo 130hp مع 8-speed AT**.
- [دليل شراء MG مصر](https://www.mgmotor.com.eg/buying-guide/) يوثق مواصفات MG GT وNew ZS وMG ONE وRX5 Plus وHS وG50 Plus، لكن لا يثبت MY2025/2026 بالاسم.

## النتيجة والحماية
- العدد العام لا يتغير: **296 اسم موديل من 55 شركة**؛ **9 MY2025 و32 MY2026** مثبتة سابقًا، و**255 null** (254 سنوات غير مثبتة + موديل BYD L3 MY2023 خارج نطاق السنتين).
- **189 عملية بحثية للصيانة** مستقلة عن هذه النسخ، لا توجد قواعد جديدة مخترعة أو مواعيد مضاعفة.
- **صفر جدول معتمد** قبل دليل مالك وسنة ومحرك وفتيس ومطابقة السوق المصري، **صفر تذكيرات تلقائية**.
- روابط الشركات الأصلية محفوظة فقط؛ **لا دمج main، ولا نشر Firebase/Cloudflare، ولا تغيير بيانات المستخدمين/IndexedDB**.

[JSON مفصل لنسخ المحركات](../../data/maintenance-research/egypt-powertrain-differences-batch18.json) • [CSV](../../data/maintenance-research/egypt-powertrain-differences-batch18.csv)
