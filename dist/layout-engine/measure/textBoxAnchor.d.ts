/** The one reader and writer of the paragraph that holds a text box's anchor. */
import type { BlockId, TextBoxBlock } from "../types.js";
/**
 * Id of the paragraph block holding a text box's anchor, when flow conversion
 * recorded one. A `paragraph`-relative vertical offset measures from the top
 * of that paragraph.
 */
export declare const readTextBoxAnchorBlockId: (block: object) => BlockId | undefined;
/** Record the paragraph block that holds a text box's anchor. */
export declare const recordTextBoxAnchorBlockId: (block: TextBoxBlock, anchorBlockId: BlockId) => void;
