# «ع التابلوه» — قائمة التنفيذ الموحدة لجميع موديلات السوق المصري

**22 نوفمبر 2026 | Research-only | ليست بيانات تطبيق ولا تصريحًا بتذكيرات الصيانة**

## ما تم تنفيذه

بدل تكرار البحث في نفس الأسماء، أصبحت لكل واحد من **299** موديل خطوة تالية محسوبة آليًا من **الفهرس الفعلي**، مع فصل إثبات سنة الموديل عن جمع المستندات وعن المطابقة النهائية.

| البند | القيمة |
|---|---:|
| موديلات MY2025 المثبتة | 9 |
| موديلات MY2026 المثبتة | 32 |
| غير مثبتة السنة/خارج النطاق | 258 |
| خارج النطاق رسميًا (داخل null) | 1 |
| أسماء لها رابطا دليل/بوابة وجدول (دون إثبات المطابقة) | 7 |
| أسماء لها رابط دليل أو بوابة | 25 |
| أسماء لها رابط جدول صيانة | 31 |
| تذكيرات معتمدة | **0** |

## توزيع مراحل التنفيذ الآلي

- `archive_out_of_scope`: 1
- `find_both_documents`: 30
- `find_owner_manual`: 2
- `find_schedule`: 9
- `prove_model_year_first`: 7
- `prove_year_and_collect_documents`: 219
- `prove_year_and_find_missing_document`: 31

## أول 18 سيارة من قائمة التنفيذ (ليست أول 18 سيارة معتمدة)

| الأولوية | الشركة والموديل | سنة الموديل | الإجراء التالي |
|---:|---|---|---|
| 2 | BYD /F/3/ | 2025 | `find_actual_owner_manual_then_match_egypt_MY_powertrain` |
| 2 | Hyundai /E/l/a/n/t/r/a/ /A/D/ | 2025 | `find_actual_owner_manual_then_match_egypt_MY_powertrain` |
| 3 | Renault /A/u/s/t/r/a/l/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Renault /D/u/s/t/e/r/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Renault /K/a/r/d/i/a/n/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Renault /M/e/g/a/n/e/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Renault /T/a/l/i/a/n/t/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Chevrolet /C/a/p/t/i/v/a/ /E/V/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Chevrolet /S/p/a/r/k/ /E/U/V/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Peugeot /3/0/0/8/ | 2026 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 3 | Peugeot /5/0/0/8/ | 2025 | `find_official_periodic_schedule_then_match_egypt_MY_powertrain` |
| 4 | Chevrolet /C/a/p/t/i/v/a/ | 2026 | `find_actual_owner_manual_and_egypt_service_schedule` |
| 4 | CUPRA /F/o/r/m/e/n/t/o/r/ | 2026 | `find_actual_owner_manual_and_egypt_service_schedule` |
| 4 | CUPRA /L/e/o/n/ | 2026 | `find_actual_owner_manual_and_egypt_service_schedule` |
| 4 | CUPRA /T/e/r/r/a/m/a/r/ | 2026 | `find_actual_owner_manual_and_egypt_service_schedule` |
| 4 | Haval /J/o/l/i/o/n/ /P/r/o/ | 2025 | `find_actual_owner_manual_and_egypt_service_schedule` |
| 4 | Hongqi /N/e/w/ /H/S/5/ | 2025 | `find_actual_owner_manual_and_egypt_service_schedule` |
| 4 | Mercedes-Benz /B/-/C/l/a/s/s/ | 2026 | `find_actual_owner_manual_and_egypt_service_schedule` |

## قواعد التشغيل

- **أولوية 1:** سنة 2025/2026 مثبتة ويوجد رابطا دليل/بوابة + جدول؛ المطلوب فحص الوثيقتين والمطابقة الدقيقة.
- **2–4:** سنة مثبتة لكن تنقص وثيقة أو الوثيقتان؛ لا نضيع الوقت باكتشاف أسماء جديدة.
- **5–7:** سنة الموديل لم تثبت، ويُحسم إثبات السنة قبل الادعاء بوجود جدول صالح لها.
- **8:** خارج نطاق السنوات، احتفاظ بالأرشيف دون إدراج بتذكيرات 2025/2026.
- بعض روابط “الكتالوج” هي بوابات اختيار أو أدلة غير مطابقة؛ **الرابط ليس دليل تحقق نهائيًا**.
- وثائق المرشحين الجدد مثل Hyundai batch32 لا ترقي خانة دليل المالك تلقائيًا؛ يُرجع إليها مراجع متخصص ويفحص الملاءمة حتى لا ندخل URL غير محسوم في الفهرس المعتمد.
- يمنع تعديل `main` أو التطبيق المنشور أو بيانات المستخدمين؛ لن تُفعل التذكيرات دون تطابق المحرك والفتيس والسنة والسوق والجدول الرسمي.

## التشغيل والاختبار

```sh
node scripts/maintenance-research-work-queue.cjs
node scripts/maintenance-research-work-queue.cjs --check
node --test tests/maintenance-research-work-queue.test.cjs
```

يحتوي `egypt-maintenance-work-queue-v1.json` و`.csv` على كامل 299 اسمًا، وبيانات المصادر الموجودة بالفعل، وحالة السنة وخطوة البحث التالية. فحص `--check` يكشف فورًا أي اختلاف بعد دفعات البحث الجديدة؛ اختبارات `npm test` في CI تتحقق من تطابق الملفين مع الفهرس.
