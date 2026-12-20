/**
 * Stamp `data-sdt-*` attributes on a painted block element from the
 * fragment's `sdtGroups` projection.
 *
 * The innermost group drives the boundary chrome and the widget delegation
 * layer; the full outer→inner stack is exposed as a JSON list so a hover
 * surface or addressing API can walk it. The painter side is intentionally
 * passive — CSS draws the boundary based on `data-sdt-boundary`, and the
 * widget layer reads the rest to render interactive triggers.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { SdtGroup } from "../layout-engine/types.js";
export declare function applySdtDataAttrs(el: HTMLElement, sdtGroups: readonly SdtGroup[] | undefined): void;
/**
 * Identities of every block-level content control (`w:sdt`) that encloses the
 * given selection — used to keep a control's boundary visible while the caret
 * is inside it (Word-style focus), independent of mouse hover. Both ends of a
 * range are collected so a selection straddling a control still lights it up.
 *
 * Ported from eigenpal/docx-editor `layout-painter/sdtBoundary.ts`. Upstream
 * keyed the set on `sdt@${pos}` to match per-control boundary boxes; this fork
 * stamps the SDT node's PM position as `data-sdt-pm-pos` on the painted block
 * elements (see `applySdtDataAttrs`), so the identity here is the stringified
 * `$pos.before(d)` — which is exactly that PM position — keeping the returned
 * ids in lockstep with what `applySdtFocus` hit-tests against.
 */
export declare function enclosingSdtGroupIds(doc: PMNode, from: number, to: number): Set<string>;
/**
 * Toggle the `.is-focused` reveal class on every painted block whose enclosing
 * content control encloses the caret. Kept separate from any hover-driven
 * reveal so the two paths never clear each other. Matches the fork's
 * `data-sdt-pm-pos` stamping (upstream matched `.layout-block-sdt-box`'s
 * `data-sdt-group-id`, which this fork does not paint).
 */
export declare function applySdtFocus(container: HTMLElement, focusedIds: Set<string>): void;
