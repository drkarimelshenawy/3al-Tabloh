# Editing the widget board

AutoHome and themed Drive Mode share a transactional editor. Open it with the
pencil or by holding an empty part of the board. Each orientation has its own
saved layout. A draft is not written until Save.

- Drag a widget into free grid space, drag it onto another widget to swap, or
  use **More → Swap positions**. Use the resize handles; arrow keys provide
  a one-grid-step equivalent. Only valid swaps and replacements are offered.
- Use **Add** to place a widget in available space, or use the + in an exact
  template slot. Android widget placement respects provider sizing and can try
  cells larger than the generic placeholder when the user did not specify a
  slot. It never shrinks other widgets to make room.
- Supported controls only are shown on Android widget handles. Even compact
  horizontal-only and vertical-only providers retain the right handles.
- Undo, redo, and cancel work before Save. Rotate with a draft and the editor
  closes without writing either orientation; a notice explains the unsaved
  changes. Reopen in the desired orientation. Widget IDs from cancelled drafts
  are released without deleting IDs retained by the saved layout.
- Drive Mode pins the map and speed cards. The legacy fallback and normal
  board both respect the same parked/no-active-trip-or-guidance layout gate.
  If that gate changes, the editing session closes without saving.

Browser coverage includes both surfaces and orientations, real touch input,
native widget host mocks, orientation-specific storage, and guarded legacy
paths. Android hardware acceptance remains separate.
