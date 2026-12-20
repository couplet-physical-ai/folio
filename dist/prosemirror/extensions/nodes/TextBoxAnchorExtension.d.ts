/**
 * Zero-width inline anchor for a text box extracted to a sibling PM block.
 *
 * Keeping the anchor in the paragraph lets ordinary ProseMirror transactions
 * map its position as surrounding text is edited. The save conversion consumes
 * it when the sibling text box is restored to the DOCX run stream.
 */
import type { NodeExtension } from "../types.js";
type TextBoxAnchorOptions = {
    getInternalClipboardToken?: () => string;
};
/** The node name, for callers asking whether a paragraph holds any content. */
export declare const TEXT_BOX_ANCHOR_NODE_NAME = "textBoxAnchor";
export declare const TextBoxAnchorExtension: (options?: Partial<TextBoxAnchorOptions> | undefined) => NodeExtension;
export {};
