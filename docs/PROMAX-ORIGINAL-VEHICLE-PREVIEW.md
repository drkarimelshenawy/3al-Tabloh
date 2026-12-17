# Original vehicle artwork across surfaces

Base: a03aa3a7cb8e111aadb8707a5116d57b5edcbfff. Existing original resources are reused unchanged; no synthetic geometry or new artwork is introduced.

The shared registry prefers a personal photograph, then a matching make/model reference (a recorded year must match, while unspecified years are labelled). AutoHome and Drive use the same artwork in the existing vehicle card. Garage applies original artwork to matching default image slots, preserving personal photos and explicit legacy pilot selections. Vehicle Health shows the original image only for the same active vehicle as the report, with generation guards. Design Studio adds a separate read-only active vehicle preview and leaves design presets untouched. The explicit 2D paint choice is stored by vehicle ID, kind, make/model and year; original restores the unpainted source. Existing model demo and OBD transport are untouched.

Validation: registry loaded with 400 existing catalogue entries; 23 targeted assertions in an isolated JS test (not a browser or decoder test). Syntax checks on edited JS. Browser, actual image decoding, cross-surface interactions, Android, offline cache persistence and real OBD acceptance are pending; no GitHub Actions triggered. Generic existing icons remain as fallback when no matching artwork is available. No claim of model-year-specific photo where the archive does not identify a year. Paint settings are local to the browser/device; backup integration not verified.

## Production Garage card cleanup

Garage shows one image in the parking bay: the owner's photo, then an
available make/model match, then an explicitly chosen generic illustration
(labelled as such), or a neutral placeholder with **Add photo**. A late
generic image decode must not replace a matched image. The former
“Original image” and “Mint” experiment buttons are no longer mounted on
Garage cards; existing linked-model preferences, photos and artwork files are
not rewritten or removed.

Source credits are separate from vehicle actions. The offline reference
registry retains its CarMate / MyCar Pro source metadata. The distinct Mint
generic sedan demo remains recorded as CC0-1.0 in the model registry. Neither
source name is a label on a production Garage action.
