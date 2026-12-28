# GitHub component distribution — next official build

Source-only follow-up to exact official Smart linkage baseline
`d9fd85e013f4728b99e6bfef7f37b10bc07609d4`. The original source archive,
official 1.2.8 build workflow and existing Cloudflare deployments remain untouched.

The binary-only distribution repository is
https://github.com/drkarimelshenawy/Tabloh-Components
and the already verified mirror is `v1020800`. It contains six signed APK
splits plus twelve raw signature/catalog assets, no app source or secrets.

## Apply in a future official release

1. Reconcile this patch with the approved source for the next release. Use the
   normal official identity/signing preparation, selecting the actual future
   versionCode (>1020800) consistently in Gradle and ComponentPackage. Do not
   automatically bump an installed version or change its package/signature.
2. Run `python3 .github/official-modular/apply-github-components-next.py <prepared-source-root>`.
   It refuses current/QA/mismatched build identities, and checks the patch
   before modifying the source. No changes are applied to current 1.2.8.
3. Build with the existing release security gates including Smart linkage,
   signer, source inventory, module integrity, and Android smoke tests.
4. Export only the signed catalog+payload files:
   `python3 .github/official-modular/export-github-components.py <components-root> <versionCode> <new-output-dir>`.
   This verifies the catalog identity, declared APK hash and bytes; it
   preserves the original catalog and signature. It does not sign packages or
   replace existing release signature verification gates. Upload the 18 files
   as assets of the exact `v<versionCode>` tag in Tabloh-Components (not latest).
   Verify public downloads and exact SHA256 before releasing the base APK.
5. Exercise the actual Android Download Center: catalog, signature, payload,
   resume, installation with OS confirmation, cancel and offline behavior.
   Then publish the new base only on request. Keep Cloudflare URLs for old
   installed versions. Maps/offline data hosting and AppCore are unrelated.

## Design

The same helper selects URLs for catalog, signature and payload, including the
architecture selected by ComponentSpec. It generates an exact release asset
name without changing the catalog's internal file field. Legacy and QA roots
are kept. GitHub can redirect to the observed
`release-assets.githubusercontent.com` CDN; explicit HTTPS-only bounded
redirects allow that precise host, reject downgrade/credentials/other origins,
retain Range across redirects and never forward authorization. Catalog signatures,
APK SHA-256 / size / package / build / ABI checks, cache lifecycle, OS installer
consent and split separation are unchanged. No insecure fallback or implicit
full-redownload is introduced.

## Verification performed 2026-12-28

- Source archive reassembled from exact baseline; patch applied to a fresh
  extraction with `git apply --check`, then tested.
- 10 JVM checks of real ComponentReleaseHost+ComponentSpec (Java 21), including
  all 18 paths, exact-build routing, legacy compatibility, trusted CDN,
  resume headers, rejected redirects, loop bounds, cancellation.
- 16 existing component UI/boundary Node tests passed on clean patched source;
  new safe diagnostic codes checked.
- Wrapper accepts simulated future official identity, rejects current/QA after
  explicit guard; no production version chosen or signed APK built.
- Current GitHub mirror downloaded anonymously: all 18 hashes/lengths matched.
  A real 100-byte Range request for Smart returned HTTP 206, exact
  Content-Range and correct bytes. Exporter reproduced all 18 assets.
- No Android build or device acceptance for the new routing, no Actions,
  no app deployment, no change to Cloudflare or main/source baseline.
