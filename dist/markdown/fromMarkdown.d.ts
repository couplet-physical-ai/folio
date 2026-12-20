import type { Document } from "../types/document.js";
/**
 * Convert a markdown string to a parsed `Document`. Synchronous. The result is
 * ready to hand to the editor (`<DocxEditor document={…} />`) and to re-export
 * via {@link toMarkdown}.
 */
export declare function fromMarkdown(markdown: string): Document;
