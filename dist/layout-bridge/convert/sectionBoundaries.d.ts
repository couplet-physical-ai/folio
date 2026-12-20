/**
 * Section boundary handling for the flow block list: section start types,
 * trailing page breaks before continuous sections, and section document grids.
 */
import type { Node as PMNode } from "prosemirror-model";
import type { FlowBlock, SectionBreakBlock } from "../../layout-engine/types.js";
export type SectionMark = {
    projection: "omitted" | "visible";
    after: number;
};
export declare function getLastMapKey<K, V>(map: ReadonlyMap<K, V>): K | undefined;
/**
 * Translate section-owned start modes into the boundary-owned values consumed
 * by the paginator. Each flow section break carries the properties for the
 * section it ends, so its start mode belongs on the preceding boundary.
 */
export declare function applySectionStartsToBoundaries(blocks: readonly FlowBlock[], finalSectionStart: NonNullable<SectionBreakBlock["type"]> | undefined, marks: ReadonlyMap<SectionBreakBlock["id"], SectionMark>): FlowBlock[];
/**
 * A trailing page break belongs to its section-ending paragraph. When the
 * paragraph mark stays on the current page, an immediately following
 * continuous section resumes there too. Accept both the legacy generated
 * carrier and the inline atom's one-token paragraph-mark fragment; neither is
 * a physical layout boundary.
 *
 * A break with an omitted mark ends at an empty w:sectPr paragraph
 * that projected no block, so a page break just before it ends an earlier
 * paragraph and still starts the next page.
 */
export declare function coalesceTrailingPageBreakBeforeContinuousSection(blocks: readonly FlowBlock[], splitPageBreakAndParagraphMark: boolean, marks: ReadonlyMap<SectionBreakBlock["id"], SectionMark>): FlowBlock[];
/**
 * The last section's start mode, off a document attribute the schema types as
 * `any`. `parseSectionBreakType` owns the enumeration, so a member added to
 * `ST_SectionMark` reaches the paginator instead of being dropped here.
 */
export declare function readFinalSectionStart(doc: PMNode): NonNullable<SectionBreakBlock["type"]> | undefined;
type SectionDocumentGridOptions = {
    finalLinePitchTwips: number | undefined;
    tableCellLinePitch: "sectionGrid" | undefined;
};
export declare function applySectionDocumentGrid(blocks: FlowBlock[], { finalLinePitchTwips, tableCellLinePitch }: SectionDocumentGridOptions): FlowBlock[];
export {};
