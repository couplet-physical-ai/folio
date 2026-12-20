# Fork build of @stll/folio-core 0.97.0

This branch holds the built package, made from branch `omz/folio-0.47.0` of this repository, which is the upstream
commit `81974c122` ("chore: version packages", the release of @stll/folio-core 0.97.0 and @stll/folio-react 0.47.0)
plus the commits on that branch; this package carries those in `packages/core`:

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
  row and moves into it (source commit f9e0f1073). The caret lands in the new row's first cell: the insertion already
  moved it into the new row, and a further next-cell move skipped to the second (source commit 9f3f6b24e).
- Table rules show at any zoom and on the table's right edge. The device-pixel floor is a custom property
  (`--folio-device-px`, set by the adapter on the viewport it scales to `1px / (devicePixelRatio × zoom)`), so the
  rules survive fit-width on a phone; a side rule on the grid's outer edge stays inside the table, whose clip removed
  the last column's right rule (source commit 193cd13de).
- Table rules survive the engine's pixel snapping at any zoom. WebKit snaps a box and each background tile to whole
  device pixels of the unscaled page before the zoom's scale, so a floor of `1px / (devicePixelRatio × zoom)` came
  out under one screen pixel at most offsets and vanished where both edges rounded together (a row's bottom rule at
  fit-width on a phone, the last row's included). The adapter's value is now the fewest whole device pixels that
  cover one screen pixel, `ceil(1 / zoom) / devicePixelRatio` CSS pixels (source commit 09149050d).
- A table clips its rules without being a scroll container. It clipped with `overflow: hidden`, which still scrolls;
  its row and edge handles reach 3px past it, so anything that scrolled a cell into view (find in page, a scripted
  click) scrolled the table: every rule moved and the first row's top rule was cut off. The table and the clip under
  repeated header rows now use `overflow: clip`, set after `hidden` for browsers without it (source commit 8151abb2c).

Built with `bun run build` (Bun 1.5.0) in `packages/core`. Every file is byte-identical to the 0.97.0 release except
`dist/canonical/canonicalSession.{js,d.ts}`, `dist/controller/canonicalCollaboration.js`,
`dist/layout-painter/renderTable.js`, `dist/controller/canonicalInput.{js,d.ts}`,
`dist/controller/canonicalStructure.d.ts`, `dist/controller/hiddenEditorManager.js`,
`dist/layout-painter/{index,renderTable}.{js,d.ts}`, `dist/prosemirror/extensions/nodes/TableExtension.{js,d.ts}`, the
eight changed sources under `src/`, and `package.json` (version `0.97.0-omz.6`, no scripts or dev dependencies). Licence: Apache-2.0, unchanged (LICENSE, NOTICE.md).
