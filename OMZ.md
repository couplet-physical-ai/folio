# Fork build of @stll/folio-react 0.47.0

This branch holds the built package, made from branch `omz/folio-0.47.0` of this repository, which is the upstream
commit `81974c122` ("chore: version packages", the release of @stll/folio-core 0.97.0 and @stll/folio-react 0.47.0)
plus three commits; this package carries the second and the third:

- A remote peer's name tag sits at its caret. The caret is drawn in the selection overlay's coordinates (an overlay
  as wide as the window, centred on the pages) but the tag was placed in the viewport's, so it floated away from the
  caret by half the difference between the window and the page width.
- A host that hides folio's toolbar can show and hide the comments: `DocxEditorRef.toggleComments()` does what the
  toolbar's comments toggle does (a column beside the page where it fits, a drawer where it does not), and the
  `onCommentsShownChange` prop reports whether they are on screen and how many threads are open.
- Table rules stay one device pixel wide under the zoom: the paged editor sets the core's `--folio-device-px` on the
  viewport it scales (`1px / (devicePixelRatio × zoom)`), so at fit-width on a phone the rules no longer vanish
  (source commit 193cd13de; needs the core build 0.97.0-omz.4 or later).

Use it with the fork build of @stll/folio-core 0.97.0-omz.1 (branch `omz-dist-folio-core`), which carries the first
commit (a room's copies stay equal through list edits and their undo; batches travel as plain JSON): its dependency
stays `^0.97.0`, so the consumer pins the core build with an override (one copy of the core).

Built with `bun run build` (Bun 1.5.0) in `packages/react`. Every file is byte-identical to the 0.47.0 release except
`dist/index.js`, `dist/components/DocxEditor.props.d.ts`, the four changed sources under `src/`, and `package.json`
(version `0.47.0-omz.4`, no scripts or dev dependencies). Licence: Apache-2.0, unchanged
(LICENSE, NOTICE.md).
