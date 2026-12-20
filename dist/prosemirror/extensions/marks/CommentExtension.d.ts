/**
 * Comment Mark Extension — highlights text that has comments
 *
 * Applied to text ranges between commentRangeStart and commentRangeEnd.
 * The comment ID links to the Comment object in the document model.
 */
import type { MarkExtension } from "../types.js";
export declare const CommentExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
