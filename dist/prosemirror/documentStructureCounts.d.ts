import type { Node as PMNode } from "prosemirror-model";
import type { SectionProperties } from "../types/document.js";
export type DocumentStructureCounts = {
    blockStructureFingerprint: string;
    sectionRecords: ReadonlySet<SectionProperties>;
    paragraphs: number;
    /**
     * Distinct section records the paragraphs carry, which is the number of
     * `w:sectPr` the package states for them. A split copies a node's attrs, so
     * both halves of a split section-ending paragraph hold one record until the
     * from-leg keeps it on the trailing half: one section, not two.
     */
    sectionEndpoints: number;
    sectionEndpointFingerprint: string;
};
/**
 * Count the structural values the tracker compares for every transaction.
 *
 * Each top-level block's records are kept for the block node, so a keystroke
 * recomputes only the block it changed. The fingerprint joins the blocks'
 * records in order: two documents' fingerprints are equal exactly when their
 * full record lists (every block and nested block with its path) are.
 */
export declare function countDocumentStructure(doc: PMNode): DocumentStructureCounts;
