/**
 * Block-level dispatcher. Walks `BlockContent[]` and joins the rendered
 * markdown for each block, suppressing redundant blank lines between list items
 * of the same list. Ported from eigenpal/docx-editor PR #595.
 */
import type { BlockContent, DocxPackage } from "../types/document.js";
import type { RenderContext } from "./types.js";
export declare function renderBlocks(ctx: RenderContext, pkg: DocxPackage | undefined, blocks: BlockContent[]): string;
