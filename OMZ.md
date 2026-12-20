# Fork build of @stll/folio-core 0.97.0

This branch holds the built package, made from branch `omz/folio-0.47.0` of this repository, which is the upstream
commit `81974c122` ("chore: version packages", the release of @stll/folio-core 0.97.0 and @stll/folio-react 0.47.0)
plus two commits; this package carries the first:

- A room's copies stay equal through list edits and their undo. The session normalizes list rendering after a batch's
  operations (the indentation a numbering level lays out) while the room's sequencer and its clients apply the
  operations alone; the undo of a list toggle then expected what only the session held, was refused as stale, and
  the editor stopped following the room. The operations that make the normalization now travel with the batch.
- A batch is sent as JSON carries it, without the private symbol-keyed handles the session's model objects hold
  (they failed the batch's plain-JSON check, which stopped the room after, for example, undoing an inserted table).

Built with `bun run build` (Bun 1.5.0) in `packages/core`. Every file is byte-identical to the 0.97.0 release except
`dist/canonical/canonicalSession.{js,d.ts}`, `dist/controller/canonicalCollaboration.js`, the two changed sources
under `src/`, and `package.json` (version `0.97.0-omz.1`, no scripts or dev dependencies).
Licence: Apache-2.0, unchanged (LICENSE, NOTICE.md).
