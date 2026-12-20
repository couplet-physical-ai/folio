import type { Node as PMNode } from "prosemirror-model";
import { type TextPosition } from "@stll/docx-core/ops";
/**
 * The body text position an editor position names in a document that is not
 * a canonical projection: the enclosing paragraph's `paraId` and the offset
 * counted in the same logical units and marker gaps as legacyEditorPositionAt.
 * Null outside a paragraph with an id.
 */
export declare const legacyTextAddressAt: (doc: PMNode, position: number) => TextPosition | null;
