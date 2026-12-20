# Fork build of @stll/folio-core 0.97.0

This branch holds the built package, made from branch `omz/folio-0.47.0` of this repository, which is the upstream
commit `81974c122` ("chore: version packages", the release of @stll/folio-core 0.97.0 and @stll/folio-react 0.47.0)
plus the commits on that branch; this package carries the three in `packages/core`:

- A room's copies stay equal through list edits and their undo. The session normalizes list rendering after a batch's
  operations (the indentation a numbering level lays out) while the room's sequencer and its clients apply the
  operations alone; the undo of a list toggle then expected what only the session held, was refused as stale, and
  the editor stopped following the room. The operations that make the normalization now travel with the batch.
  A batch is also sent as JSON carries it, without the private symbol-keyed handles the session's model objects hold
  (they failed the batch's plain-JSON check, which stopped the room after, for example, undoing an inserted table).
- Table rules thinner than a device pixel stay on screen. Word's thinnest rule is two thirds of a CSS pixel; WebKit
  snaps boxes and background tiles to whole device pixels and dropped such a band at some fractional offsets, so at
  1x a grid table lost its column lines and most row lines there. On a screen the band is now at least one device
  pixel; content placement and the display list keep the rule's own width.
- Tab moves between table cells. The canonical input boundary took Tab before the keymap's cell navigation and
  typed a tab; Tab and Shift+Tab in a cell now move to the next and previous cell, and Tab in the last cell adds a
  row and moves into it (source commit f9e0f1073).

Built with `bun run build` (Bun 1.5.0) in `packages/core`. Every file is byte-identical to the 0.97.0 release except
`dist/canonical/canonicalSession.{js,d.ts}`, `dist/controller/canonicalCollaboration.js`,
`dist/layout-painter/renderTable.js`, `dist/controller/canonicalInput.{js,d.ts}`,
`dist/controller/canonicalStructure.d.ts`, `dist/controller/hiddenEditorManager.js`, the six changed sources under
`src/`, and `package.json` (version `0.97.0-omz.3`, no scripts or dev dependencies). Licence: Apache-2.0, unchanged (LICENSE, NOTICE.md).
