/**
 * Footnote and endnote reference detection: collects note references from a
 * document.
 */
import type { FlowBlock } from "../../layout-engine/types.js";
/**
 * Runs with `idKey` set, in document order: the note references a block list
 * makes, through table cells (and tables within cells) and text boxes.
 */
export declare function collectNoteRefs(blocks: readonly FlowBlock[], idKey: "footnoteRefId" | "endnoteRefId"): {
    noteId: number;
    pmPos: number;
}[];
