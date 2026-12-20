import type { BlockContent, BlockCustomXml } from "../../types/document.js";
/**
 * The range markers written around a block custom XML element for its own
 * records: the insertion outermost, as a deletion of tags that were inserted
 * comes after their insertion.
 */
export declare const customXmlMarkupRevisionXml: (block: Pick<BlockCustomXml, "insertion" | "deletion">) => {
    before: string;
    after: string;
};
/**
 * The element with the range markers of its own records around it
 * (ECMA-376 Part 1, §17.13.5.4–7).
 */
export declare const serializeBlockCustomXml: (block: BlockCustomXml, serializeChild: (child: BlockContent) => string) => string;
