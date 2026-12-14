# Native Garage preview payload

Only the 96 derived generic color previews use this codec. The hosted PWA keeps the original WebP files.
Original vehicle photos, masks, optional 3D, personal photos, and app storage are not changed.
All native files are installed together; the runtime reads them on demand from the local WebView asset origin.

An anchor stores 600×336 RGB plus 112 rows of alpha samples packed three per pixel in opaque lossless WebP.
Other colors store lossless byte subtraction or XOR against the same shape's anchor, reusing alpha.
Source and packed byte hashes are checked at build time. Decoded RGBA is checked at runtime.

If the source palette changes, regenerate from a pinned Chromium (Playwright) and Pillow/libwebp:

1. From the repository root: `TABLOH_CHROMIUM_EXECUTABLE=/path/to/chromium node scripts/garage-preview/capture.cjs /tmp/garage-captures`
2. `python3 scripts/garage-preview/pack.py /tmp/garage-captures /tmp/garage-packed` (Pillow and numpy)
3. After reviewing assets, replace `src/native/garage-preview-data` with the generated folder.
4. Rebuild native web assets, run the native bundle contract and the offline pixel comparison. Do not relax size limits if the new pack is larger.

The pack is versioned to keep normal Node-only Android builds deterministic. There is no browser or Python requirement at build time.
