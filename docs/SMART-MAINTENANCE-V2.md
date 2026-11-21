# ع التابلوه — Vehicle identity & Smart Maintenance 2.0 (v0.9.9.5 preview)

## Scope and guarantees
- Static PWA; no added remote service, new account requirement, DB version change, or destructive data migration. `IndexedDB` remains schema v6. Backups include vehicle attributes and per-car settings in existing stores.
- The user's previous maintenance, expenses, fuel, documents, and photos remain intact. The smart proposals are **computed views** until a user records actual maintenance; their presence alone does not create a charge or maintenance transaction.
- Smart maintenance starts **off**, separately for each vehicle; individual rules can be changed, disabled and restored. Manual maintenance plans suppress duplicate estimated suggestions.
- Brand logo artwork is preserved from the user's own recovered Tabloh APK archive: 79 logo images embedded in one WebP atlas; 9 unsupported images use neutral initials rather than a fake mark. These are third-party trademarks; verify use rights before public redistribution.

## Sources and certified scope
The built-in rule engine distinguishes `manufacturer`, `estimated`, `manual`, and `condition-based` categories. Only the *matched individual items* may be labeled as manufacturer sourced.

1. **Hyundai Elantra CN7**, model years 2021–2024, explicitly selected Egypt market, normal usage: oil and oil filter at 10,000 km/12 months, air filter at 20,000 km/24 months, inspection reminders for brakes/tires at 10,000 km/12 months. Hyundai Egypt's [Elantra CN7 Egyptian PDF](https://hyundai-egypt.net/wp-content/uploads/2021/09/Elantra-CN7-1.pdf). No other maintenance rule for this model is presented as factory verified. Years outside the specified coverage and severe operation fall back to clearly labeled generic advice.
2. **Hyundai Sonata 2024 Smartstream G2.5 GDi**, Egypt market, normal operation, engineCode explicitly matching: engine oil and filter at 10,000 km/12 months from [Hyundai Sonata DN8 2024 Owner's Manual](https://ownersmanual.hyundai.com/full_webhelp/DN8/2024/en_GN/topic_ybb_1yh_lwb.html). Unknown engine codes do not match this profile.
3. **BMW CBS:** Official [BMW Egypt CBS information](https://www.bmw-egypt.com/en/topics/offers-and-services/service-workshop/bmw-service-new0.html) describes condition-based service. We do **not** invent fixed BMW intervals. Only explicit user-customized reminders are shown.
4. Other combinations (including unspecified country, generations, model years, and heavy-duty driving without verified applicable schedules) use the user-enabled, **estimated** generic schedule, with visible warnings; this is not a manufacturer's maintenance recommendation.

## Matching and user choices
Manufacturer mapping considers the normalized make/model/generation, a bounded model year, explicitly selected market, usage conditions, and engine code where required. It fails closed to generic estimates if any required condition is missing. A model year is not inferred from the current calendar year.

A separate engine code and vehicle market field are available when adding or editing a car. A per-car selector controls normal vs severe use. `disabled` per-rule override suppresses that proposed service without changing historical entries. Exact next odometer/date and custom interval edits are marked **manual** and always override factory defaults. Resetting an item restores the applicable base rule.

## QA
- `node --check` for new JS files and production bundle.
- `node --test tests/smart-v2.test.cjs` exercises logo coverage, each manufacturer match, failures for wrong market/engine/year, severe use, manual overrides, BMW CBS, no duplicated plans, disabled rules, and PWA assets.
- Existing `npm run verify:bundle`, `npm run check`, `npm test`, and `npm run build:pages` must run in GitHub Actions. Real phone testing, local backups/Drive restore, and browser cosmetics are still needed before release acceptance.