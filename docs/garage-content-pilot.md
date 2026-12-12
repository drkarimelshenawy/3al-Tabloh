# Phase 02 pilot: one optional Garage illustration

- The blue generic sedan PNG is original artwork made for this project, with no third-party logos, artwork, or model likeness. It is permitted for distribution with 3al-Tabloh.
- The catalogue is compiled into the first-party app script. The media file is fetched only on a user download; verification covers HTTPS origin, PNG type, size, SHA-256 and dimensions. The image URL is not in the service-worker precache.
- Select a current car using the default Garage image. In Content Center, download the illustration and choose **Use for current car**; open Garage. The image is read from the manager's verified local blob. Other cars, motorcycles, personal photos and existing custom appearances are unchanged.
- The pilot keeps one local Garage selection, not a change to a vehicle record or cloud backup. **Restore default image** clears the selection. Remove content becomes available after reset. A missing, failed or unverified optional image leaves the default in place.
- The static file travels with the test build, including the current Capacitor packaging path. This does not establish remote native asset delivery, an APK size reduction, or Android compatibility. An HTTPS web origin or compatible app origin is required.
- Focused checks: `node --test tests/garage-content-pilot.test.cjs tests/tabloh-asset-manager.test.cjs`. Browser fixture with real Content Center, the Garage decorator and browser IndexedDB: `node tests/content-center-browser.cjs` (Playwright Chromium).
