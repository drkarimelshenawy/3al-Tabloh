# AutoHome vehicle assets

Mint Realistic Modern Car, CC0-1.0, https://mint.gg/free-3d-models/realistic-modern-car
Downloaded unchanged from https://mint.gg/free-3d-models/download/realistic-modern-car
SHA-256 f9ff19ad40c8a066aa0575dc37795ea4697f9d066098d2f56a6afaedd918542a
Generic sedan only. Wheel face segmentation and light paint tint are approximate runtime effects.
No private reference artwork is shipped. Only add reviewed self-contained assets with size,
hash, type, provenance and verified fitment to assets/vehicle-library.js.
A model link is per Garage ID, make, model and kind. Removing a link leaves the shared cache intact.
Android packages the local cockpit directory. Web downloads the GLB on selection.
Three.js 0.180.0 MIT (cockpit/vehicle-three.LICENSE.txt). With three@0.180.0 and
esbuild@0.28.2 installed locally, rebuild from the repository root:

    npx --no-install esbuild scripts/vehicle3d/renderer.js --bundle --minify --format=esm --outfile=cockpit/vehicle-three.mjs
    TABLOH_TEST_SITE=. node tests/vehicle-model-browser.cjs
