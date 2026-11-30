# Signed QA APK — 1.0.5.1 / 1000501

Built from `bb4724dd9fbb31bc18c19a3da63c4b7337f1a336` on `feat/3al-tabloh-drive-launcher-20261129`, based on latest initial HEAD `3368ad7d81f84cd5ea823c0806d6ee4ef2d03af9`. Only version/cache metadata changed; existing functional implementation is retained. This documentation-only checkpoint does not change APK source bytes.

- Package: `com.altabloh.app`; Release variant, **not debuggable**.
- File: `AlTabloh-1.0.5.1-QA-signed.apk`; 34714481 bytes.
- APK SHA-256: `489e12c833db6c6817d260c6439f47f594e19cfc03ce96959e4ba939b618f203`.
- Original signer SHA-256: `d37d7e20cddce4324f0f6f5d88b0995773fbacf4f1d898351d06887e3194eda3`.
- Original private signing backup used; no replacement key. Certificate matches an actual prior APK (1.0.2.0) and the supplied signed 1.0.5.0 build report. The 1.0.5.0 APK itself was not supplied, so its direct binary verification is not claimed.
- Signature v2/v3, ZIP integrity and 16KiB ZIP alignment passed. All 495 prepared Web files match the signed APK; HOME, foreground trip service and biometric permission are present. Signing material is absent from APK/source/delivery.
- `:app:assembleRelease` succeeded locally including release-vital lint. Three focused signature/parity tests passed; earlier 420 functional tests were not repeated.
- Update preconditions: same package/certificate, higher versionCode than 1000500, unchanged HTTPS WebView origin; no data reset or destructive migration added. Actual on-device upgrade/data retention is still field QA, not a simulated success.
- APK saved for private QA delivery. No production release, AppCore update policy, PR merge or billing change. PR #52 remains Draft.

# 3al-Tabloh 1.0.5.1 — اختبار ميداني مختصر

هذه حزمة QA بهوية التطبيق الرسمية وتوقيعه الأصلي، وليست نشرًا إنتاجيًا أو سياسة تحديث AppCore. ثبّت فوق النسخة الحالية دون إلغاء تثبيتها؛ يُفضّل حفظ نسخة احتياطية محلية قبل الاختبار. توافق الهوية والتوقيع والإصدار مفحوص برمجيًا؛ تحديث جهاز فعلي وبقاء بياناته يحتاجان التأكيد أدناه.

| الاختبار | معيار القبول |
|---|---|
| التحديث والبيانات | ظهور 1.0.5.1؛ بقاء المركبات والصور والإعدادات والصيانة والوقود والمصروفات والرحلات اليدوية، وإمكان تصدير النسخة الاحتياطية. |
| المركبة الموحدة | اختيار المركبة من الجراج/Drive/AutoHome/الرحلات ينعكس عبر الواجهات وبعد إعادة الفتح؛ يُمنع تبديلها حتى إنهاء الرحلة أو فصل OBD. |
| الملاحة Online | موقع فعلي وبحث واختيار من الخريطة، مسار وبدائل عند توافرها، انعطافات وصوت عربي/إنجليزي وETA؛ إعادة التوجيه عند الانحراف وحالة واضحة لفقد GPS؛ Google Maps/Waze يستقبلان الوجهة. |
| الملاحة Offline | تنزيل منطقة وسط القاهرة المحدودة المنشورة، إيقاف/استئناف التنزيل؛ اختيارها وحساب مسار داخل حدودها بوضع الطيران مع GPS، ورؤية الطرق والتوجيه؛ التحديث والحذف ومساحة التخزين واضحة. ليست تغطية مصر أو محافظة كاملة. |
| الرحلة | بدء يدوي، الوقوف والزحام يُحتسبان، Pause/Resume/Finish يدوي؛ تفعيل الخلفية وقفل الشاشة ومغادرة التطبيق؛ عمل أزرار الإشعار واستعادة الحالة؛ خيارات المسار والإحصاءات والخلفية والإشعارات لا تمحو السجل. اختبر البدء الآلي فقط بعد اختياره. |
| السرعة وOBD | Auto يفضّل قراءة OBD الحديثة ثم ينتقل إلى GPS؛ اليدوي لا يبدّل المصدر خفية؛ لا قراءة قديمة حية. افحص Classic/BLE/Wi-Fi ومحول كل مركبة وإعادة الاتصال المحدودة؛ RPM/حرارة/PID/رسوم/DTC/MIL/Readiness/Freeze Frame حسب الدعم. افحص إلغاء تحذير مسح DTC؛ لا يلزم مسح أعطال السيارة لإكمال QA. |
| AutoHome | اختيار HOME والرجوع للانشر الأصلي وفتح التطبيق العادي؛ بحث وفهرسة التطبيقات وتحديث تثبيت/حذف، وقياس 200+ تطبيق عند توفرها؛ مجلدات يدوية/تلقائية وتسمية وترتيب وتعطيل التنظيم دون فقد التخصيصات. |
| الإخفاء والسلامة | المخفي يغيب عن القائمة والبحث والمفضلة والمجلدات؛ إدارة المخفي من الإعدادات وتأكيد البصمة/قفل الجهاز ورفض الدخول عند الإلغاء. وضع السلامة OFF أولًا، ثم اليدوي/الآلي الاختياري؛ الإشارة والزحام لا يوقفانه فورًا. الإخفاء داخل AutoHome لا يمنع فتح التطبيق خارجه. |
| الميديا وHONOR | Local/Fixed/Smart، اختيار وتبديل الجلسة، Play/Pause/Resume/Next/Previous حسب الدعم؛ عند غياب جلسة قابلة للاستئناف يفتح HONOR Music بإجراء واضح، ولا يعتبر فتحه نجاح تشغيل. |
| دورة الحياة والأذونات | تدوير/خلفية/عودة/إعادة فتح، رفض أذونات الموقع والإشعارات والميديا والبصمة ثم منحها؛ لا انهيار ولا بيانات مختلقة ولا حذف للسجل. |

سجّل لكل إخفاق: طراز الجهاز وإصدار Android، المركبة والمحول/المشغّل، الخطوات، المتوقع والفعلي، ووقت حدوثه. اختبارات المتصفح وRobolectric السابقة لا تعني نجاح الاختبار على جهاز فعلي.
