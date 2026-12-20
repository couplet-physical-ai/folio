/**
 * Lifted from
 * https://github.com/eigenpal/docx-editor/blob/main/packages/core/src/prosemirror/utils/findParagraphByParaId.ts
 * (Apache-2.0). Keep in sync upstream.
 */
import type { Node as PMNode } from "prosemirror-model";
/**
 * ProseMirror position range for the paragraph (or any textblock) whose
 * `paraId` attribute equals `paraId`. Returns the inclusive `from` and
 * exclusive `to` positions, plus the node, so callers can both target
 * the paragraph (e.g. addMark over its text range) and inspect it.
 *
 * `from` is the position immediately before the textblock; `to` is
 * `from + node.nodeSize`. The text content lives at `[from + 1, to - 1]`.
 *
 * Returns null if no textblock with that paraId exists.
 */
export declare const findParagraphByParaId: (doc: PMNode, paraId: string) => {
    node: PMNode;
    from: number;
    to: number;
} | null;
/**
 * Sugar over {@link findParagraphByParaId} when callers only need the
 * `from` position (e.g. to feed `scrollToPosition`).
 */
export declare const findStartPosForParaId: (doc: PMNode, paraId: string) => number | null;
