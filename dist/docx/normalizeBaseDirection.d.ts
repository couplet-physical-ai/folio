/**
 * Model-level RTL base-direction normalization.
 *
 * The in-editor AutoBidiDetection runs on the ProseMirror doc, so it only
 * reaches a save when `getDocument()` can read the editor view's state. If the
 * body view was never instantiated, `buildCurrentDocument` falls back to the
 * untouched `history.state` Document, which would export RTL-led paragraphs
 * without `w:bidi`. This pass fills the same gap at the model layer: it sets
 * `bidi` on undecided RTL-led paragraphs while leaving explicit decisions
 * (`true`/`false`) and LTR paragraphs alone.
 *
 * Detection mirrors the editor's first-strong rule via `detectBaseDirection`.
 * Text extraction walks the live content: runs, hyperlinked runs, simple/complex
 * field results, and the live tracked-change/control wrappers (`insertion`,
 * `moveTo`, `inlineSdt`). Non-live content (`deletion` / `moveFrom`) is skipped,
 * matching the editor path.
 */
import type { Document } from "../types/document.js";
/**
 * Return a copy of `doc` with `bidi` filled in for undecided RTL-led body
 * paragraphs (including those nested in tables and block content controls).
 * A paragraph whose direction is set directly OR via its style / doc defaults
 * is left untouched.
 */
export declare const normalizeBaseDirection: (doc: Document) => Document;
