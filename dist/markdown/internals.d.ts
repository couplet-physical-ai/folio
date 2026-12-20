/**
 * Internal helpers shared by the markdown converter: context construction and
 * warning dedupe. Kept free of renderer imports so the renderers can import
 * `pushWarning` without forming an import cycle (trailer emission, which needs
 * `renderBlock`, lives in `trailers.ts`). Ported from eigenpal/docx-editor
 * PR #595, trimmed to the sync continuous path.
 */
import type { NumberingDefinitions, StyleDefinitions } from "../types/document.js";
import { type NoteReferenceKind } from "../utils/noteReferenceLabels.js";
import type { MarkdownOptions, RenderContext } from "./types.js";
/**
 * Build a fresh `RenderContext` from caller options, applying defaults. The
 * `footnotes` default is `"keep"` (folio addition over upstream #595).
 *
 * The document's styles are indexed once here: every paragraph asks the index
 * whether it is a heading or a quote, so rebuilding it per paragraph would
 * make the render quadratic.
 */
export declare function newContext(opts?: MarkdownOptions, styles?: StyleDefinitions | undefined, numberingDefinitions?: NumberingDefinitions | undefined): RenderContext;
/**
 * Push a warning into the context, deduplicating against existing entries so
 * recurring messages appear at most once.
 */
export declare function pushWarning(ctx: RenderContext, message: string): void;
/**
 * Number a footnote or endnote reference in reading order and record its
 * note for the definitions trailer on the note's first reference. Returns the
 * marker the body shows and the trailer repeats (`[^1]`, `[^e1]`).
 */
export declare function numberNoteReference(ctx: RenderContext, kind: NoteReferenceKind, refId: number): string;
