/**
 * ProseMirror-position → page-index helpers for the layout engine.
 *
 * Framework-neutral utilities shared by every rendering adapter: locating the
 * page whose layout fragments cover a PM position, plus the exhaustiveness
 * guard for `FlowBlock`-shaped switches.
 */
import type { Layout } from "./types.js";
/**
 * Exhaustiveness guard for `FlowBlock`-shaped switches. Call from the
 * `default` arm with the still-typed value; TypeScript will refuse to
 * compile if any variant of `FlowBlock` was missed. The thrown error
 * names the calling site so runtime failures (e.g. an old adapter
 * compiled against a newer core) point future debuggers at the contract.
 */
export declare function assertExhaustiveFlowBlock(block: never, site: string): never;
/**
 * Page index (0-based) whose layout fragments cover `pmPos`, or null if none.
 * Used when the painted DOM may not yet have `[data-pm-start]` for this position (virtualization).
 *
 * Range semantics: `[pmStart, pmEnd)` — half-open, matching ProseMirror's
 * `pos + nodeSize` convention. Boundary positions belong to the next fragment,
 * so when a fragment ends at the same position the next one starts, the next
 * fragment wins (avoids returning the previous page for the start of the
 * next paragraph).
 */
export declare function findPageIndexContainingPmPos(layout: Layout, pmPos: number): number | null;
/**
 * The 1-based page that shows editor position `pmPos`, or null. A caret at a
 * paragraph's end sits on its last fragment's exclusive end bound, so that
 * bound falls back to the position before it.
 */
export declare function findPageNumberAtEditorPosition(layout: Layout, pmPos: number): number | null;
