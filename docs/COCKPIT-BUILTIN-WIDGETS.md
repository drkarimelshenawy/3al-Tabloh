# Cockpit: Radio and Car Model widgets

Radio and Car Model are optional built-in widgets in the AutoHome and Drive Mode editor. Existing layouts keep their saved positions, visibility, and Android app-widget IDs. The new placements are initially hidden.

- **Radio:** uses the existing Internet Radio station list and audio player; it does not require a separate audio session or connect just because the widget is visible. The widget opens the station chooser when parked and provides play/pause and saved-station navigation. With Radio visible, the existing Music transport remains a music source picker instead of doubling as a radio control. The existing media session still describes what is actually playing.
- **Car Model:** select the widget in the editor and choose a shape and view. Changes preview on the board, participate in Undo/Cancel, and are saved with that layout. It reuses shipped Garage and Design Studio artwork and does not change the active Garage vehicle.
- **Circuit AutoHome Music:** the existing player's previous/play/next controls use a compact row and a round Play button. The idle state shows a single source-picker action. Narrow placements keep Play and the main text readable.

Browser checks use the normal cockpit page and seeded local test records. They are not Android hardware, real stream, or signed APK validation.
