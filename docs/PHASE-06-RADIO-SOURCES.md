# Phase 06 — Tabloh Radio source and rights review

Checked 2026-12-12. Scope: four official Egyptian or Arabic broadcasters. **No eligible preloaded station identified.** An official listen page, a publicly reachable URL, or a third-party directory listing is not permission to package or play the audio inside Tabloh. This records evidence for a product launch gate, not a definitive legal opinion.

| Candidate | Official source and access | What is missing / decision |
| --- | --- | --- |
| Nile FM (Egypt, music) | [Nile FM website terms](https://nilefm.com/terms-of-use) permit streaming from its own website under the terms; its [official app page](https://nilefm.com/download) describes its own live stream. | The terms restrict republication, redistribution and commercial exploitation without the relevant rights; the separate article exception is not a live-audio grant. No third-party app or native-player authorization established. Do not include. |
| Nogoum FM (Egypt, Arabic music) | [Official usage policy](https://www.nogoumfm.net/policy/) and [official station information](https://www.nogoumfm.net/about-us/). | Policy restricts non-personal use and commercial rebroadcast without written permission. It also mentions Creative Commons 4.0 generically without identifying a live-feed licence. Do not infer that this covers the broadcaster's live signal, recordings, or logos. No third-party app grant established. |
| Quran Radio from Cairo (Egypt, Quran) | [Official portal](https://misrquran.gov.eg/) and [Egyptian communications ministry launch release](https://mcit.gov.eg/Ar/Media_Center/Press_Room/Press_Releases/99059) document public listening through the official portal and app. | Public access does not license third-party in-app playback. No express authorization for the live signal or recorded performances found in the official materials reviewed. |
| Monte Carlo Doualiya (Arabic news/general) | [Broadcaster's station profile](https://www.francemediasmonde.com/en/our-media/monte-carlo-doualiya/) and [reception channels](https://www.francemediasmonde.com/en/our-media/fmms-media-reception/) describe official digital distribution and broadcast partners. The station domain's own site could not be checked via web indexing because of access restrictions. | Distribution through named partners does not extend rights to unrelated apps. No open third-party app or raw-stream grant verified in accessible sources. |

No underlying stream was requested, extracted, recorded, or entered in the catalogue, and no broadcaster was contacted. HTTPS endpoint, codec and playback status are therefore **not tested**, not presumed unavailable.

## Acceptance before adding a preset

1. Save dated, official permission that specifically covers reproducing the station name and playing the **live feed in a third-party app** on intended platforms, in relevant territories and with the intended monetization. Check separately for artwork and marks. Confirm whether the permitted method is the official player only or a direct feed; do not convert an official player embed into a raw audio integration.
2. For an approved direct feed, record its provider-supplied HTTPS address, any expiry/region/authentication limits and media format. Check that it fits the current parked-entry constraints (public-style hostname; no credentials, query tokens, or custom port) and test playback, timeout, retry and Stop on authorized targets. Do not bypass access, preserve a playback-only distinction, and do not add recording.
3. Until the rights and technical checks pass, leave the station out of bundled presets. Keep the current manual entry for sources the user has permission to use. Internet radio is not FM.

## Directory follow-up (2026-12-13)

- [Radios Arabic terms](https://www.radioarabic.org/terms) describe an intermediary directory and restrict use of its service to personal/non-commercial purposes. This does not authorize Tabloh to package its directory or underlying feeds.
- [OpenRadio terms](https://openradio.world/terms) describe a Radio Garden-sourced directory and MIT licensing of the project's own code, not a blanket licence to use broadcasters' streams.
- [AfricaRadioHub rights statement](https://africaradiohub.com/stream-rights) describes community-maintained directory metadata. It does not supply an express broadcaster grant for Tabloh.

No additional eligible preset was verified. Keep manual authorized-link entry. No new network endpoints or presets added.

## Permission request route (2026-12-13)

- [Nile FM official contact form](https://nilefm.com/contact-us) and [Nogoum FM official privacy contact](https://policy.nogoumfm.net/) can route a request to Nile Radio Productions. Ask for the licensing/distribution team; these are contact routes, not a permission grant.
- [France Médias Monde distribution information](https://www.francemediasmonde.com/en/our-media/fmms-media-reception/) identifies the official distribution context for Monte Carlo Doualiya.
- [RadioHear terms](https://radiohear.com/terms) and [Open Air terms](https://openairglobalradio.com/terms) confirm directory listings alone do not grant redistribution/commercial use rights.

Suggested request (not sent): We are developing 3al-Tabloh, an Egyptian vehicle-management application. Would you authorize direct live HTTPS playback of your station inside our Android and web app in Egypt, including personal in-vehicle use, without recording or restreaming? Please specify the approved endpoint or player, territories, commercial/advertising restrictions, station-name/logo permissions, reporting requirements and any written agreement required. No permission or affiliation is assumed before your response.

## Follow-up: rights-backed Arabic candidate, not a bundled preset

- MP3Quran's [copyright policy](https://www.mp3quran.net/privacy-en.html) grants developers permission to use its links and explicitly includes its own Qurango domain. Its [official developer radio documentation](https://mp3quran.org/ar/api) lists the direct Qurango stream for Radio Alzain Mohammad Ahmad. This is an Arabic Qur’an station, not a claim of Egyptian origin and not Cairo Quran Radio. Use only the publisher's direct playback link, not third-party directories, logos or recording.
- A bounded HTTPS GET returned HTTP 200 and audio/mpeg. A short streamed decode succeeded without saving any audio. Chromium then played the same live stream through the app radio and local-media scripts in an isolated form fixture: Load sent no stream request, explicit Play advanced the media clock, and Stop unloaded the source. This is not an Android device playback or availability guarantee. Android acceptance and an Egyptian station with separately verified rights remain open. No publisher was contacted and no preset was bundled by this check.
