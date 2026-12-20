/**
 * Image Drag Extension — handles drag-to-reposition for images
 *
 * Provides:
 * - Ghost outline visual during drag
 * - Drop indicator showing where image will land
 * - Inline images: reorder within text flow via ProseMirror's default drag
 * - Custom drag initiation from mousedown on selected images
 */
import type { Extension } from "../types.js";
export declare const ImageDragExtension: (options?: Partial<Record<string, unknown>> | undefined) => Extension;
