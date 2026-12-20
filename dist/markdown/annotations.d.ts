/**
 * Encoders for constructs markdown can't express natively: tracked changes and
 * comments. Three modes: `html` (default), `pandoc`, `strip`. Renderers call
 * the wrap functions with the already-rendered inner text; the wrappers decide
 * whether to emit an `<ins>`/`<del>`/`<comment>` HTML tag, the Pandoc-flavoured
 * bracketed span equivalent, or to drop the wrapper entirely.
 *
 * Ported from eigenpal/docx-editor PR #595.
 */
import type { TrackedChangeInfo } from "../types/document.js";
import type { RenderContext } from "./types.js";
export declare function wrapInsertion(ctx: RenderContext, info: TrackedChangeInfo, inner: string): string;
export declare function wrapDeletion(ctx: RenderContext, info: TrackedChangeInfo, inner: string): string;
export declare function wrapMoveFrom(ctx: RenderContext, info: TrackedChangeInfo, inner: string): string;
export declare function wrapMoveTo(ctx: RenderContext, info: TrackedChangeInfo, inner: string): string;
export declare function wrapComment(ctx: RenderContext, meta: {
    id: number;
    author?: string;
}, inner: string): string;
