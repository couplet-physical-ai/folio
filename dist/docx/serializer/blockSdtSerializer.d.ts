/**
 * Block-level SDT serializer.
 *
 * The property elements are `sdtPropertiesSerializer`'s, shared with the
 * inline, row-level and cell-level controls so the rule for replaying or
 * rebuilding them is written once.
 *
 * Sharing this helper between the document body and the header/footer
 * serializers keeps body↔HF parity in one place.
 */
import type { BlockContent, BlockSdt } from "../../types/document.js";
export declare function serializeBlockSdt(blockSdt: BlockSdt, serializeChild: (block: BlockContent) => string): string;
