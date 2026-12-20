/**
 * Paragraph Formatting Commands — thin re-exports from extension system
 *
 * Alignment, line spacing, indentation, lists, paragraph styles.
 * All implementations live in extensions/; this file re-exports
 * for backward compatibility.
 */
import type { Command } from "prosemirror-state";
import type { LineSpacingRule, ParagraphAlignment, TabLeader, TabStopAlignment } from "../../types/document.js";
import type { GenerateTableOfContentsOptions, ResolvedStyleAttrs } from "../extensions/core/ParagraphExtension.js";
import type { SectionBreakType } from "../sectionCarrier.js";
export type { GenerateTableOfContentsOptions, ResolvedStyleAttrs, } from "../extensions/core/ParagraphExtension.js";
export { getParagraphAlignment, getStyleId, getParagraphTabs, getParagraphBidi, } from "../extensions/core/ParagraphExtension.js";
export { isInList, getListInfo } from "../extensions/features/ListExtension.js";
export declare function setAlignment(alignment: ParagraphAlignment): Command;
export declare const alignLeft: Command;
export declare const alignCenter: Command;
export declare const alignRight: Command;
export declare const alignJustify: Command;
export declare function setLineSpacing(value: number, rule?: LineSpacingRule): Command;
export declare const singleSpacing: Command;
export declare const oneAndHalfSpacing: Command;
export declare const doubleSpacing: Command;
export declare function increaseIndent(amount?: number): Command;
export declare function decreaseIndent(amount?: number): Command;
export declare function setIndentLeft(twips: number): Command;
export declare function setIndentRight(twips: number): Command;
export declare function setIndentFirstLine(twips: number, hanging?: boolean): Command;
export declare const toggleBulletList: Command;
export declare const toggleNumberedList: Command;
export declare const increaseListLevel: Command;
export declare const decreaseListLevel: Command;
export declare const removeList: Command;
/** *Restart at 1* on the selected list item. */
export declare const restartNumbering: Command;
/** *Continue Numbering*: carry the selected list on from the previous one. */
export declare const continueNumbering: Command;
/** *Set Numbering Value*: the selected item starts its list over at `value`. */
export declare function setNumberingValue(value: number): Command;
export declare function setSpaceBefore(twips: number): Command;
export declare function setSpaceAfter(twips: number): Command;
export declare function applyStyle(styleId: string, resolvedAttrs?: ResolvedStyleAttrs): Command;
export declare const clearStyle: Command;
export declare function insertSectionBreak(breakType: SectionBreakType): Command;
export declare const removeSectionBreak: Command;
export declare function addTabStop(position: number, alignment?: TabStopAlignment, leader?: TabLeader): Command;
export declare function removeTabStop(position: number): Command;
export declare const toggleBidi: Command;
export declare const setRtl: Command;
export declare const setLtr: Command;
export declare const generateTableOfContents: (options: GenerateTableOfContentsOptions) => Command;
