/**
 * Render a single paragraph as a block of markdown. Three cases: heading style
 * → `#`…`######`; list item → indented marker + inline content (Word's exact
 * marker preserved); plain prose → escaped inline content. Word's `Quote` /
 * `IntenseQuote` styles become blockquotes. Ported from eigenpal/docx-editor
 * PR #595.
 *
 * A numbered heading keeps its number after the hashes (`## 1. Scope`).
 *
 * Which paragraphs those are is `builtInStyles`' decision, not this file's: the
 * id `Nadpis1` and the id `Heading1` are the same heading, and `ClauseHeading1`
 * is not one at all.
 */
import type { DocxPackage, Paragraph } from "../types/document.js";
import type { RenderContext } from "./types.js";
/**
 * Where a paragraph is written. A table cell holds inline content only: GFM
 * and the HTML a cell falls back to read `## ` or `> ` there as literal text,
 * so a heading or quote in a cell writes its text as prose does, and the
 * readers that list the cell's paragraph see the same words.
 */
export type ParagraphPlacement = "flow" | "tableCell";
/**
 * Render a paragraph and return the block text. No surrounding blank line: the
 * caller joins blocks.
 */
export declare function renderParagraph(ctx: RenderContext, pkg: DocxPackage | undefined, para: Paragraph, placement: ParagraphPlacement): string;
/** List items declare the boundary needed to preserve their Markdown structure. */
export type RenderedParagraph = {
    type: "paragraph";
    markdown: string;
} | {
    type: "listItem";
    markdown: string;
    separation: "tight" | "loose";
};
/**
 * Render a paragraph. A list item is a paragraph that shows a marker, which is
 * when the list counter gives it a label: a numbered heading renders as a
 * heading, and a level that hides its marker (`w:vanish`) or that its list
 * does not define as prose, as every other reader reads them.
 */
export declare function renderParagraphBlock(ctx: RenderContext, pkg: DocxPackage | undefined, para: Paragraph, placement: ParagraphPlacement): RenderedParagraph;
