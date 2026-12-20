import type { Node as PMNode } from "prosemirror-model";
import { type TextPosition } from "@stll/docx-core/ops";
/**
 * How many logical units an inline leaf takes, as the engine counts them:
 * text its characters, a zero-width anchor (a bookmark or range boundary)
 * none, a comment reference, a text-box anchor and any other atom one.
 */
export declare const legacyLeafUnits: (node: PMNode) => number;
/**
 * Where a body position shows in an editor document that is not a canonical
 * projection: the paragraph whose `paraId` is the position's block id, at the
 * position's offset counted in the engine's logical units (see `legacyLeafUnits`),
 * so zero-width anchors before the point do not move it. Null for another
 * story, an unknown paragraph, an offset past its end, or an ambiguous control edge.
 */
export declare const legacyEditorPositionAt: (doc: PMNode, position: TextPosition) => number | null;
type LegacyParagraphPositionOptions = {
    paragraph: PMNode;
    contentStart: number;
    position: TextPosition;
};
/** Resolve within an already located paragraph, without rescanning the document. */
export declare const legacyParagraphPositionAt: ({ paragraph, contentStart, position, }: LegacyParagraphPositionOptions) => number | null;
export {};
