# دفعة 16 — سد الفجوات الحالية من GitHub (2026-11-21)

**Branch:** `data/maintenance-research-20261121` • **Starting HEAD:** `4a15e052523a9723d8432711cf3ab5e2fcca296f`. المهمة بحث وبيانات فقط لـ«ع التابلوه» Web/PWA.

## إضافات مثبتة
- **BYD F3 MY2025**: [صفحة الشركة المصرية](https://bydegypt.com/en/byd-f3/) تسجل سنة 2025 صراحةً. أُضيف [جدول خدمة الوكيل المصري](https://bydegypt.com/en/maintenance/) الذي يفصل **F3/L3 مانيوال وأوتوماتيك**؛ لا يذكر إصدار صيانة المحرك والفتيس الخاص بـMY2025 صراحةً. [ملف F3 PDF](https://bydegypt.com/wp-content/uploads/2022/01/F3_Cataloge.pdf) بروشور بيع وليس كتالوج مالك.
- **Haval Jolion Pro MY2025**: ذكرها تقرير [GB Corp Annual Report 2025](https://ir.gb-corporation.com/media/annual_reports/files/GB_Corp_Annual_Report_2025.pdf) صراحةً ضمن السيارات المطروحة في مصر. فحص النص المُستخرج؛ محاولة عرض صفحة PDF بصريًا تعذرت بسبب حجم الملف. صفحة هافال الحالية لا تضع Jolion Pro في معرضها، بل Jolion Facelift: **ممنوع اعتبار الجيلين واحدًا أو مشاركة جدول صيانة بدون دليل**.
- **Haval Jolion Facelift**: صفحة [الوكيل المصري](https://www.greatwall.eg/en/model/jolion-facelift/) تعرض محرك 4G15K/1.5T وفتيس **7DCT**، وتصل مباشرة إلى [جدول Jolion CKD الرسمي](https://www.greatwall.eg/media/maintenance_schedules/HAVAL-JOLION-CKD-update_1.pdf)، فُحصت صفحته الوحيدة بصريًا. PDF يكتب **AT Fluid** رغم أن صفحة المنتج تذكر DCT؛ **ممنوع نسخ موعد الزيت تلقائيًا إلى الفتيس قبل حسم نوعه وإصدار الجدول**. [كتيب الضمان](https://www.greatwall.eg/media/warranty_booklets/HAVAL-JOLION-Warranty-Booklet_r8sw7Lz.pdf) ليس دليل المالك الكامل.
- **BYD L3: موديل سنة 2023** طبقًا لـ[موقع BYD مصر](https://bydegypt.com/en/byd-l3/)؛ سُجلت «خارج نطاق 2025–2026» بدل وصفها مجهولة. سجّلها التاريخي محفوظ دون حذف.

## بقية الأسماء المضافة للبحث
- **Mazda3 وCX-3** من [موقع Mazda مصر](https://www.mazdamisr.com/en)، مع التنبيه أن صور وصفحات قديمة لا تثبت سنة موديل 2025/2026.
- **AVATR 07 و11 و12** من [موقع AVATR مصر](https://avatregypt.com/)؛ 07 مذكورة كمتاحة الآن ولكن بلا سنة موديل محققة.
- **MG3 وMG Whale** من تقرير GB Corp لعام 2025، ذكر إطلاقهما لا يعني سنة موديل 2025 ولا استمرار ظهورهما في معرض MG مصر الحالي.

## أرقام دقيقة بعد التحديث
- **296 اسم موديل عبر 55 ماركة**، منها **8 أسماء MY2025 و29 أسماء MY2026**.
- **259 موديلًا غير مُدرج في عداد سنوات مؤهلة**: 258 سنة موديلها لم تثبت، وواحد **BYD L3 MY2023** مثبت أنه خارج النطاق.
- **21 قاعدة صيانة بحثية جديدة** من موقع BYD مصر وصفحة PDF هافال، تصل بمجموع الفهرس إلى **165 قاعدة**. كلها `approved_for_reminders:false`.
- **صفر** جداول معتمدة نهائيًا للتذكيرات في هذه الدفعة.

## أمثلة للفروق الدقيقة التي لا يصح تسويتها
| الموضوع | مصدر الاختلاف | المعالجة |
|---|---|---|
| F3/L3 مانيوال مقابل أوتوماتيك | صفحة BYD مصر | زيت فتيس المانيوال 40/80/120 ألف كم في السطور، والأوتوماتيك 50 ألف في السطر المحدد؛ بيانات بحثية فقط |
| F3 سنة 2025 مقابل L3 سنة 2023 | صفحات موديلات BYD مصر | الأولى مؤهلة لسنة البحث؛ الثانية خارج النطاق |
| Jolion CKD / Facelift مقابل Jolion Pro 2025 | موقع هافال وتقرير الموزع | لا تشارك دليلًا أو جدولًا بينهما آليًا |
| زيت Jolion DCT مقابل جدول AT | موقع هافال الرسمي نفسه | تعارض فني يحتاج تحديد VIN/فتيس/إصدار |
| Ford Egypt | [إعلان الشركة بإيقاف بيع السيارات الجديدة اعتبارًا من 26 فبراير 2025](https://ent.news/2025/2/2570.pdf) | لا يُضاف «Ford 2026 متاح رسميًا» من مواقع الاستيراد؛ خدمات ما بعد البيع مستمرة |

## التسليم وحدود الثقة
- [بيانات الدفعة JSON](../../data/maintenance-research/egypt-gap-closures-batch16.json) تشمل كل المصادر، مستوى فحصها، قاعدة الحالة، والتحذيرات.
- [سجل الـ296 اسمًا JSON](../../data/maintenance-research/egypt-official-showroom-master-v2.json)، [CSV](../../data/maintenance-research/egypt-official-showroom-master-v2.csv).
- [فهرس الـ165 قاعدة JSON](../../data/maintenance-research/egypt-maintenance-rule-index-v1.json)، [CSV](../../data/maintenance-research/egypt-maintenance-rule-index-v1.csv).
- [جدول منع اعتماد الـ37 اسمًا المؤكدين](../../data/maintenance-research/egypt-eligible-approval-gates-v1.csv).

**لا تغيير لـmain أو الموقع المنشور أو IndexedDB، ولا رفع PDF مُعاد توزيعه دون حقوق. لا تذكيرات فعلية من بحث غير مطابق لسنة MY والمحرك والفتيس.**
