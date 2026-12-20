import type { ParagraphFormatting, TabStop } from "../types/document.js";
import type { DeepReadonly, OwnRecord } from "../types/documentModel.js";
export declare const paragraphIndentGroups: (formatting: Pick<ParagraphFormatting, "indentLeft" | "indentFirstLine" | "hangingIndent"> | undefined) => {
    left: boolean;
    firstLine: boolean;
};
/**
 * A merge's own record: a merge with a source always builds a new top-level
 * record, so its fields are the caller's to set, while its nested values (a
 * border, a frame, the tab stops) stay shared with the inputs.
 */
export type MergedParagraphFormatting = OwnRecord<ParagraphFormatting>;
/**
 * Merge custom tab stops across OOXML paragraph-property layers.
 *
 * Tabs cascade by position rather than replacing the inherited collection:
 * a higher-priority stop supersedes the stop at the same position, while a
 * `clear` stop removes that inherited position during layout. Keeping the
 * clear entry also lets the tab calculator suppress an automatic stop at the
 * same position.
 */
export declare function mergeParagraphTabStops<Stop extends DeepReadonly<TabStop>>(inherited: readonly Stop[] | undefined, direct: readonly Stop[]): Stop[];
export declare function mergeParagraphTabStops<Stop extends DeepReadonly<TabStop>>(inherited: readonly Stop[] | undefined, direct: readonly Stop[] | undefined): Stop[] | undefined;
/**
 * Merge paragraph properties for OOXML style cascade resolution.
 *
 * The source is the higher-priority layer. Most `w:pPr` properties replace an
 * inherited value when present; nested child containers merge by child field;
 * tabs merge by position; paragraph mark `w:rPr` uses the run-formatting
 * merge rules.
 */
export declare function mergeParagraphFormatting(target: DeepReadonly<ParagraphFormatting> | undefined, source: DeepReadonly<ParagraphFormatting>): MergedParagraphFormatting;
export declare function mergeParagraphFormatting(target: DeepReadonly<ParagraphFormatting> | undefined, source: DeepReadonly<ParagraphFormatting> | undefined): DeepReadonly<ParagraphFormatting> | undefined;
