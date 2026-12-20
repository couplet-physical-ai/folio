/**
 * Inline nodes that occupy a position and show nothing.
 *
 * Bookmark and move-range boundaries, range and text-box anchors, comment
 * references, and Word's cached pagination boundaries all exist so a position
 * survives an edit. None of them is paragraph content for paragraph-mark
 * retention; comment references still occupy one logical offset unit.
 *
 * - *Does deleting this block have to mark it?* No — marking it produces a
 *   document the serializer refuses.
 * - *Does it keep a paragraph whose mark goes?* That is the engine's one
 *   paragraph-content rule (`paragraphContentVerdict` in
 *   `@stll/docx-core/ops`): range boundaries survive as carriers, while a
 *   comment reference transfers to a surviving paragraph; a cached page break
 *   does not.
 *   Each anchor names the engine item it stands for, so the editor and the
 *   engine decide every paragraph-mark outcome alike.
 */
import type { Node as PMNode } from "prosemirror-model";
import { type ParagraphContentVerdict } from "@stll/docx-core/ops";
export declare const isZeroWidthAnchor: (node: PMNode) => boolean;
/**
 * Whether the textblock holds content its paragraph mark must not take away,
 * by the engine's rule: the paragraph's width, and each anchor directly in
 * it counted as the engine item it stands for. The accepted view excludes
 * payload carried by a pending deletion or move source.
 */
export declare const paragraphContentOf: (block: PMNode, view?: "current" | "accepted") => ParagraphContentVerdict;
