/**
 * Render inline content (runs, hyperlinks, comment-range markers, tracked
 * changes) to markdown. Operates on the `ParagraphContent[]` of a paragraph, or
 * the equivalent inline lists inside hyperlinks and tracked-change wrappers.
 *
 * Inline marks are rendered as character-precise wrappers around the affected
 * runs. Comments and tracked changes become configurable annotation tags via
 * `./annotations`. Ported from eigenpal/docx-editor PR #595 (folio adds the
 * `footnotes: "strip"` gate).
 */
import type { DocxPackage, ParagraphContent } from "../types/document.js";
import type { RenderContext } from "./types.js";
/**
 * Inline marks we recognize. Order matters: we open from outermost to innermost
 * so the output reads cleanly (`***bold italic***`), not the reverse.
 */
type MarkKey = "bold" | "italic" | "code" | "strike";
export declare function applyMarks(text: string, marks: readonly MarkKey[]): string;
/**
 * The character beside a run's delimiters: `""` at the paragraph's edge,
 * `undefined` when it cannot be told (read as a letter, the strictest case).
 */
type Neighbor = string | undefined;
type RunNeighbors = {
    before: Neighbor;
    after: Neighbor;
};
/**
 * Render the full inline content of a paragraph, tracking comment-range
 * boundaries to apply the configured wrapper.
 */
export declare function renderParagraphInline(ctx: RenderContext, pkg: DocxPackage | undefined, content: readonly ParagraphContent[], paraId: string | undefined, edges?: RunNeighbors): string;
export {};
