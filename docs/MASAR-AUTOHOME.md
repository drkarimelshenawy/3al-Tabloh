# Masar · Graphite and Copper

Masar is an optional AutoHome identity, outside the five shared featured
identities. It cannot be selected or loaded as a Drive Mode profile. Existing
layouts and pinned app shortcuts are retained.

## Layers and defaults

- The screen background (including custom color, selected photo, and dimming)
  is separate from the ordered board. Masar's decorative road is a local SVG
  and has a separate on/off switch. It has no pointer events.
- The speed, trip, weather, and music treatments are standalone appearances in
  the widget editor. They reuse the existing renderers, readings, player, and
  navigation. The vehicle uses the existing transparent, independently selected
  Garage artwork; choosing its shape, viewing angle, or paint never changes the active vehicle.
- A 12×12 grid places trip/weather/music in the left column on wide screens;
  tall screens put trip and weather side by side after the vehicle/cluster, and
  media in the bottom row. The speed and vehicle are separate editable cells.
- Both orientations can be adjusted, saved, undone, or reset independently.
  A widget can be moved, resized, hidden or replaced; appearance and tint are
  configured in the same editor. Android third-party widgets still control
  their own internal contents and capabilities.
- The status bar has a full/compact option. Clock, accent, font, and wallpaper
  use the existing Design Studio. The dock can be positioned separately for each Masar orientation; the
  built-in shortcuts can be independently ordered or hidden. Pinned Android
  apps remain shared with AutoHome. Editing remains subject to the parked guard.

## Verification

`tests/masar-autohome-browser.cjs` uses the production cockpit entry in a real
browser. Test readings used in screenshots are explicitly fixtures. The
browser is not an Android or signed-APK acceptance test.

Drive Mode is the first default Masar dock shortcut. It can be reordered or
hidden like the other entries; the underlying map remains a separate shortcut.
Music remains in the available dock list. Masar's per-orientation dock can also
pin installed apps without changing other themes' pins; no more than five
entries are shown. The independent Drive Mode icon widget is in AutoHome's
widget library, not on the default Masar board. It can be placed, resized, and
removed like other tiles.
