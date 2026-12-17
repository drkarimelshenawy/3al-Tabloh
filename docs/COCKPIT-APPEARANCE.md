# Appearance and design in AutoHome and Drive Mode

Open **Settings → Appearance and design**. Switch between AutoHome and Drive Mode at the top. Each mode has five base identities; My Custom Themes is a separate collection, not a sixth built-in identity.

- **Interface theme:** preview a base theme or a saved custom theme. Applying writes only the current surface. Previously applied settings are retained per identity and surface.
- **Customize selected theme:** live before/after, apply or cancel, section/theme defaults, text style/size/tone, lighting, wallpapers, card shapes, gauges and vehicle visuals. Arrange cards through the existing layout editors. In Drive Mode use the orientation tabs and save each orientation separately; a never-edited orientation falls back to its existing settings. AutoHome lets each of the seven theme-grid cards choose a tint, row, column, width and height for each orientation, with swap and reset controls. Drive Mode has individual tints plus sizing and position controls for cards supported by the active layout, a shared side and size choice for the map and instrument panel, and a fixed area for safety-critical guidance. Colors are blended against the theme surface so labels stay legible. The portrait map remains above the instruments in Drive Mode, and the AutoHome grid rejects overlaps or a map below its minimum size.
- **Standby:** opens AutoHome's real standby controls. Automatic standby remains opt-in and requires a verified stop; it cannot interrupt an active route or trip.
- **Clocks:** choose the clock style and time formatting. On compact headers seconds are suppressed to keep all status controls reachable.
- **Performance** and **Navigation** are reached from their own settings sections. App dock settings are also reachable from the existing dock settings.

Named presets use the existing library and can be previewed, renamed, duplicated, deleted explicitly or transferred as settings text. Local theme photos are previewed without writing to storage, then saved only on apply or save as a custom theme. They are not uploaded or included in the custom preset text. Replacing a photo reclaims old copies only if no appearance record or named preset still references them, and only on browsers that can coordinate storage writes across tabs. Rendered vehicle art affects the theme only, not Garage records, photos or live sensors.

Legacy appearance and backup tooling remains reachable as a secondary entry; its saved data is not deleted. The old standalone URL is retained for links and legacy functions. Tooling preserves the existing source for real vehicle/OBD data and the existing parked-to-edit gates.

Browser and packaged WebView assets can be verified locally without GitHub Actions. Android hardware, native UI and Android gesture acceptance require a signed build and physical device.
