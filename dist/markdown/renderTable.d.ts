/**
 * Render a Word table as markdown. Two output modes, picked automatically per
 * table: GFM for simple tables (no merged cells, no nested tables); inline HTML
 * `<table>` with `colspan`/`rowspan` when the table has `gridSpan`, `vMerge`, or
 * a nested table. Multi-paragraph cells join their paragraphs with `<br>` in
 * both modes. Ported from eigenpal/docx-editor PR #595.
 */
import type { DocxPackage, Table } from "../types/document.js";
import type { RenderContext } from "./types.js";
/** Render a `Table` as markdown. Picks GFM vs HTML based on cell features. */
export declare function renderTable(ctx: RenderContext, pkg: DocxPackage | undefined, table: Table): string;
