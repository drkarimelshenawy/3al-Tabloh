# Source organization for the original website script

This is a **zero-behavior-change refactor**: nine ordered source fragments reproduce
`assets/app.js` **byte-for-byte**. The browser still loads one bundled script
through its existing `index.html`; no loader, module imports, script timing,
database schema, routes, or APIs were changed.

Run `npm run build` to concatenate the fragments or `npm run verify:bundle`
to refuse a mismatch. Run `npm run check` and `npm test` before release.

These `.part` files are **not** standalone JavaScript modules. They are ordered
pieces of the same original IIFE, so no lexical scoping or initialization order
changes are introduced. Future feature-module extraction must have dedicated
integration tests before changing runtime boundaries.

Do not hand-edit `assets/app.js` without synchronizing these sources.
