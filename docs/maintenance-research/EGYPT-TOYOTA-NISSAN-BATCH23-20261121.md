# Batch 23 — Toyota ACE / Hiace / Coaster and 9 powertrain grades from official Egypt car websites

**2026-11-21 • 3al-Tabloh Web/PWA • data branch only**

## The 3 new Toyota vehicles
Toyota Egypt's official [new-car finance selector](https://toyota.com.eg/ar/finance) and [brochure range](https://toyota.com.eg/ar/brochures) list **ACE**, **Hiace**, and **Coaster**. These three commercial/transport models had not been separately indexed, so the official Egypt market roster now has **299 make+model names** across **55 marques**, rather than 296. The new three **do not have verified MY2025/MY2026**, even though the vehicles appear on Toyota's new-car website.

## 9 directly sourced engine and gearbox configurations
| Maker | Model | Grade | Engine | Transmission | Evidence |
|---|---|---|---|---|---|
| Toyota | ACE | Standard H/R | 2800cc turbo-diesel | manual | [Egypt company page](https://toyota.com.eg/en/finance/select/toyota-ace?model=20) |
| Toyota | ACE | Highline H/R | 2800cc turbo-diesel | manual | [Egypt company page](https://toyota.com.eg/en/finance/select/toyota-ace?model=20) |
| Toyota | ACE | Highline Auto H/R | 2800cc turbo-diesel | automatic | [Egypt company page](https://toyota.com.eg/en/finance/select/toyota-ace?model=20) |
| Toyota | Hiace | Standard R | 2500cc turbo-diesel | 5-speed manual | [Egypt company page](https://toyota.com.eg/en/finance/select/toyota-hiace?is_new=true&model=11) |
| Toyota | Hiace | Full Option H/R | 2500cc turbo-diesel | 5-speed manual | [Egypt company page](https://toyota.com.eg/en/finance/select/toyota-hiace?is_new=true&model=11) |
| Nissan | Sunny | Base MT | 1498cc petrol | manual | [Egypt company page](https://en.nissan.com.eg/vehicles/new/sunny/versions-and-specs.html) |
| Nissan | Sunny | Super Saloon | 1498cc petrol | 4-speed automatic | [Egypt company page](https://en.nissan.com.eg/vehicles/new/sunny/versions-and-specs.html) |
| Nissan | Magnite | 1.0T Visia CVT | 1000cc turbo-petrol | CVT | [Egypt company page](https://en.nissan.com.eg/vehicles/new/magnite.html) |
| Nissan | Magnite | 1.0T Tekna+ CVT | 1000cc turbo-petrol | CVT | [Egypt company page](https://en.nissan.com.eg/vehicles/new/magnite.html) |

All nine are *technical specification/equipment evidence*, **not a manufacturer year-specific maintenance schedule**, nor a verified 2025/2026 manual.

## Four source-level discrepancies
- **Kia Seltos:** Kia Egypt consumer page says 1.4 Turbo Kappa, technical detail table says Smartstream G1.5 T-GDi but actual displacement 1382 cc. Need technical VIN/engine code confirmation before any turbo engine service specification. **Handling:** 1382cc nominal 1.4L does not prove the manufacturer text header 1.5 T-GDi is correct; do not import 1.5T description. [Source](https://kia.com.eg/ar/models/The_Seltos)
- **Nissan X-Trail e-POWER:** Generic Nissan Egypt e-POWER page says not yet available, coming soon, while dedicated Egypt X-Trail new-car page offers e-POWER trims; generic marketing disclaimer appears stale. **Handling:** Do not mark all e-POWER unavailable or infer exact 2025/2026 MY from current sales alone. [Source](https://en.nissan.com.eg/experience-nissan/e-power.html)
- **Toyota Hiace:** A Hiace finance grade selection includes a 'Hiace VIP 6 seaters' row whose descriptive text says 'Ace VIP commuter 6 seaters' and 2.8L diesel automatic, potentially cross-model template leakage. **Handling:** Record only verified 2.5L MT Hiace variants; block mapping ambiguous 2.8L automatic VIP to Hiace. [Source](https://toyota.com.eg/en/finance/select/toyota-hiace?is_new=true&model=11)
- **Nissan Sunny:** Sunny Base MT official specifications include an anomalous 4 Forward Gears count despite labeling Manual Transmission; exact manual gear count cannot safely be established from this content. **Handling:** Keep manual transmission type but do not assert any manual gear number or service interval. [Source](https://en.nissan.com.eg/vehicles/new/sunny/versions-and-specs.html)

Important: [Nissan Egypt prepaid maintenance plan](https://en.nissan.com.eg/owners/prepaid-maintenance.html) covers certain expenses over 5 years / 100,000 km. **This is not a 100,000-km interval** for any replacement task. Similarly, Nissan Egypt's generic e-POWER landing page has a stale "coming soon" line compared with the live X-Trail new-car offering.

## Safety and remaining work
- Company website/new-car listing != official **model year**; vehicle trim != approved **Egypt owner manual and maintenance schedule**.
- No manufactured kilometres or months: **zero new approved intervals and zero reminders**.
- Keep Toyota ACE manual vs automatic separate; do not assign Hiace 2.8L VIP claims copied from ACE.
- Nissan Sunny manual and 4-speed automatic are different transmissions, while Magnite is CVT; Nissan X-Trail e-POWER engine-as-generator must not inherit EV-only engine maintenance rules.
- Kia Seltos consumer/technical pages contradict one another on Turbo nominal naming (1.4T vs Smartstream G1.5 T-GDi, 1,382cc). Require factory engine code and dealer before fitment.
- All documents referenced by URL only. No copied PDFs. No deployment, main merge, or user-data migration.

## Current counting
**299 model names, 9 verified MY2025, 32 verified MY2026, 258 year-null (one known official MY2023 BYD L3 excluded). 189 pre-existing research rules; none approved.**
