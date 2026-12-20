/**
 * Inline wrapper mark — the transparent wrappers a leaf sits inside.
 *
 * One mark for every wrapper kind rather than one mark per kind: ProseMirror's
 * mark set is unordered across types, so two marks could not say which wrapper
 * is inside which. The nesting lives in the `stack` attr, outermost first, and
 * the mark excludes itself (ProseMirror's default) because a second one would
 * be a second answer to the same question.
 *
 * `inclusive: false` so typing at the end of a wrapped span does not silently
 * extend the wrapper over text the author wrote outside it.
 */
import type { MarkExtension } from "../types.js";
export declare const INLINE_WRAPPER_MARK_NAME = "inlineWrapper";
export declare const InlineWrapperExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
