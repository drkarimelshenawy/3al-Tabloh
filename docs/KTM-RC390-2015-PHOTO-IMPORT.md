# KTM RC390 (2015) image ingestion status — 2026-11-24

**NOT BUNDLED / BLOCKED BY SOURCE RATE LIMIT.** Do not report an accepted local photo.

- Exact model/year: KTM RC 390, **2015** only.
- Commons source: https://commons.wikimedia.org/wiki/File:2015_KTM_RC390_right.JPG
- Creator: Dennis Bratland. License: CC BY-SA 4.0 https://creativecommons.org/licenses/by-sa/4.0/
- Original image SHA-1 from Commons structured data: `15c3eef89429f273ead2410ee0e24e021a4307af` (1,922,735 bytes).
- Automated importer: `.github/workflows/import-ktm-rc390-photo.yml`, downloads original, validates SHA-1 and JPEG signature before committing locally.
- Attempted GitHub Actions run: https://github.com/drkarimelshenawy/3al-Tabloh/actions/runs/45304703487 **FAILED** due to Wikimedia **HTTP 429 Too many requests**. No file was committed. Workflow changed to manual dispatch to avoid automatic repeated requests.
- UI code in `assets/motorcycle-ui.js` uses `assets/motorcycle-model-photos/ktm-rc390-2015.jpg` only as an explicitly **2015 archival reference**, removes missing image on load error, and keeps attribution visible. It does not assert that the owner's motorcycle is a 2015 model.
- Next step: retry import only after rate limit clears, or use another redistribution-permitted source with independently checked author/license, then confirm file exists in Git tree, verify SHA-1 and run Web/Android CI before counting it as bundled.
- Photo coverage remains **0/181** until successful asset import and QA. Other four existing photo references remain REVIEW, not bundled.
