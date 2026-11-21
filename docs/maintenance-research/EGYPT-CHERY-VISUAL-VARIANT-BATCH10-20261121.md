# دفعة 10 — تدقيق بصري لستة جداول صيانة Chery Egypt وربط الجيل والمحرك والفتيس
**21 نوفمبر 2026 — «ع التابلوه» Web/PWA — فرع بيانات بحث فقط**

## نتيجة التنفيذ
- **6 جداول صيانة رسمية من الوكيل المصري** فُتحت صفحات PDF الخاصة بها ورُوجعت بصريًا: Tiggo 7 Pro (T1EFL CKD)، Arrizo 6 GT (M1DFL3)، Arrizo 8 (M1E)، Tiggo 9 (T28 PHEV)، Tiggo 7 Pro Max، Tiggo 8 Pro Max (T18FL3).
- **18 قاعدة صيانة بحثية جديدة غير مكررة**، ثلاثة بنود إضافية لكل موديل: التفريق بين تنظيف الثروتل C وتغيير البوجيهات R وفلتر البنزين الخارجي R، مع بند تنظيف فلتر الهواء المنفصل في Tiggo 7 Pro.
- توثيق **بيانات منظومة الحركة المصرية الفعلية** من صفحات شيري الرسمية: Tiggo 7 Pro بفتيس CVT، Tiggo 7 Pro Max بفتيس Wet DCT 6-speed، Arrizo 8 بفتيس Wet DCT 7-speed، Tiggo 9 بمنظومة PHEV + DHT، وTiggo 8 Pro Max بفتيس 7-speed DCT غير مؤكّد النوع Wet/Dry من صفحة مصر.
- إثبات **طرح/إطلاق** منتجات معينة في مصر سنتي 2025 أو 2026 من أخبار الوكيل ليس إثباتًا أن **سنة موديل السيارة MY2025/MY2026**. لذلك **0 موديلات تمت ترقيتها للسنة، 0 فترات جديدة معتمدة للتذكيرات**.
- أدلة مالك Tiggo 7 Pro Max وTiggo 8 Pro Max الرسمية ضخمة (66MB و57MB)، تعذر جلبها في هذه الجولة، لذلك **لم نعتبرها كتالوجات فُحصت**. بقية أدلة المالك حسب الموديل على صفحة الشركة لا تظهر لكل موديل بنفس الدرجة.

## المراجع والعوائق
| السيارة | كود جدول الصيانة | منظومة الحركة من موقع مصر | حالة كتالوج المالك |
|---|---|---|---|
| Tiggo 7 Pro | T1EFL CKD | 1.5L Turbo / CVT | دليل مالك محدد غير متحقق |
| Arrizo 6 GT | M1DFL3 | 1.5T 145 hp / 6-speed Wet DCT | دليل مالك محدد غير متحقق |
| Arrizo 8 | M1E | 1.6T 197 hp / 7-speed Wet DCT | دليل مالك محدد غير متحقق |
| Tiggo 9 | T28 PHEV | 1.5T PHEV / 3-speed DHT | دليل مالك محدد غير متحقق |
| Tiggo 7 Pro Max | Pro Max PDF (unnamed generation) | 1.5T 145 hp / 6-speed Wet DCT | رابط رسمي موجود، فحص محتواه معلق |
| Tiggo 8 Pro Max | T18FL3 | 1.6T 197 hp / 7-speed DCT (wet not independently confirmed on product page) | رابط رسمي موجود، فحص محتواه معلق |

مصادر PDF وروابط المنتج وخبر الإطلاق لكل سيارة محفوظة في [JSON المفصل](../../data/maintenance-research/egypt-chery-visual-matching-batch10.json)، و[قائمة قواعد CSV](../../data/maintenance-research/egypt-chery-visual-matching-batch10.csv). منشورات الشركة والوثائق:
- [مكتبة الصيانة لدى شيري مصر](https://www.chery-eg.com/ar/maintenance)
- [دليل المالك على شيري مصر](https://www.chery-eg.com/en/web/services/owner-manual.html)
- [إطلاق 5 سيارات في مصر 28 يوليو 2025](https://www.chery-eg.com/ar/news/in-celebration-of-a-successful-10-year-partnership)
- [إطلاق Arrizo 6 GT في فبراير 2026](https://www.chery-eg.com/en/news/chery-launches-arrizo-6-gt-in-egypt-at-automorrow)
- [إطلاق Tiggo 7 Pro المجمعة في أغسطس 2026](https://chery-eg.com/ar/news/gb-auto-launches-locally-assembled-chery-tiggo-7-p)

## أخطاء منعناها
1. Tiggo 9 **PHEV** ليست Tiggo 9 بنزين افتراضية؛ الجدول T28 PHEV، ومحرك 1.5T + فتيس 3-speed DHT حسب الموقع المصري. بند زيت الفتيس من جدول PHEV يبقى بحثيًا حتى تحديد تطبيقه بدقة على DHT.
2. Tiggo 7 Pro **CVT** ≠ Tiggo 7 Pro Max **6DCT Wet**؛ لا نسخ لجداول زيت الفتيس بينهما.
3. كود ورقة الصيانة للجيل لا يثبت المحرك الفعلي وسنة موديل السيارة. لا نعتبر إعلان إطلاق 2025 دليل «MY2025».
4. تنظيف C لا يساوي تغيير R ولا فحص I. الصيانة الأولى 1,000 كم ظهرت في جدولَي Tiggo 7 Pro وArrizo 6 GT؛ البقية تبدأ جداولها من 10,000 كم دون استنتاج زيارة أولى.
5. فلتر البنزين **خارجي** من المواعيد المذكورة؛ الطلمبة الداخلية موصوفة بأنها لا تحتاج صيانة دورية عادة، فلا نضيف استبدالًا داخليًا مختلقًا.
6. الفترات الجديدة لا تتضمن شروط شاق/عادي موثقة منفصلة؛ لا تعميم، وكلها `approved_for_reminders:false`.

## وضع المشروع بعد هذه الدفعة
بقي **109 موديلات** مرصودة في الفهرس المصري (19 سنة موديل مثبتة و90 معلقة). هذه الدفعة توثّق 6 أسماء سبق تسجيلها ولا تضخم المقام. **لا تعديل main، لا نشر production، لا تحديث IndexedDB أو النسخ الاحتياطية، لا PDF معاد توزيعه.**
