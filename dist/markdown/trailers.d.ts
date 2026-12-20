/**
 * Trailer sections appended after the document body: footnote definitions, the
 * hyperlink reference list (`hyperlinks: "reference"`), and the comments
 * sidecar (`comments: "sidecar"`). Split out of `internals` so the renderers
 * can import `pushWarning` without pulling in `renderBlock` (which would form an
 * import cycle). Ported from eigenpal/docx-editor PR #595.
 */
import type { Document } from "../types/document.js";
import type { RenderContext } from "./types.js";
/**
 * Append footnote definitions, the hyperlink reference list (for
 * `hyperlinks: "reference"`), and the comments sidecar block (for
 * `comments: "sidecar"`). Each section is emitted only when its corresponding
 * refs accumulator has entries.
 */
export declare function appendTrailers(ctx: RenderContext, doc: Document, body: string): string;
