/** Zero-width cached pagination boundary preserved from DOCX. */
import type { NodeExtension } from "../types.js";
/**
 * The node name, for callers that have to ask whether anything is LEFT in a
 * paragraph. This node is zero-width and carries no revision of its own, so a
 * paragraph holding only these holds nothing a reader would see.
 */
export declare const RENDERED_PAGE_BREAK_NODE_NAME = "renderedPageBreak";
export declare const RenderedPageBreakExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
